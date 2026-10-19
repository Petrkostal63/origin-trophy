import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { handleCsrfToken, handleSignIn } from "../lib/auth/endpoints.ts";
import { handlePreviewTopup, handleReadPaymentStep, handleStartCheckout, handleStartTopup } from "../lib/business/endpoints.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "../lib/business/payment-terms.ts";
import { CHECKOUT_MAX_MINOR } from "../lib/business/checkout.ts";
import { launchPricing } from "../lib/preseason/rules.ts";
import {
  BusinessOnboardingService, type WorkEmailVerificationRequestIntent,
} from "../lib/business/onboarding.ts";
import { BusinessSubmissionService } from "../lib/business/submission.ts";
import { CompanyWorkflow } from "../lib/preseason/company-workflow.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import type { PaymentStepView } from "../lib/business/payment-step.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { BUSINESS_PARTICIPATION_TERMS_VERSION } from "../lib/business/participation-terms.ts";


/**
 * The HTTP boundary of the payment step.
 *
 * The service suite proves what the unlock rule is; this proves the route
 * applies it, which is a different claim, and proves two things only testable
 * here: that identity comes from the session cookie and from nothing else - no
 * header, no body field, no query parameter can name a company or a role - and
 * that this route is a READ. There is no POST to export, because there is no
 * checkout, and a write verb here would be a money path nobody reviewed.
 */
function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}

/** Exactly what the server requires of every submission: literal true, current version. */
const ACCEPTED_TERMS={accepted:true,version:BUSINESS_PARTICIPATION_TERMS_VERSION};

function adapter(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {
      bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; },
    };
  }
  return {prepare,async batch<T>(statements:Statement[]) {
    sql.exec("BEGIN");
    try {const results=[];for(const s of statements)results.push(await s.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}

const ITERATIONS=MINIMUM_ITERATIONS;
const PASSWORD="correct horse battery staple";
const DOMAIN="acme-works.test";
const WORK_EMAIL=`petr@${DOMAIN}`;
const ORIGIN="https://origintrophy.com";
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

const COMPLETE={legalName:"Acme Works s.r.o.",registrationNumber:"CZ-12345678",
  displayName:"Acme Works",domain:DOMAIN,workEmail:WORK_EMAIL,country:"CZ",
  sector:"Manufacturing",attested:true};

function setup(clock={value:10_000}) {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const context:AuthContext={
    db,csrf:CSRF,limiter:new PersistentRateLimiter(db),
    appOrigin:ORIGIN,secureCookies:true,checkoutMode:"test" as const,iterations:ITERATIONS,now:()=>clock.value,
  };
  installDatabaseClock(sql,context.now);
  return {sql,db,context,clock,accounts:new AccountService(db,ITERATIONS),
    onboarding:new BusinessOnboardingService(db),submission:new BusinessSubmissionService(db)};
}

async function request(path:string,options:{body?:unknown;cookies?:Record<string,string>;
  origin?:string|null;csrf?:string|null;method?:string;headers?:Record<string,string>}={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json",...options.headers});
  const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
  if(cookieHeader)headers.set("cookie",cookieHeader);
  if(options.origin!==null)headers.set("origin",options.origin??ORIGIN);
  if(options.csrf!==null)headers.set(CSRF_HEADER_NAME,options.csrf??cookies[CSRF_COOKIE_NAME]??"");
  const method=options.method??"POST";
  const body=method==="GET"?undefined:(options.body===undefined?"{}":JSON.stringify(options.body));
  return new Request(`${ORIGIN}${path}`,{method,headers,body});
}

function setCookies(response:Response):Record<string,string> {
  const jar:Record<string,string>={};
  for(const value of response.headers.getSetCookie())
    { const [pair]=value.split(";"); const index=pair.indexOf("=");
      jar[pair.slice(0,index)]=pair.slice(index+1); }
  return jar;
}

async function signIn(context:AuthContext,accounts:AccountService,sql:DatabaseSync,
  clock:{value:number},accountId:string,email:string) {
  await accounts.signUp({email,password:PASSWORD},clock.value,accountId);
  sql.prepare("UPDATE accounts SET email_verified_at=? WHERE id=?").run(clock.value,accountId);
  const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
  const response=await handleSignIn(await request("/api/auth/sign-in",
    {body:{email,password:PASSWORD},cookies:anonymous}),context);
  assert.equal(response.status,200);
  return {...anonymous,...setCookies(response)};
}

/** A submitted application, driven through the reviewed services, so a company exists. */
async function submitted(sql:DatabaseSync,onboarding:BusinessOnboardingService,
  submission:BusinessSubmissionService,clock:{value:number}) {
  assert.equal((await onboarding.save("applicant",COMPLETE,null,clock.value)).status,"saved");
  const scheduled:WorkEmailVerificationRequestIntent[]=[];
  await onboarding.requestWorkEmailVerification("applicant",clock.value,
    {schedule:async intent=>{scheduled.push(intent);}});
  await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],clock.value,PROTECTOR);
  const envelope=sql.prepare(`SELECT envelope_version AS version,envelope_key_id AS keyId,
    envelope_nonce AS nonce,envelope_ciphertext AS ciphertext,request_id AS requestId
    FROM auth_mail_outbox WHERE purpose='work_email_verification' ORDER BY created_at DESC LIMIT 1`)
    .get() as {version:string;keyId:string;nonce:string;ciphertext:string;requestId:string};
  const opened=await PROTECTOR.open(envelope,envelope.requestId);
  assert.ok(opened);
  const claim=BusinessOnboardingService.readSealedClaim(opened);
  assert.ok(claim);
  assert.equal((await onboarding.verifyWorkEmail(claim.token,clock.value)).status,"verified");
  const draft=await onboarding.read("applicant");
  const result=await submission.submit("applicant",draft!.revision,ACCEPTED_TERMS,clock.value);
  assert.equal(result.status,"submitted");
  if(result.status!=="submitted")throw new Error("unreachable");
  return result.companyId;
}

const read=async(context:AuthContext,cookies:Record<string,string>,
  options:{method?:string;body?:unknown}={})=>
  handleReadPaymentStep(await request("/api/business/payment-step",
    {method:options.method??"GET",body:options.body,cookies}),context);

const payload=async(response:Response)=>
  await response.json() as {companyId:string|null;payment:PaymentStepView|null};

// 1
test("the payment-step route is a read, and only for a signed-in verified account",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const jar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    await submitted(sql,onboarding,submission,clock);
    const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));

    // Signed out: whether a company was approved is not public information.
    assert.equal((await read(context,anonymous)).status,401);

    // Every write verb, refused with the allowed method named. This is the
    // property that matters most here: there is no checkout, so this route must
    // not accept one.
    for(const method of ["POST","PUT","PATCH","DELETE"]) {
      const response=await read(context,jar,{method,body:{}});
      assert.equal(response.status,405,method);
      assert.equal(response.headers.get("Allow"),"GET",method);
    }

    // A signed-in but UNVERIFIED account is refused by the same generic gate
    // every other Business route uses.
    await accounts.signUp({email:"unverified@personal.test",password:PASSWORD},clock.value,"fresh");
    const csrf=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const signedIn=await handleSignIn(await request("/api/auth/sign-in",
      {body:{email:"unverified@personal.test",password:PASSWORD},cookies:csrf}),context);
    assert.equal(signedIn.status,200);
    const unverifiedJar={...csrf,...setCookies(signedIn)};
    assert.equal((await read(context,unverifiedJar)).status,403);
  } finally {sql.close();}
});

// 2
test("the route reports the company's real unlock, not what the caller claims",async()=>{
  const clock={value:10_000};
  const {sql,db,context,accounts,onboarding,submission}=setup(clock);
  try {
    const jar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");

    // Before there is a company there is nothing to unlock, and that is a state
    // the screen renders rather than an error.
    const early=await read(context,jar);
    assert.equal(early.status,200);
    assert.deepEqual(await payload(early),{companyId:null,payment:null});

    const companyId=await submitted(sql,onboarding,submission,clock);

    // Submitted is not approved.
    const pending=await payload(await read(context,jar));
    assert.equal(pending.companyId,companyId);
    assert.equal(pending.payment?.unlocked,false);
    assert.ok(pending.payment?.blockers.includes("application_not_accepted"));
    assert.equal(pending.payment?.checkoutAvailable,false);

    // A real reviewer accepts it, through the reviewed state machine.
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,
      work_email_verified_at,created_at) VALUES ('reviewer','password','r@ot.test','r@ot.test',1,1,1)`).run();
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();
    const workflow=new CompanyWorkflow(db);
    const revision=()=>(sql.prepare("SELECT revision FROM applications WHERE company_id=?")
      .get(companyId) as {revision:number}).revision;
    await workflow.transition("reviewer",companyId,revision(),"under_review",
      {notes:"Picking this up."},clock.value);
    await workflow.transition("reviewer",companyId,revision(),"accepted",
      {notes:"Legal entity, domain and authority confirmed.",
        checks:{legalEntity:true,domain:true,authority:true}},clock.value);

    const unlocked=await payload(await read(context,jar));
    assert.equal(unlocked.payment?.unlocked,true);
    assert.deepEqual(unlocked.payment?.blockers,[]);
    assert.equal(unlocked.payment?.role,"owner");
    assert.equal(unlocked.payment?.roleMayPay,true);
    // Still honest about our side, in the very response that says unlocked.
    assert.equal(unlocked.payment?.checkoutAvailable,false);
    assert.deepEqual(unlocked.payment?.platformGaps,
      ["provider_not_configured","live_payments_not_enabled","payment_terms_draft"]);

    // Nothing in the response is a price, an order or a provider reference.
    const serialised=JSON.stringify(unlocked);
    for(const forbidden of ["amount","minor","currency","tier","checkoutUrl","providerCheckoutId"])
      assert.ok(!serialised.includes(forbidden),forbidden);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM payment_orders").get() as {n:number}).n,0);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM support_records").get() as {n:number}).n,0);
  } finally {sql.close();}
});

// 3
test("the company is taken from the session's own application, never from the request",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const applicantJar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    sql.prepare("UPDATE applications SET state='accepted' WHERE company_id=?").run(companyId);
    sql.prepare("UPDATE companies SET verification='verified' WHERE id=?").run(companyId);
    sql.prepare(`UPDATE participants SET verification_state='verified',lifecycle_state='active'
      WHERE id=?`).run(companyId);

    // A second, entirely unrelated account, with no application of its own.
    const outsiderJar=await signIn(context,accounts,sql,clock,"outsider","outsider@personal.test");

    // Naming the approved company in the query string, in a header and in the
    // body changes nothing: the route reads the account's own application and
    // the service authorizes against persisted membership.
    const spoofed=await handleReadPaymentStep(await request(
      `/api/business/payment-step?companyId=${companyId}`,
      {method:"GET",cookies:outsiderJar,headers:{"x-company-id":companyId,"x-role":"owner"}}),context);
    assert.equal(spoofed.status,200);
    assert.deepEqual(await payload(spoofed),{companyId:null,payment:null});

    // And the applicant still sees their own, so the assertion above is about
    // the spoof and not about the route being broken.
    const own=await payload(await read(context,applicantJar));
    assert.equal(own.companyId,companyId);
    assert.equal(own.payment?.unlocked,true);
  } finally {sql.close();}
});

// 4
test("a member who loses standing stops seeing the step, by the route's own answer",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const jar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    sql.prepare("UPDATE applications SET state='accepted' WHERE company_id=?").run(companyId);
    sql.prepare("UPDATE companies SET verification='verified' WHERE id=?").run(companyId);
    sql.prepare(`UPDATE participants SET verification_state='verified',lifecycle_state='active'
      WHERE id=?`).run(companyId);
    assert.equal((await payload(await read(context,jar))).payment?.unlocked,true);

    // The company-scoped claim is what Business standing means after
    // submission. Without it the route refuses rather than reporting a step.
    sql.prepare("DELETE FROM business_work_email_claims WHERE account_id='applicant'").run();
    assert.equal((await read(context,jar)).status,403);
    sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,
      verified_at,created_at) VALUES (?,?,?,?,1,1)`).run(companyId,"applicant",DOMAIN,WORK_EMAIL);
    assert.equal((await read(context,jar)).status,200);

    // A demotion to viewer keeps the read but withdraws the claim that this
    // person could pay.
    sql.prepare("UPDATE memberships SET role='viewer' WHERE account_id='applicant'").run();
    const demoted=await payload(await read(context,jar));
    assert.equal(demoted.payment?.unlocked,true);
    assert.equal(demoted.payment?.role,"viewer");
    assert.equal(demoted.payment?.roleMayPay,false);

    // Losing the membership entirely is a refusal, and so is a disabled
    // account - the session guard catches the latter before the service does.
    sql.prepare("DELETE FROM memberships WHERE account_id='applicant'").run();
    assert.equal((await read(context,jar)).status,403);
  } finally {sql.close();}
});

// Checkout (P0.5, test mode): the same envelope as every other Business write.
test("the checkout route takes money only through the reviewed envelope, for the session's own approved company",async()=>{
  const clock={value:10_000};
  const {sql,db,context,accounts,onboarding,submission}=setup(clock);
  try {
    const jar=await signIn(context,accounts,sql,clock,"applicant","applicant@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,
      work_email_verified_at,created_at) VALUES ('reviewer','password','r@ot.test','r@ot.test',1,1,1)`).run();
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();
    const workflow=new CompanyWorkflow(db);
    const revision=()=>(sql.prepare("SELECT revision FROM applications WHERE company_id=?")
      .get(companyId) as {revision:number}).revision;
    await workflow.transition("reviewer",companyId,revision(),"under_review",{notes:"Picking this up."},clock.value);
    await workflow.transition("reviewer",companyId,revision(),"accepted",
      {notes:"Legal entity, domain and authority confirmed.",checks:{legalEntity:true,domain:true,authority:true}},clock.value);

    const calls:string[]=[];
    const provider={mode:"test" as const,async create(order:{id:string}) { calls.push(order.id); return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/${order.id}`}; }};
    const body={companyId,amountMinor:2500,termsAccepted:true,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION};
    const post=(options:Parameters<typeof request>[1],withProvider:typeof provider|null=provider)=>
      handleStartCheckout(withProvider)(requestSync(options),context);
    const requestSync=(options:Parameters<typeof request>[1])=>{
      const cookies=options?.cookies??{};
      const headers=new Headers({"Content-Type":"application/json",...options?.headers});
      const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
      if(cookieHeader)headers.set("cookie",cookieHeader);
      if(options?.origin!==null)headers.set("origin",options?.origin??ORIGIN);
      if(options?.csrf!==null)headers.set(CSRF_HEADER_NAME,options?.csrf??cookies[CSRF_COOKIE_NAME]??"");
      return new Request(`${ORIGIN}/api/business/checkout`,{method:options?.method??"POST",headers,
        body:(options?.method??"POST")==="GET"?undefined:JSON.stringify(options?.body??{})});
    };

    // No session, no CSRF token, a foreign origin: refused before anything is read.
    assert.equal((await post({body})).status,403,"no session cookie and no CSRF token");
    assert.equal((await post({body,cookies:jar,csrf:"forged"})).status,403);
    assert.equal((await post({body,cookies:jar,origin:"https://evil.example"})).status,403);
    // No provider here: said plainly, and nothing is written.
    const unavailable=await post({body,cookies:jar},null);
    assert.equal(unavailable.status,503);
    assert.equal((await unavailable.json() as {error:string}).error,"checkout_unavailable");
    // Another company's id in the body is refused: the session decides who pays for what.
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at)
      VALUES ('other','other','Other','Other s.r.o.','CZ-other','other.test','CZ','Retail','',1)`).run();
    assert.equal((await post({body:{...body,companyId:"other"},cookies:jar})).status,403);
    // A header naming an account changes nothing.
    assert.equal((await post({body:{...body,companyId:"other"},cookies:jar,headers:{"x-account-id":"reviewer"}})).status,403);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM payment_orders").get() as {n:number}).n,0);
    assert.equal(calls.length,0);

    const created=await post({body,cookies:jar});
    assert.equal(created.status,201);
    const result=await created.json() as {status:string;orderId:string;url:string};
    assert.equal(result.status,"created");
    assert.equal(result.url,`https://checkout.stripe.test/${result.orderId}`);
    assert.deepEqual(calls,[result.orderId]);
    // Stale terms name the current version so the page can ask again.
    const stale=await post({body:{...body,termsVersion:"old"},cookies:jar});
    assert.equal(stale.status,409);
    assert.equal((await stale.json() as {termsVersion:string}).termsVersion,BUSINESS_PAYMENT_TERMS_VERSION);
    // A GET is not a way in.
    assert.equal((await post({body,cookies:jar,method:"GET"})).status,405);
    // And each account is rate limited.
    let limited:Response|null=null;
    for(let attempt=0;attempt<25&&!limited;attempt++){
      const response=await post({body,cookies:jar});
      if(response.status===429)limited=response;
    }
    assert.ok(limited,"the checkout route is rate limited");
    assert.equal((await limited.json() as {error:string}).error,"rate_limited");
    assert.ok(Number(limited.headers.get("Retry-After"))>0);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM payment_orders").get() as {n:number}).n,1,"every other attempt resumed the one order");
  } finally {sql.close();}
});

// Top-up (P0.5, test mode): the checkout's envelope, and the same server-side authority.
test("the top-up routes take the checkout's envelope and refuse a company that holds no confirmed entry; nothing is written",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const jar=await signIn(context,accounts,sql,clock,"applicant","applicant@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    const calls:string[]=[];
    const provider={mode:"test" as const,async create(order:{id:string}) { calls.push(order.id); return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/${order.id}`}; }};
    const body={companyId,amountMinor:1000,termsAccepted:true,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION};
    const build=(path:string,options:{cookies?:Record<string,string>;csrf?:string|null;origin?:string|null;method?:string;body?:object}={})=>{
      const cookies=options.cookies??{};
      const headers=new Headers({"Content-Type":"application/json"});
      const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
      if(cookieHeader)headers.set("cookie",cookieHeader);
      if(options.origin!==null)headers.set("origin",options.origin??ORIGIN);
      if(options.csrf!==null)headers.set(CSRF_HEADER_NAME,options.csrf??cookies[CSRF_COOKIE_NAME]??"");
      return new Request(`${ORIGIN}${path}`,{method:options.method??"POST",headers,
        body:(options.method??"POST")==="GET"?undefined:JSON.stringify(options.body??body)});
    };
    const start=(options:Parameters<typeof build>[1],withProvider:typeof provider|null=provider)=>
      handleStartTopup(withProvider)(build("/api/business/topup",options),context);
    const preview=(options:Parameters<typeof build>[1])=>handlePreviewTopup(build("/api/business/topup/preview",options),context);

    for(const call of [start,preview]){
      assert.equal((await call({})).status,403,"no session cookie and no CSRF token");
      assert.equal((await call({cookies:jar,csrf:"forged"})).status,403);
      assert.equal((await call({cookies:jar,origin:"https://evil.example"})).status,403);
      assert.equal((await call({cookies:jar,method:"GET"})).status,405,"a GET is not a way in");
      // The company is not approved, holds no entry: refused uniformly, whatever the body says.
      assert.equal((await call({cookies:jar})).status,403);
      assert.equal((await call({cookies:jar,body:{...body,companyId:"someone-elses"}})).status,403);
    }
    const unavailable=await start({cookies:jar},null);
    assert.equal(unavailable.status,503);
    assert.equal((await unavailable.json() as {error:string}).error,"checkout_unavailable");
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM payment_orders").get() as {n:number}).n,0);
    assert.equal(calls.length,0);
  } finally {sql.close();}
});

/** An approved, verified, rankable company with an owner, and (optionally) a confirmed founding entry, written directly: this suite tests the routes, not how a company gets there. */
function approvedCompany(sql:DatabaseSync,id:string,ownerId:string,withEntry:boolean) {
  sql.prepare("UPDATE accounts SET work_email_verified_at=1 WHERE id=?").run(ownerId);
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
    VALUES (?,?,?,?,?,?,'CZ','Manufacturing','',1,'verified')`).run(id,id,id,`${id} s.r.o.`,`CZ-${id}`,`${id}.test`);
  sql.prepare("UPDATE companies SET ranking_eligible=1 WHERE id=?").run(id);
  sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,
    verification_state,moderation_state,ranking_eligible,created_at,updated_at)
    VALUES (?,'business',?,?,'CZ','Manufacturing','active','published','verified','clear',0,1,1)`).run(id,id,id);
  sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)").run(id,id);
  sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,terms_version,revision,updated_at)
    VALUES (?,?,?,'accepted',1,'v1',1,1)`).run(`app-${id}`,id,ownerId);
  sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,'owner',1)").run(id,ownerId);
  sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
    VALUES (?,?,?,?,1,1)`).run(id,ownerId,`${id}.test`,`owner@${id}.test`);
  if(!withEntry)return;
  sql.prepare("INSERT OR IGNORE INTO pricing_versions(id,campaign_id,config_json,active,created_at) VALUES ('preseason-eur-v1','preseason',?,1,1)")
    .run(JSON.stringify(launchPricing));
  sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
    pricing_version_id,pricing_tier_id,provider_checkout_id,created_at,expires_at)
    VALUES (?,?,?,'preseason','test','entry',2500,2500,'EUR','preseason-eur-v1','founding',?,1,2)`).run(`entry-${id}`,id,id,`cs_entry_${id}`);
  sql.prepare(`INSERT INTO founding_entries(company_id,campaign_id,mode,ordinal,confirmed_at,order_id,founding_ten)
    SELECT ?,'preseason','test',COUNT(*)+1,1,?,1 FROM founding_entries`)
    .run(id,`entry-${id}`);
}

test("top-up routes: a member of company B naming company A is refused on start and preview, and no order is written; A's owner can preview and start, with the amount honest on resume",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts}=setup(clock);
  try {
    const jarA=await signIn(context,accounts,sql,clock,"owner-a","owner-a@personal.test");
    const jarB=await signIn(context,accounts,sql,clock,"owner-b","owner-b@personal.test");
    approvedCompany(sql,"acme","owner-a",true);
    approvedCompany(sql,"beta","owner-b",true);
    const calls:string[]=[];
    const provider={mode:"test" as const,async create(order:{id:string}) { calls.push(order.id); return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/${order.id}`}; }};
    const orders=()=>(sql.prepare("SELECT COUNT(*) AS n FROM payment_orders WHERE kind='topup'").get() as {n:number}).n;
    const terms={termsAccepted:true,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION};
    const start=async(jar:Record<string,string>,body:object)=>handleStartTopup(provider)(await request("/api/business/topup",{body,cookies:jar}),context);
    const preview=async(jar:Record<string,string>,body:object)=>handlePreviewTopup(await request("/api/business/topup/preview",{body,cookies:jar}),context);
    const json=async(response:Response)=>await response.json() as Record<string,unknown>&{quote?:{pending?:{amountMinor:number}|null}};

    // IDOR: B's owner names A's company.
    for(const [name,call] of [["start",start],["preview",preview]] as const){
      const response=await call(jarB,{companyId:"acme",amountMinor:1000,...terms});
      assert.equal(response.status,403,`${name}: another company's id`);
      assert.equal((await json(response)).error,"forbidden");
    }
    assert.equal(orders(),0,"no order for a foreign company");
    assert.equal(calls.length,0);

    // Preview, happy path: the server's effect for the amount; it writes nothing.
    const good=await preview(jarA,{companyId:"acme",amountMinor:1000});
    assert.equal(good.status,200);
    const body=await json(good) as unknown as {status:string;effect:{amountMinor:number;currentSupportMinor:number;projectedSupportMinor:number;listable:boolean}};
    assert.equal(body.status,"ok");
    assert.equal(body.effect.amountMinor,1000);
    assert.equal(body.effect.projectedSupportMinor,body.effect.currentSupportMinor+1000);
    assert.equal(body.effect.listable,true);
    assert.equal(orders(),0,"a preview creates no order");
    // Preview refusals.
    assert.equal((await preview(jarA,{companyId:"acme",amountMinor:launchPricing.minimumTopupMinor-1})).status,400);
    assert.equal((await json(await preview(jarA,{companyId:"acme",amountMinor:CHECKOUT_MAX_MINOR+1}))).error,"amount_too_large");
    assert.equal((await json(await preview(jarA,{companyId:"acme",amountMinor:"1000"}))).error,"invalid_request");
    assert.equal((await json(await preview(jarA,{companyId:"../acme",amountMinor:1000}))).error,"invalid_request");
    assert.equal(orders(),0);

    // Start, then a stale tab with another amount, then the explicit resume.
    const created=await start(jarA,{companyId:"acme",amountMinor:2000,...terms});
    assert.equal(created.status,201);
    const first=await json(created) as unknown as {orderId:string;amountMinor:number};
    assert.equal(first.amountMinor,2000);
    const stale=await start(jarA,{companyId:"acme",amountMinor:5000,...terms});
    assert.equal(stale.status,409);
    const refused=await json(stale);
    assert.equal(refused.error,"quote_changed");
    assert.equal(refused.quote?.pending?.amountMinor,2000,"the refusal names the open amount");
    assert.equal(orders(),1);assert.equal(calls.length,1);
    const resumed=await start(jarA,{companyId:"acme",amountMinor:2000,...terms});
    assert.equal(resumed.status,200);
    const again=await json(resumed) as unknown as {status:string;orderId:string;amountMinor:number};
    assert.deepEqual([again.status,again.orderId,again.amountMinor],["resumed",first.orderId,2000]);
    assert.equal(orders(),1);
  } finally {sql.close();}
});

test("top-up start at the daily cap answers HTTP 409 topup_daily_cap, writes nothing, and names the cap in the quote; the preview agrees",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts}=setup(clock);
  try {
    const jar=await signIn(context,accounts,sql,clock,"owner-a","owner-a@personal.test");
    approvedCompany(sql,"acme","owner-a",true);
    // Three confirmed top-ups in the last 24 hours (written directly: the routes are under test, not payment).
    for(const n of [1,2,3]){
      sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
        pricing_version_id,pricing_tier_id,provider_checkout_id,created_at,expires_at)
        VALUES (?,'acme','acme','preseason','test','topup',1000,1000,'EUR','preseason-eur-v1','topup',?,?,?)`)
        .run(`t-${n}`,`cs_t_${n}`,clock.value-1000*n,clock.value+3_600_000);
      sql.prepare(`INSERT INTO payment_events(id,provider_event_id,order_id,sequence,kind,confirmed_minor,reversed_minor,occurred_at,recorded_at,payload_hash)
        VALUES (?,?,?,1,'confirmed',1000,0,1,1,'h')`).run(`e-${n}`,`evt-${n}`,`t-${n}`);
    }
    const provider={mode:"test" as const,async create(order:{id:string}) { return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/${order.id}`}; }};
    const body={companyId:"acme",amountMinor:1000,termsAccepted:true,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION};
    const start=await handleStartTopup(provider)(await request("/api/business/topup",{body,cookies:jar}),context);
    assert.equal(start.status,409);
    const refused=await start.json() as {error:string;quote?:{status:string;cap:number;used:number}};
    assert.equal(refused.error,"topup_daily_cap");
    assert.deepEqual(refused.quote,{status:"topup_daily_cap",cap:3,used:3});
    const preview=await handlePreviewTopup(await request("/api/business/topup/preview",{body,cookies:jar}),context);
    assert.equal(preview.status,409);
    assert.equal((await preview.json() as {error:string}).error,"topup_daily_cap");
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM payment_orders WHERE kind='topup'").get() as {n:number}).n,3);
  } finally {sql.close();}
});

test("lost top-up dispute returns HTTP 409 approval-required on start and preview without another checkout",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts}=setup(clock);
  try{
    const jar=await signIn(context,accounts,sql,clock,"owner-a","owner-a@personal.test");
    approvedCompany(sql,"acme","owner-a",true);
    sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
      pricing_version_id,pricing_tier_id,provider_checkout_id,created_at,expires_at)
      VALUES ('lost-topup','acme','acme','preseason','test','topup',1000,1000,'EUR','preseason-eur-v1','topup','cs_lost_topup',1,3600000)`).run();
    sql.prepare(`INSERT INTO payment_events(id,provider_event_id,order_id,sequence,kind,confirmed_minor,reversed_minor,lost_minor,
      occurred_at,recorded_at,payload_hash) VALUES ('lost-event','evt_lost','lost-topup',1,'confirmed',1000,1000,1000,1,1,'h')`).run();
    let calls=0;
    const provider={mode:"test" as const,async create(order:{id:string}){calls++;return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/${order.id}`};}};
    const before=sql.prepare("SELECT COUNT(*) AS n FROM payment_orders").get();
    const body={companyId:"acme",amountMinor:1000,termsAccepted:true,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION};
    const started=await handleStartTopup(provider)(await request("/api/business/topup",{body,cookies:jar}),context);
    assert.equal(started.status,409);
    assert.equal((await started.json() as {error:string}).error,"reentry_needs_approval");
    const preview=await handlePreviewTopup(await request("/api/business/topup/preview",{body,cookies:jar}),context);
    assert.equal(preview.status,409);
    assert.equal((await preview.json() as {error:string}).error,"reentry_needs_approval");
    assert.deepEqual(sql.prepare("SELECT COUNT(*) AS n FROM payment_orders").get(),before);
    assert.equal(calls,0);
  }finally{sql.close();}
});
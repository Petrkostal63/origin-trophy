import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { handleCsrfToken, handleSignIn } from "../lib/auth/endpoints.ts";
import {
  handleReadBusinessDraft, handleRequestBusinessManualReview, handleRequestWorkEmailVerification,
  handleSaveBusinessDraft, handleSubmitBusinessApplication, handleVerifyWorkEmail,
} from "../lib/business/endpoints.ts";
import { BusinessOnboardingService, type WorkEmailVerificationRequestIntent } from "../lib/business/onboarding.ts";
import { BUSINESS_PARTICIPATION_TERMS_VERSION } from "../lib/business/participation-terms.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}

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
const EMAIL="founder@personal.test";
const PASSWORD="correct horse battery staple";
const DOMAIN="acme-works.test";
const WORK_EMAIL=`petr@${DOMAIN}`;
const ORIGIN="https://origintrophy.com";
const HOSTILE="https://evil.test";
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));
/** What a submission body has to carry for the participation terms. */
const TERMS={termsAccepted:true,termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION};
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

function setup(clock={value:10_000},options:{workEmailScheduler?:AuthContext["workEmailScheduler"]}={}) {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const context:AuthContext={
    db,csrf:CSRF,limiter:new PersistentRateLimiter(db),
    appOrigin:ORIGIN,secureCookies:true,iterations:ITERATIONS,now:()=>clock.value,
    ...options,
  };
  return {sql,db,context,clock,accounts:new AccountService(db,ITERATIONS),
    onboarding:new BusinessOnboardingService(db)};
}

async function request(path:string,options:{body?:unknown;cookies?:Record<string,string>;
  origin?:string|null;csrf?:string|null;method?:string}={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json"});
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

/** Signs in, optionally after confirming the generic account email. */
async function authenticate(context:AuthContext,accounts:AccountService,sql:DatabaseSync,
  clock:{value:number},verifyEmail:boolean) {
  await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"account-1");
  if(verifyEmail)sql.prepare("UPDATE accounts SET email_verified_at=? WHERE id='account-1'").run(clock.value);
  const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
  const response=await handleSignIn(await request("/api/auth/sign-in",
    {body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context);
  assert.equal(response.status,200);
  return {...anonymous,...setCookies(response)};
}

const draftCount=(sql:DatabaseSync)=>(sql.prepare(
  "SELECT COUNT(*) AS n FROM business_application_drafts").get() as {n:number}).n;

// 1
test("the Business application is gated on a session AND a confirmed account email",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    // Anonymous.
    const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const unauthenticated=await handleReadBusinessDraft(
      await request("/api/business/application",{method:"GET",cookies:anonymous}),context);
    assert.equal(unauthenticated.status,401);
    assert.deepEqual(await unauthenticated.json(),{error:"unauthorized"});

    // Signed in but the account email is not confirmed: a different refusal,
    // because it is a different gate and the person can act on it.
    const jar=await authenticate(context,accounts,sql,clock,false);
    const unverified=await handleReadBusinessDraft(
      await request("/api/business/application",{method:"GET",cookies:jar}),context);
    assert.equal(unverified.status,403);
    assert.deepEqual(await unverified.json(),{error:"email_unverified"});

    const blockedSave=await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{legalName:"Acme Works s.r.o."}},cookies:jar}),context);
    assert.equal(blockedSave.status,403);
    assert.equal(draftCount(sql),0,"a gated save must not create a draft");

    // Confirmed: the flow opens.
    sql.prepare("UPDATE accounts SET email_verified_at=? WHERE id='account-1'").run(clock.value);
    const opened=await handleReadBusinessDraft(
      await request("/api/business/application",{method:"GET",cookies:jar}),context);
    assert.equal(opened.status,200);
    const body=await opened.json() as {draft:unknown;contract:{required:string[]}};
    assert.equal(body.draft,null);
    assert.ok(body.contract.required.includes("workEmail"));
  } finally {sql.close();}
});

// 2
test("saving a draft needs an allowed origin and a bound CSRF token",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,sql,clock,true);
    const hostile=await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{legalName:"Acme Works s.r.o."}},cookies:jar,origin:HOSTILE}),context);
    assert.equal(hostile.status,403);
    assert.deepEqual(await hostile.json(),{error:"csrf_origin_rejected"});

    const noToken=await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{legalName:"Acme Works s.r.o."}},cookies:jar,csrf:"not-a-token"}),context);
    assert.equal(noToken.status,403);
    assert.deepEqual(await noToken.json(),{error:"csrf_failed"});

    assert.equal((await handleReadBusinessDraft(
      await request("/api/business/application",{cookies:jar}),context)).status,405);
    assert.equal(draftCount(sql),0);
  } finally {sql.close();}
});

// 3
test("a draft saves, resumes and reports an invalid field by name",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,sql,clock,true);
    const saved=await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{legalName:"Acme Works s.r.o.",domain:DOMAIN,workEmail:WORK_EMAIL}},cookies:jar}),context);
    assert.equal(saved.status,200);
    const first=await saved.json() as {status:string;draft:{revision:number;domain:string;missingFields:string[]}};
    assert.equal(first.status,"saved");
    assert.equal(first.draft.domain,DOMAIN);
    assert.ok(first.draft.missingFields.includes("country"));

    // Resume returns exactly what was left behind.
    const resumed=await handleReadBusinessDraft(
      await request("/api/business/application",{method:"GET",cookies:jar}),context);
    const body=await resumed.json() as {draft:{legalName:string;revision:number}};
    assert.equal(body.draft.legalName,"Acme Works s.r.o.");
    assert.equal(body.draft.revision,first.draft.revision);

    // A bad value names the field so the form can point at it.
    const invalid=await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{country:"Czechia"},expectedRevision:first.draft.revision},cookies:jar}),context);
    assert.equal(invalid.status,400);
    assert.deepEqual(await invalid.json(),{error:"invalid_field",field:"country"});

    // A stale revision is a conflict, not a silent overwrite.
    const stale=await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{sector:"Manufacturing"},expectedRevision:first.draft.revision-1},cookies:jar}),context);
    assert.equal(stale.status,409);
    assert.deepEqual(await stale.json(),{error:"revision_conflict"});
  } finally {sql.close();}
});

// 4
test("claim mail is refused honestly when no durable queue is configured",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,sql,clock,true);
    assert.equal((await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{domain:DOMAIN,workEmail:WORK_EMAIL}},cookies:jar}),context)).status,200);

    const response=await handleRequestWorkEmailVerification(
      await request("/api/business/application/work-email",{cookies:jar}),context);
    assert.equal(response.status,503);
    assert.deepEqual(await response.json(),{error:"delivery_unavailable"});
    assert.equal(response.headers.get("Retry-After"),"300");
    // Nothing was minted for a message that was never queued.
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM auth_tokens").get() as {n:number}).n,0);
  } finally {sql.close();}
});

// 5
test("with a queue the claim is accepted, fulfilled and consumed end to end",async()=>{
  const scheduled:WorkEmailVerificationRequestIntent[]=[];
  const clock={value:10_000};
  const {sql,context,accounts,onboarding}=setup(clock,
    {workEmailScheduler:{schedule:async intent=>{scheduled.push(intent);}}});
  try {
    const jar=await authenticate(context,accounts,sql,clock,true);
    assert.equal((await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{domain:DOMAIN,workEmail:WORK_EMAIL}},cookies:jar}),context)).status,200);

    const accepted=await handleRequestWorkEmailVerification(
      await request("/api/business/application/work-email",{cookies:jar}),context);
    assert.equal(accepted.status,202);
    assert.deepEqual(await accepted.json(),{status:"verification_sent"});
    assert.equal(scheduled.length,1);

    // The worker fulfils it, and the raw link only ever exists sealed.
    assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(
      scheduled[0],clock.value,PROTECTOR),{status:"prepared"});
    const envelope=sql.prepare(`SELECT envelope_version AS version,envelope_key_id AS keyId,
      envelope_nonce AS nonce,envelope_ciphertext AS ciphertext,request_id AS requestId,
      recipient_email AS recipientEmail FROM auth_mail_outbox WHERE purpose='work_email_verification'`)
      .get() as {version:string;keyId:string;nonce:string;ciphertext:string;requestId:string;recipientEmail:string};
    assert.equal(envelope.recipientEmail,WORK_EMAIL,"claim mail goes to the work address, not the login one");
    const opened=await PROTECTOR.open(envelope,envelope.requestId);
    assert.ok(opened);
    const claim=BusinessOnboardingService.readSealedClaim(opened);
    assert.ok(claim);

    // Consuming the link needs no session: it arrives in the work mailbox, which
    // may well be on another device.
    const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const verified=await handleVerifyWorkEmail(await request("/api/business/application/work-email/verify",
      {body:{token:claim.token},cookies:anonymous}),context);
    assert.equal(verified.status,200);
    assert.deepEqual(await verified.json(),{status:"verified"});

    // Single use: the same link again is the one generic refusal.
    const replay=await handleVerifyWorkEmail(await request("/api/business/application/work-email/verify",
      {body:{token:claim.token},cookies:anonymous}),context);
    assert.equal(replay.status,400);
    assert.deepEqual(await replay.json(),{error:"work_email_verification_failed"});

    const account=sql.prepare(`SELECT email_verified_at AS emailVerifiedAt,
      work_email_verified_at AS workEmailVerifiedAt FROM accounts WHERE id='account-1'`)
      .get() as {emailVerifiedAt:number|null;workEmailVerifiedAt:number|null};
    assert.equal(account.workEmailVerifiedAt,clock.value);
    assert.equal(account.emailVerifiedAt,clock.value,"the generic fact is the one set at sign-in setup, untouched here");
  } finally {sql.close();}
});

// 6
test("a malformed or unknown claim token is one indistinguishable refusal",async()=>{
  const {sql,context}=setup();
  try {
    const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    for(const token of ["","not-a-token","aaaa.bbbb",null])
      assert.equal((await handleVerifyWorkEmail(await request(
        "/api/business/application/work-email/verify",{body:{token},cookies:anonymous}),context)).status,400);
  } finally {sql.close();}
});

// 7
test("manual review is gated, reasoned and recorded without granting standing",async()=>{
  const {sql,context,accounts,clock}=setup();
  try {
    const jar=await authenticate(context,accounts,sql,clock,true);
    assert.equal((await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{domain:DOMAIN,workEmail:WORK_EMAIL}},cookies:jar}),context)).status,200);

    const tooShort=await handleRequestBusinessManualReview(
      await request("/api/business/application/manual-review",{body:{reason:"nope"},cookies:jar}),context);
    assert.equal(tooShort.status,400);
    assert.deepEqual(await tooShort.json(),{error:"manual_review_failed",reason:"reason_required"});

    const reason="Our domain does not accept external mail and nobody reads the shared mailbox.";
    const requested=await handleRequestBusinessManualReview(
      await request("/api/business/application/manual-review",{body:{reason},cookies:jar}),context);
    assert.equal(requested.status,200);
    const body=await requested.json() as {draft:{workEmailState:string;readyToSubmit:boolean}};
    assert.equal(body.draft.workEmailState,"manual_review");
    assert.equal(body.draft.readyToSubmit,false);
    // Asking for a human grants nothing on the account.
    assert.equal((sql.prepare("SELECT work_email_verified_at AS v FROM accounts WHERE id='account-1'")
      .get() as {v:number|null}).v,null);
  } finally {sql.close();}
});

// 8
test("the claim request is rate limited per account",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts}=setup(clock,{workEmailScheduler:{schedule:async()=>{}}});
  try {
    const jar=await authenticate(context,accounts,sql,clock,true);
    assert.equal((await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{domain:DOMAIN,workEmail:WORK_EMAIL}},cookies:jar}),context)).status,200);
    const statuses:number[]=[];
    for(let index=0;index<6;index++)
      statuses.push((await handleRequestWorkEmailVerification(
        await request("/api/business/application/work-email",{cookies:jar}),context)).status);
    assert.deepEqual(statuses,[202,202,202,202,202,429]);
  } finally {sql.close();}
});

/** Signs in with a confirmed account email and drives the form to ready-to-submit. */
async function readyToSubmit(context:AuthContext,accounts:AccountService,sql:DatabaseSync,
  clock:{value:number},onboarding:BusinessOnboardingService) {
  const jar=await authenticate(context,accounts,sql,clock,true);
  const fields={legalName:"Acme Works s.r.o.",registrationNumber:"CZ-12345678",
    displayName:"Acme Works",domain:DOMAIN,workEmail:WORK_EMAIL,country:"CZ",
    sector:"Manufacturing",attested:true};
  assert.equal((await handleSaveBusinessDraft(await request("/api/business/application",
    {body:{fields,locale:"de"},cookies:{...jar,"ot-language":"ja"}}),context)).status,200);
  const attestationEvidence=sql.prepare(`SELECT attestation_locale AS locale
    FROM business_application_drafts WHERE account_id='account-1'`).get() as {locale:string|null};
  assert.equal(attestationEvidence.locale,"ja",
    "attestation locale comes from the request preference, not a JSON field");
  // The claim itself goes through the reviewed service rather than the route, so
  // this test stays about the submission boundary.
  const scheduled:WorkEmailVerificationRequestIntent[]=[];
  await onboarding.requestWorkEmailVerification("account-1",clock.value,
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
  return jar;
}

// 9
test("submitting is gated, creates the business once, and freezes the form",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding}=setup(clock);
  try {
    // Anonymous, and then signed in without a confirmed account email: the same
    // two gates as every other route here, applied before any company exists.
    const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    assert.equal((await handleSubmitBusinessApplication(
      await request("/api/business/application/submit",{cookies:anonymous}),context)).status,401);

    const jar=await readyToSubmit(context,accounts,sql,clock,onboarding);
    const submitted=await handleSubmitBusinessApplication(
      await request("/api/business/application/submit",{body:TERMS,cookies:jar}),context);
    assert.equal(submitted.status,201);
    const body=await submitted.json() as {status:string;companyId:string;draft:{submitted:boolean}};
    assert.equal(body.status,"submitted");
    assert.equal(body.draft.submitted,true);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM companies").get() as {n:number}).n,1);

    // A retry is answered with the submission that already happened.
    const again=await handleSubmitBusinessApplication(
      await request("/api/business/application/submit",{body:TERMS,cookies:jar}),context);
    assert.equal(again.status,200);
    assert.equal((await again.json() as {companyId:string}).companyId,body.companyId);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM companies").get() as {n:number}).n,1);

    // ...and the form is closed, with a status the client can act on.
    const frozen=await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{legalName:"Something Else s.r.o."}},cookies:jar}),context);
    assert.equal(frozen.status,409);
    assert.deepEqual(await frozen.json(),{error:"already_submitted"});
  } finally {sql.close();}
});

// 10
test("the submit route keeps the reviewed mutation envelope and refuses an unready form",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts}=setup(clock);
  try {
    const jar=await authenticate(context,accounts,sql,clock,true);
    // Cross-origin and a bad CSRF token are refused before anything is read.
    assert.equal((await handleSubmitBusinessApplication(await request(
      "/api/business/application/submit",{cookies:jar,origin:HOSTILE}),context)).status,403);
    assert.equal((await handleSubmitBusinessApplication(await request(
      "/api/business/application/submit",{cookies:jar,csrf:"not-a-token"}),context)).status,403);
    assert.equal((await handleSubmitBusinessApplication(await request(
      "/api/business/application/submit",{cookies:jar,method:"GET"}),context)).status,405);

    // No draft at all, then a draft that is not ready: distinct reasons, because
    // the person can do something different about each.
    const noDraft=await handleSubmitBusinessApplication(
      await request("/api/business/application/submit",{body:TERMS,cookies:jar}),context);
    assert.equal(noDraft.status,400);
    assert.deepEqual(await noDraft.json(),{error:"submission_failed",reason:"no_draft"});

    assert.equal((await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{legalName:"Acme Works s.r.o."}},cookies:jar}),context)).status,200);
    const incomplete=await handleSubmitBusinessApplication(
      await request("/api/business/application/submit",{body:TERMS,cookies:jar}),context);
    assert.equal(incomplete.status,400);
    assert.deepEqual(await incomplete.json(),{error:"submission_failed",reason:"incomplete"});
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM companies").get() as {n:number}).n,0);
    assert.equal(draftCount(sql),1);
  } finally {sql.close();}
});

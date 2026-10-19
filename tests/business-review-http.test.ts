import {installDatabaseClock} from "./helpers/database-clock.ts";
import { handleFinalBusinessReview } from "../lib/business/final-review-endpoints.ts";
import { BusinessPaymentStepService } from "../lib/business/payment-step.ts";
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
  handleRequestApplicationChanges, handleReviewQueue, handleSaveBusinessDraft,
  handleStartReview, handleSubmitBusinessApplication,
} from "../lib/business/endpoints.ts";
import {
  BusinessOnboardingService, canSubmitDraft, type WorkEmailVerificationRequestIntent,
} from "../lib/business/onboarding.ts";
import { BusinessSubmissionService } from "../lib/business/submission.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { BUSINESS_PARTICIPATION_TERMS_VERSION } from "../lib/business/participation-terms.ts";


/**
 * The HTTP boundary of the review round trip.
 *
 * The reviewer routes are new privileged surface, so what matters here is that
 * they carry the same reviewed envelope as every other mutation and that the
 * reviewer role is decided server-side: nothing a browser sends can make a
 * caller a reviewer, and nothing makes one able to review their own company.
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
const HOSTILE="https://evil.test";
const NOTES="The registered name does not match the register entry you gave us.";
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

/** A submitted application, driven through the reviewed services. */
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

const makeReviewer=(sql:DatabaseSync,accountId:string)=>{
  sql.prepare("UPDATE accounts SET work_email_verified_at=1 WHERE id=?").run(accountId);
  sql.prepare("INSERT INTO platform_roles VALUES (?,'reviewer',1)").run(accountId);
};

// 1
test("the reviewer routes carry the reviewed mutation envelope",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const applicantJar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    const reviewerJar=await signIn(context,accounts,sql,clock,"reviewer","reviewer@operator.test");
    makeReviewer(sql,"reviewer");

    // Anonymous.
    const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    assert.equal((await handleStartReview(await request("/api/business/review/start",
      {body:{companyId,expectedRevision:2,notes:"x"},cookies:anonymous}),context)).status,401);
    // Cross-origin, bad CSRF and the wrong method are all refused before
    // anything is read.
    assert.equal((await handleStartReview(await request("/api/business/review/start",
      {body:{companyId,expectedRevision:2,notes:"x"},cookies:reviewerJar,origin:HOSTILE}),context)).status,403);
    assert.equal((await handleStartReview(await request("/api/business/review/start",
      {body:{companyId,expectedRevision:2,notes:"x"},cookies:reviewerJar,csrf:"not-a-token"}),context)).status,403);
    assert.equal((await handleReviewQueue(await request("/api/business/review/queue",
      {cookies:reviewerJar}),context)).status,405);

    // A signed-in account that is not a reviewer cannot review, whatever it sends.
    const notReviewer=await handleStartReview(await request("/api/business/review/start",
      {body:{companyId,expectedRevision:2,notes:"let me in"},cookies:applicantJar}),context);
    assert.equal(notReviewer.status,403);
    assert.deepEqual(await notReviewer.json(),{error:"forbidden"});
    assert.equal((await handleReviewQueue(await request("/api/business/review/queue",
      {method:"GET",cookies:applicantJar}),context)).status,403);
    // ...and nothing moved.
    assert.equal((sql.prepare("SELECT state FROM applications WHERE company_id=?").get(companyId) as
      {state:string}).state,"submitted");
  } finally {sql.close();}
});

// 2
test("a reviewer works the queue and the applicant reads the exact notes back",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const applicantJar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    const reviewerJar=await signIn(context,accounts,sql,clock,"reviewer","reviewer@operator.test");
    makeReviewer(sql,"reviewer");

    const queue=await handleReviewQueue(await request("/api/business/review/queue",
      {method:"GET",cookies:reviewerJar}),context);
    assert.equal(queue.status,200);
    const listed=await queue.json() as {applications:{companyId:string;state:string;revision:number}[]};
    assert.equal(listed.applications.length,1);
    assert.equal(listed.applications[0].companyId,companyId);
    assert.equal(listed.applications[0].state,"submitted");

    const started=await handleStartReview(await request("/api/business/review/start",
      {body:{companyId,expectedRevision:listed.applications[0].revision,notes:"Picking this up"},
        cookies:reviewerJar}),context);
    assert.equal(started.status,200);
    const reviewing=await started.json() as {status:string;application:{state:string;revision:number}};
    assert.equal(reviewing.status,"reviewing");
    assert.equal(reviewing.application.state,"under_review");

    // Too short a reason is refused with the reason it is refused for.
    const tooShort=await handleRequestApplicationChanges(await request("/api/business/review/changes",
      {body:{companyId,expectedRevision:reviewing.application.revision,notes:"no"},cookies:reviewerJar}),context);
    assert.equal(tooShort.status,400);
    assert.deepEqual(await tooShort.json(),{error:"review_failed",reason:"notes_required"});

    const sentBack=await handleRequestApplicationChanges(await request("/api/business/review/changes",
      {body:{companyId,expectedRevision:reviewing.application.revision,notes:NOTES},cookies:reviewerJar}),context);
    assert.equal(sentBack.status,200);
    assert.equal((await sentBack.json() as {status:string}).status,"changes_requested");

    // The applicant's own screen now carries the reviewer's words verbatim, and
    // says the form is open again.
    const draft=await onboarding.read("applicant");
    assert.equal(draft?.changeRequest?.notes,NOTES);
    assert.equal(draft?.editable,true);
    void applicantJar;
  } finally {sql.close();}
});

// 3
test("the applicant corrects and resends, and the claim stays locked",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const applicantJar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    const reviewerJar=await signIn(context,accounts,sql,clock,"reviewer","reviewer@operator.test");
    makeReviewer(sql,"reviewer");
    await handleStartReview(await request("/api/business/review/start",
      {body:{companyId,expectedRevision:2,notes:"Picking this up"},cookies:reviewerJar}),context);
    await handleRequestApplicationChanges(await request("/api/business/review/changes",
      {body:{companyId,expectedRevision:3,notes:NOTES},cookies:reviewerJar}),context);

    // The domain cannot be moved, and the refusal says which kind it is.
    const locked=await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{domain:"somewhere-else.test"}},cookies:applicantJar}),context);
    assert.equal(locked.status,409);
    assert.deepEqual(await locked.json(),{error:"claim_locked"});

    // The fields the reviewer asked about can be corrected.
    const corrected=await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{legalName:"Acme Works a.s.",attested:true}},cookies:applicantJar}),context);
    assert.equal(corrected.status,200);
    const afterEdit=await corrected.json() as {draft:{attestedAt:number|null;revision:number}};
    assert.equal(afterEdit.draft.attestedAt,null,"changing a covered detail withdraws the attestation");

    // Sending it back needs the statement given again.
    const tooEarly=await handleSubmitBusinessApplication(await request(
      "/api/business/application/submit",
      {body:{termsAccepted:true,termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION},
        cookies:applicantJar}),context);
    assert.equal(tooEarly.status,400);
    assert.deepEqual(await tooEarly.json(),{error:"submission_failed",reason:"attestation_required"});

    await handleSaveBusinessDraft(await request("/api/business/application",
      {body:{fields:{attested:true},expectedRevision:afterEdit.draft.revision},cookies:applicantJar}),context);
    // The predicate the form's own control is disabled on, checked against the
    // same draft the endpoint is about to be given: the button being live and
    // the request being accepted are the same fact.
    const readyDraft=await onboarding.read("applicant");
    assert.equal(readyDraft?.submitted,true);
    assert.equal(readyDraft?.applicationState,"changes_requested");
    assert.equal(canSubmitDraft(readyDraft),true,
      "the reopened form's submit control must be live for a resubmittable draft");
    const resent=await handleSubmitBusinessApplication(await request(
      "/api/business/application/submit",
      {body:{termsAccepted:true,termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION},
        cookies:applicantJar}),context);
    // 200, not 201: the business already exists and was corrected.
    assert.equal(resent.status,200);
    const body=await resent.json() as {status:string;companyId:string;draft:{editable:boolean}};
    assert.equal(body.status,"resubmitted");
    assert.equal(body.companyId,companyId);
    assert.equal(body.draft.editable,false,"the form closes again when it goes back");
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM companies").get() as {n:number}).n,1);
    assert.equal((sql.prepare("SELECT legal_name AS legalName FROM companies WHERE id=?")
      .get(companyId) as {legalName:string}).legalName,"Acme Works a.s.");
  } finally {sql.close();}
});

// 4
test("a reviewer cannot review a company they belong to, through the routes either",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    const reviewerJar=await signIn(context,accounts,sql,clock,"reviewer","reviewer@operator.test");
    makeReviewer(sql,"reviewer");
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,'reviewer','viewer',1)")
      .run(companyId);

    const refused=await handleStartReview(await request("/api/business/review/start",
      {body:{companyId,expectedRevision:2,notes:"my own company"},cookies:reviewerJar}),context);
    assert.equal(refused.status,403);
    assert.deepEqual(await refused.json(),{error:"own_company"});

    // It is not offered in the queue either, so there is no control that would
    // only ever refuse.
    const queue=await handleReviewQueue(await request("/api/business/review/queue",
      {method:"GET",cookies:reviewerJar}),context);
    assert.deepEqual(await queue.json(),{applications:[]});
    assert.equal((sql.prepare("SELECT state FROM applications WHERE company_id=?").get(companyId) as
      {state:string}).state,"submitted");
  } finally {sql.close();}
});

const FINAL_HTTP_CHECKS={legalEntity:true,domain:true,authority:true};
async function finalHttpSetup() {
  const s=setup();
  const applicantJar=await signIn(s.context,s.accounts,s.sql,s.clock,"applicant","founder@personal.test");
  const companyId=await submitted(s.sql,s.onboarding,s.submission,s.clock);
  const reviewerJar=await signIn(s.context,s.accounts,s.sql,s.clock,"reviewer","reviewer@operator.test");
  makeReviewer(s.sql,"reviewer");
  const started=await handleStartReview(await request("/api/business/review/start",{
    cookies:reviewerJar,body:{companyId,expectedRevision:2,notes:"Checking evidence"}
  }),s.context);
  assert.equal(started.status,200);
  return {...s,companyId,applicantJar,reviewerJar};
}
const finalBody=(companyId:string)=>({companyId,expectedRevision:3,notes:"The submitted evidence has been checked",checks:FINAL_HTTP_CHECKS});

test("final approval through HTTP changes the durable application and unlocks only the existing payment readiness",async()=>{
  const s=await finalHttpSetup();
  try {
    const response=await handleFinalBusinessReview(await request("/api/business/review/approve",{
      cookies:s.reviewerJar,body:{...finalBody(s.companyId),reviewerId:"applicant"}
    }),s.context,"accepted");
    assert.equal(response.status,200);
    assert.match(response.headers.get("Cache-Control")!,/no-store, private/);
    assert.deepEqual(await response.json(),{status:"decided",decision:"accepted",companyId:s.companyId,revision:4});
    const draft=await s.onboarding.read("applicant");
    assert.equal(draft!.applicationState,"accepted");
    const readiness=await new BusinessPaymentStepService(s.db).readiness("applicant",s.companyId);
    assert.equal(readiness.status,"ok");
    if(readiness.status==="ok") {
      assert.equal(readiness.value.unlocked,true);
      assert.equal(readiness.value.checkoutAvailable,false);
    }
    const audit=s.sql.prepare("SELECT actor_id FROM audit_events WHERE action='application.transition' ORDER BY created_at DESC,rowid DESC LIMIT 1").get() as {actor_id:string};
    assert.equal(audit.actor_id,"reviewer");
    const replay=await handleFinalBusinessReview(await request("/api/business/review/approve",{
      cookies:s.reviewerJar,body:finalBody(s.companyId)
    }),s.context,"accepted");
    assert.equal(replay.status,409);
  } finally {s.sql.close();}
});

test("HTTP rejection closes the application without granting company verification or payment access",async()=>{
  const s=await finalHttpSetup();
  try {
    const response=await handleFinalBusinessReview(await request("/api/business/review/reject",{
      cookies:s.reviewerJar,body:{...finalBody(s.companyId),checks:undefined}
    }),s.context,"rejected");
    assert.equal(response.status,200);
    assert.equal((await s.onboarding.read("applicant"))!.applicationState,"rejected");
    const readiness=await new BusinessPaymentStepService(s.db).readiness("applicant",s.companyId);
    assert.equal(readiness.status,"ok");
    if(readiness.status==="ok")assert.equal(readiness.value.unlocked,false);
  } finally {s.sql.close();}
});

test("final HTTP mutations reject hostile origin, missing CSRF, wrong method, malformed revision and nonliteral checks",async()=>{
  const s=await finalHttpSetup();
  try {
    const inputs=[
      {origin:HOSTILE},{csrf:null},{method:"GET"},
      {body:{...finalBody(s.companyId),expectedRevision:-1}},
      {body:{...finalBody(s.companyId),expectedRevision:3.1}},
      {body:{...finalBody(s.companyId),expectedRevision:"3"}},
      {body:{...finalBody(s.companyId),checks:{...FINAL_HTTP_CHECKS,domain:"true"}}},
      {body:{...finalBody(s.companyId),notes:" "}},
    ];
    for(const input of inputs) {
      const response=await handleFinalBusinessReview(await request("/api/business/review/approve",{
        cookies:s.reviewerJar,body:finalBody(s.companyId),...input
      }),s.context,"accepted");
      assert.ok(response.status>=400);
    }
    const row=s.sql.prepare("SELECT state,revision FROM applications WHERE company_id=?").get(s.companyId) as {state:string;revision:number};
    assert.deepEqual([row.state,row.revision],["under_review",3]);
  } finally {s.sql.close();}
});

test("final HTTP review trusts neither an applicant, forged identity headers nor a reviewer checking their own company",async()=>{
  const s=await finalHttpSetup();
  try {
    const forged=await request("/api/business/review/approve",{cookies:s.applicantJar,body:{...finalBody(s.companyId),expectedRevision:999}});
    forged.headers.set("oai-authenticated-user-id","reviewer");
    forged.headers.set("x-user-id","reviewer");
    assert.equal((await handleFinalBusinessReview(forged,s.context,"accepted")).status,403);
    s.sql.prepare("INSERT INTO memberships VALUES (?,'reviewer','viewer',1)").run(s.companyId);
    assert.equal((await handleFinalBusinessReview(await request("/api/business/review/approve",{
      cookies:s.reviewerJar,body:finalBody(s.companyId)
    }),s.context,"accepted")).status,403);
  } finally {s.sql.close();}
});

test("final HTTP review requires a verified account and fails safely when the rate limiter or database fails",async()=>{
  const s=await finalHttpSetup();
  try {
    s.sql.prepare("UPDATE accounts SET email_verified_at=NULL WHERE id='reviewer'").run();
    assert.equal((await handleFinalBusinessReview(await request("/api/business/review/approve",{
      cookies:s.reviewerJar,body:finalBody(s.companyId)
    }),s.context,"accepted")).status,403);
    s.sql.prepare("UPDATE accounts SET email_verified_at=1 WHERE id='reviewer'").run();
    const rateFail={...s.context,limiter:{consume:async()=>{throw new Error("test unavailable");},purgeExpired:async()=>0}};
    assert.equal((await handleFinalBusinessReview(await request("/api/business/review/approve",{
      cookies:s.reviewerJar,body:finalBody(s.companyId)
    }),rateFail,"accepted")).status,503);
    const exhausted={...s.context,limiter:{consume:async()=>({allowed:false,remaining:0,retryAfterSeconds:60}),purgeExpired:async()=>0}};
    const rateLimited=await handleFinalBusinessReview(await request("/api/business/review/approve",{
      cookies:s.reviewerJar,body:finalBody(s.companyId)
    }),exhausted,"accepted");
    assert.equal(rateLimited.status,429);
    assert.equal(rateLimited.headers.get("Retry-After"),"60");
    s.sql.exec(`CREATE TRIGGER unavailable_final_audit BEFORE INSERT ON audit_events
      WHEN NEW.action='application.transition' BEGIN SELECT RAISE(ABORT,'PRIVATE SQL DIAGNOSTICS'); END`);
    const unavailable=await handleFinalBusinessReview(await request("/api/business/review/approve",{
      cookies:s.reviewerJar,body:finalBody(s.companyId)
    }),s.context,"accepted");
    assert.equal(unavailable.status,503);
    assert.deepEqual(await unavailable.json(),{error:"review_unavailable"});
    assert.equal((s.sql.prepare("SELECT state FROM applications WHERE company_id=?").get(s.companyId) as {state:string}).state,"under_review");
  } finally {s.sql.close();}
});

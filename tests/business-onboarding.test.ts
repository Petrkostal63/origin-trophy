import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService, type AuthMailSender } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { AuthTokenService } from "../lib/auth/tokens.ts";
import {
  BusinessOnboardingService, ATTESTATION_VERSION, MAX_WORK_EMAIL_REQUEST_AGE_MS,
  type WorkEmailVerificationRequestIntent,
} from "../lib/business/onboarding.ts";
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
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  return {sql,db,accounts,onboarding:new BusinessOnboardingService(db)};
}

const complete={legalName:"Acme Works s.r.o.",registrationNumber:"CZ-12345678",displayName:"Acme Works",domain:DOMAIN,
  workEmail:WORK_EMAIL,country:"cz",sector:"Manufacturing"};

const draftRow=(sql:DatabaseSync)=>sql.prepare(
  `SELECT work_email_state AS workEmailState,work_email AS workEmail,domain,
   work_email_verified_at AS workEmailVerifiedAt,manual_review_reason AS manualReviewReason,revision
   FROM business_application_drafts WHERE account_id='account-1'`).get() as
  {workEmailState:string;workEmail:string|null;domain:string|null;
    workEmailVerifiedAt:number|null;manualReviewReason:string|null;revision:number};

const accountRow=(sql:DatabaseSync)=>sql.prepare(
  "SELECT email_verified_at AS emailVerifiedAt,work_email_verified_at AS workEmailVerifiedAt FROM accounts WHERE id='account-1'")
  .get() as {emailVerifiedAt:number|null;workEmailVerifiedAt:number|null};

const count=(sql:DatabaseSync,query:string)=>(sql.prepare(query).get() as {n:number}).n;

const scheduling=()=>{
  const scheduled:WorkEmailVerificationRequestIntent[]=[];
  return {scheduled,scheduler:{schedule:async(intent:WorkEmailVerificationRequestIntent)=>{scheduled.push(intent);}}};
};

/** Drives one full claim: request, worker fulfilment, and the raw token back. */
async function issueClaimToken(onboarding:BusinessOnboardingService,sql:DatabaseSync,now:number) {
  const {scheduled,scheduler}=scheduling();
  assert.deepEqual(await onboarding.requestWorkEmailVerification("account-1",now,scheduler),
    {status:"verification_sent"});
  assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],now,PROTECTOR),
    {status:"prepared"});
  const envelope=sql.prepare(`SELECT envelope_version AS version,envelope_key_id AS keyId,
    envelope_nonce AS nonce,envelope_ciphertext AS ciphertext,request_id AS requestId
    FROM auth_mail_outbox WHERE purpose='work_email_verification' ORDER BY created_at DESC LIMIT 1`)
    .get() as {version:string;keyId:string;nonce:string;ciphertext:string;requestId:string};
  const opened=await PROTECTOR.open(envelope,envelope.requestId);
  assert.ok(opened);
  const claim=BusinessOnboardingService.readSealedClaim(opened);
  assert.ok(claim);
  return claim;
}

// 1
test("a draft is created on first save and resumed on the next read",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.equal(await onboarding.read("account-1"),null);
    const first=await onboarding.save("account-1",{legalName:"Acme Works s.r.o."},null,2_000);
    assert.equal(first.status,"saved");
    if(first.status!=="saved")throw new Error("unreachable");
    assert.equal(first.draft.legalName,"Acme Works s.r.o.");
    assert.equal(first.draft.revision,1);
    // Everything else is still empty, and the service says exactly what is left.
    assert.deepEqual(first.draft.missingFields,
      ["registrationNumber","displayName","domain","workEmail","country","sector"]);
    assert.equal(first.draft.readyToSubmit,false);

    // Closing the browser and coming back is just another read.
    const resumed=await onboarding.read("account-1");
    assert.equal(resumed?.legalName,"Acme Works s.r.o.");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_application_drafts"),1);
    // No company, participant or membership row exists yet: an unfinished form
    // is not a business and must not appear where the board looks.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM participants"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM memberships"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM applications"),0);
  } finally {sql.close();}
});

// 2
test("saving normalises fields and records the representative attestation once",async()=>{
  const {sql,onboarding}=await setup();
  try {
    const saved=await onboarding.save("account-1",{...complete,attested:true,
      domain:"  ACME-WORKS.TEST ",website:"https://acme-works.test"},null,2_000);
    assert.equal(saved.status,"saved");
    if(saved.status!=="saved")throw new Error("unreachable");
    assert.equal(saved.draft.domain,DOMAIN,"the domain is normalised before storage");
    assert.equal(saved.draft.country,"CZ","the country code is upper-cased");
    assert.equal(saved.draft.attestedAt,2_000);
    assert.equal(saved.draft.attestationVersion,ATTESTATION_VERSION);
    assert.deepEqual(saved.draft.missingFields,[]);
    // Complete and attested, but still not submittable: the work email is the
    // thing that has not been proved.
    assert.equal(saved.draft.readyToSubmit,false);
    assert.equal(saved.draft.workEmailState,"unverified");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='business.draft_created'"),1);
  } finally {sql.close();}
});

// 3
test("the work email must be a mailbox on the claimed domain",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.deepEqual(await onboarding.save("account-1",
      {domain:DOMAIN,workEmail:"petr@somewhere-else.test"},null,2_000),
      {status:"rejected",reason:"invalid_field",field:"workEmail"});
    // ...including when the domain arrives in a later save than the address.
    assert.deepEqual(await onboarding.save("account-1",{workEmail:WORK_EMAIL},null,2_000),
      {status:"rejected",reason:"invalid_field",field:"workEmail"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_application_drafts"),0);

    const saved=await onboarding.save("account-1",{domain:DOMAIN,workEmail:WORK_EMAIL},null,2_100);
    assert.equal(saved.status,"saved");
    // The database refuses the same mismatch independently of the service.
    assert.throws(()=>sql.prepare(
      "UPDATE business_application_drafts SET work_email='x@other.test' WHERE account_id='account-1'").run(),
      /business_drafts_work_email_domain/);
  } finally {sql.close();}
});

// 4
test("invalid values are refused by name and nothing is written",async()=>{
  const {sql,onboarding}=await setup();
  try {
    for(const [field,value] of [["country","Czechia"],["domain","not a domain"],
      ["website","acme-works.test"],["legalName","x"],["workEmail","nope"]] as const)
      assert.deepEqual(await onboarding.save("account-1",{[field]:value},null,2_000),
        {status:"rejected",reason:"invalid_field",field},`${field} must be refused`);
    assert.deepEqual(await onboarding.save("account-1",{invented:"x"},null,2_000),
      {status:"rejected",reason:"invalid_field",field:"invented"});
    for(const payload of [null,"x",42,[],{}] as unknown[])
      assert.equal((await onboarding.save("account-1",payload,null,2_000)).status,"rejected");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_application_drafts"),0);
  } finally {sql.close();}
});

// 5
test("a save built on a stale revision is refused rather than overwriting",async()=>{
  const {sql,onboarding}=await setup();
  try {
    const first=await onboarding.save("account-1",{legalName:"Acme Works s.r.o."},null,2_000);
    assert.equal(first.status,"saved");
    // A second tab saves first...
    assert.equal((await onboarding.save("account-1",{sector:"Manufacturing"},1,2_100)).status,"saved");
    // ...so the first tab's save, built on revision 1, is refused.
    assert.deepEqual(await onboarding.save("account-1",{sector:"Something else"},1,2_200),
      {status:"rejected",reason:"revision_conflict"});
    assert.equal(draftRow(sql).revision,2);
    assert.equal((await onboarding.read("account-1"))?.sector,"Manufacturing");
  } finally {sql.close();}
});

// 6
test("the whole claim round trip verifies the work email and nothing else",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.equal((await onboarding.save("account-1",complete,null,2_000)).status,"saved");
    const claim=await issueClaimToken(onboarding,sql,2_100);
    assert.equal(claim.email,WORK_EMAIL,"the sealed envelope carries the work email, not the login email");
    assert.equal(draftRow(sql).workEmailState,"pending");

    const verified=await onboarding.verifyWorkEmail(claim.token,2_200);
    assert.equal(verified.status,"verified");
    if(verified.status!=="verified")throw new Error("unreachable");
    assert.equal(verified.draft.workEmailState,"verified");
    assert.equal(verified.draft.workEmailVerifiedAt,2_200);
    assert.equal(verified.draft.readyToSubmit,false,"the attestation is still outstanding");

    // The Business fact is set; the generic account fact is untouched. They are
    // different facts and this flow only ever writes the company one.
    const account=accountRow(sql);
    assert.equal(account.workEmailVerifiedAt,2_200);
    assert.equal(account.emailVerifiedAt,null,
      "proving a work mailbox must never confirm the login address");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='business.work_email_verified'"),1);
  } finally {sql.close();}
});

// 7
test("a claim token is single-use, expiring and not replayable as another purpose",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.equal((await onboarding.save("account-1",complete,null,2_000)).status,"saved");
    const claim=await issueClaimToken(onboarding,sql,2_100);

    assert.equal((await onboarding.verifyWorkEmail(claim.token,2_200)).status,"verified");
    // Already used.
    assert.deepEqual(await onboarding.verifyWorkEmail(claim.token,2_300),{status:"rejected"});
    // Malformed and unknown look exactly the same.
    assert.deepEqual(await onboarding.verifyWorkEmail("not-a-token",2_300),{status:"rejected"});
    assert.deepEqual(await onboarding.verifyWorkEmail(null,2_300),{status:"rejected"});
    // A generic account-verification token cannot stand in for a claim token.
    const other=await new AuthTokenService(adapter(sql))
      .issue("account-1","email_verification",2_300,60_000);
    assert.deepEqual(await onboarding.verifyWorkEmail(other.token,2_350),{status:"rejected"});
    assert.equal(accountRow(sql).emailVerifiedAt,null);
  } finally {sql.close();}
});

// 8
test("an expired claim token is refused",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.equal((await onboarding.save("account-1",complete,null,2_000)).status,"saved");
    const claim=await issueClaimToken(onboarding,sql,2_100);
    assert.deepEqual(await onboarding.verifyWorkEmail(claim.token,claim.expiresAt),{status:"rejected"});
    assert.equal(draftRow(sql).workEmailState,"pending","an expired attempt changes nothing");
    assert.equal(accountRow(sql).workEmailVerifiedAt,null);
  } finally {sql.close();}
});

// 9
test("changing the claimed identity invalidates the proof of it",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.equal((await onboarding.save("account-1",complete,null,2_000)).status,"saved");
    const claim=await issueClaimToken(onboarding,sql,2_100);
    assert.equal(draftRow(sql).workEmailState,"pending");

    // The applicant realises they claimed the wrong company.
    const moved=await onboarding.save("account-1",
      {domain:"other-co.test",workEmail:"petr@other-co.test"},draftRow(sql).revision,2_200);
    assert.equal(moved.status,"saved");
    assert.equal(draftRow(sql).workEmailState,"unverified","the claim resets with the identity");

    // The token minted for the old claim is dead, so it cannot prove the new one.
    assert.deepEqual(await onboarding.verifyWorkEmail(claim.token,2_300),{status:"rejected"});
    assert.equal(accountRow(sql).workEmailVerifiedAt,null);
    // ...and its queued mail is cancelled rather than sent.
    const sender:AuthMailSender={async send(){throw new Error("must not send a dead claim");}};
    const drained=await new AccountService(adapter(sql),ITERATIONS)
      .deliverPendingAuthMail(2_400,PROTECTOR,sender);
    assert.equal(drained.cancelled,1);
    assert.equal(drained.delivered,0);
  } finally {sql.close();}
});

// 10
test("the request path refuses to promise mail it cannot queue",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.deepEqual(await onboarding.requestWorkEmailVerification("account-1",2_000),
      {status:"rejected",reason:"no_draft"});
    assert.equal((await onboarding.save("account-1",{legalName:"Acme Works s.r.o."},null,2_000)).status,"saved");
    assert.deepEqual(await onboarding.requestWorkEmailVerification("account-1",2_050),
      {status:"rejected",reason:"work_email_required"});

    assert.equal((await onboarding.save("account-1",{domain:DOMAIN,workEmail:WORK_EMAIL},
      draftRow(sql).revision,2_100)).status,"saved");
    // No scheduler at all is a refusal, not a quiet success.
    assert.deepEqual(await onboarding.requestWorkEmailVerification("account-1",2_150),
      {status:"delivery_unavailable"});
    // A scheduler that throws is the same answer.
    assert.deepEqual(await onboarding.requestWorkEmailVerification("account-1",2_150,
      {schedule:async()=>{throw new Error("queue down");}}),{status:"delivery_unavailable"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox"),0);
  } finally {sql.close();}
});

// 11
test("worker fulfilment is idempotent and discards stale or corrupt requests",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.equal((await onboarding.save("account-1",complete,null,2_000)).status,"saved");
    const {scheduled,scheduler}=scheduling();
    assert.equal((await onboarding.requestWorkEmailVerification("account-1",2_100,scheduler)).status,
      "verification_sent");
    const intent=scheduled[0];
    assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(intent,2_100,PROTECTOR),
      {status:"prepared"});
    // An at-least-once redelivery reuses the first fulfilment.
    assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(intent,2_150,PROTECTOR),
      {status:"already_processed"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens"),1);

    // A message the queue held too long must not mint a fresh credential.
    assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(
      {...intent,requestId:"queue-stale-request1"},2_100+MAX_WORK_EMAIL_REQUEST_AGE_MS+1,PROTECTOR),
      {status:"discarded"});
    // A corrupt message is discarded rather than thrown on.
    for(const broken of [{...intent,requestId:"short"},{...intent,accountId:42 as unknown as string}])
      assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(
        broken as WorkEmailVerificationRequestIntent,2_150,PROTECTOR),{status:"discarded"});
    // A draft belonging to somebody else is not fulfillable through this one.
    assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(
      {...intent,requestId:"queue-foreign-draft1",draftId:"someone-elses"},2_150,PROTECTOR),
      {status:"discarded"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens"),1);
  } finally {sql.close();}
});

// 12
test("manual review is a request for a human and grants nothing",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.equal((await onboarding.save("account-1",complete,null,2_000)).status,"saved");
    const claim=await issueClaimToken(onboarding,sql,2_100);

    assert.deepEqual(await onboarding.requestManualReview("account-1","too short",2_200),
      {status:"rejected",reason:"reason_required"});

    const reason="Our domain does not accept external mail and the shared mailbox is unattended.";
    const requested=await onboarding.requestManualReview("account-1",reason,2_200);
    assert.equal(requested.status,"manual_review_requested");
    const row=draftRow(sql);
    assert.equal(row.workEmailState,"manual_review");
    assert.equal(row.manualReviewReason,reason);
    // Asking for review confers nothing on its own.
    assert.equal(row.workEmailVerifiedAt,null);
    assert.equal(accountRow(sql).workEmailVerifiedAt,null);
    assert.equal((await onboarding.read("account-1"))?.readyToSubmit,false);
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM audit_events WHERE action='business.work_email_manual_review_requested'"),1);

    // The half-finished automatic attempt cannot land afterwards and quietly
    // resolve a claim a reviewer is still looking at.
    assert.deepEqual(await onboarding.verifyWorkEmail(claim.token,2_300),{status:"rejected"});
    assert.equal(draftRow(sql).workEmailState,"manual_review");
  } finally {sql.close();}
});

// 13
test("an already verified claim is not re-opened by a new request or a review",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.equal((await onboarding.save("account-1",complete,null,2_000)).status,"saved");
    const claim=await issueClaimToken(onboarding,sql,2_100);
    assert.equal((await onboarding.verifyWorkEmail(claim.token,2_200)).status,"verified");

    const {scheduler}=scheduling();
    assert.deepEqual(await onboarding.requestWorkEmailVerification("account-1",2_300,scheduler),
      {status:"rejected",reason:"already_verified"});
    assert.deepEqual(await onboarding.requestManualReview("account-1",
      "We would like a human to look at this anyway, please and thank you.",2_300),
      {status:"rejected",reason:"already_verified"});
    assert.equal(draftRow(sql).workEmailState,"verified");
  } finally {sql.close();}
});

// 14
test("a disabled account can neither save a draft nor keep its claim moving",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.equal((await onboarding.save("account-1",complete,null,2_000)).status,"saved");
    sql.prepare(`UPDATE accounts SET lifecycle_state='self_deactivated',disabled_at=2100
      WHERE id='account-1'`).run();
    assert.deepEqual(await onboarding.save("account-1",{sector:"Something else"},
      draftRow(sql).revision,2_200),{status:"rejected",reason:"revision_conflict"});
    const {scheduled,scheduler}=scheduling();
    assert.equal((await onboarding.requestWorkEmailVerification("account-1",2_200,scheduler)).status,
      "verification_sent");
    // The request is account-independent, but the worker refuses to mint for a
    // disabled account, exactly like the reviewed auth streams.
    assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],2_200,PROTECTOR),
      {status:"discarded"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens"),0);
  } finally {sql.close();}
});


test("content safety blocks reserved public identities but keeps ambiguous language reviewable",async()=>{
  const {sql,onboarding}=await setup();
  try {
    const blocked=await onboarding.save("account-1",{displayName:"Оrigin Tr0phy"},null,20_000);
    assert.equal(blocked.status,"rejected");
    assert.deepEqual(blocked,{
      status:"rejected",reason:"content_blocked",field:"displayName",
      reasons:["reserved_platform_identity"],
    });
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_application_drafts"),0);

    const reviewable=await onboarding.save("account-1",
      {...complete,summary:"strong language",attested:true},null,20_100);
    assert.equal(reviewable.status,"saved");
  } finally {sql.close();}
});

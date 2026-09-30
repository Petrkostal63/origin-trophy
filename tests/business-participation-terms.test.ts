import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { handleCsrfToken, handleSignIn } from "../lib/auth/endpoints.ts";
import {
  handleReadBusinessDraft, handleSubmitBusinessApplication,
} from "../lib/business/endpoints.ts";
import {
  BusinessOnboardingService, type WorkEmailVerificationRequestIntent,
} from "../lib/business/onboarding.ts";
import { BusinessSubmissionService } from "../lib/business/submission.ts";
import { BusinessReviewService } from "../lib/business/review.ts";
import {
  BUSINESS_PARTICIPATION_TERMS, BUSINESS_PARTICIPATION_TERMS_PATH,
  BUSINESS_PARTICIPATION_TERMS_STATEMENT, BUSINESS_PARTICIPATION_TERMS_VERSION,
} from "../lib/business/participation-terms.ts";
import { PAYMENT_CHECKOUT_AVAILABLE, PAYMENT_PLATFORM_GAPS } from "../lib/business/payment-step.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The Business participation terms: accepted explicitly, per submission, and
 * recorded as evidence rather than believed.
 *
 * What these tests hold, in one sentence each:
 *
 *   a submission without a current, explicit acceptance writes NOTHING - no
 *     company, no application, no audit row, no acceptance;
 *   an acceptance exists only where a submission actually won, and is written
 *     in the same transaction, from the winning row;
 *   each round is evidenced on its own, so a resubmission does not inherit the
 *     first round's acceptance and does not overwrite it;
 *   a replay, a loser and a stale page all record nothing;
 *   nothing commercial moved, and the payment gaps this slice does not close
 *     are still reported.
 *
 * The acceptance is deliberately NOT trusted from the browser as evidence: what
 * the request carries is only the answer to "did you accept, and to which
 * version". Who accepted comes from the session, and when, what and for which
 * application come from the database inside the winning transaction.
 */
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

/** Holds a service at its transaction boundary so another write can land first. */
function heldAtTransaction(db:Database) {
  let release=()=>{}; let arrived=()=>{};
  const gate=new Promise<void>(settle=>{release=settle;});
  const reached=new Promise<void>(settle=>{arrived=settle;});
  const held:Database={
    prepare:(query:string)=>db.prepare(query),
    async batch<T>(statements:Statement[]) {
      arrived();
      await gate;
      return db.batch<T>(statements);
    },
  };
  return {db:held,release,reached};
}

/**
 * A database in which exactly one statement fails.
 *
 * This is the only way to ask the question that matters for atomicity: if the
 * ACCEPTANCE cannot be written, does the company, the participant, the
 * membership, the claim, the application and its audit trail still land? A
 * submission whose evidence of acceptance is missing is a submission that must
 * not have happened.
 */
function failingOn(sql:DatabaseSync,pattern:RegExp):Database {
  const base=adapter(sql);
  return {
    prepare(query:string):Statement {
      if(!pattern.test(query))return base.prepare(query);
      const poisoned:Statement={
        bind:()=>poisoned,
        first:async()=>{throw new Error("injected storage failure");},
        all:async()=>{throw new Error("injected storage failure");},
      };
      return poisoned;
    },
    batch:base.batch,
  };
}

const ITERATIONS=MINIMUM_ITERATIONS;
const PASSWORD="correct horse battery staple";
const EMAIL="founder@personal.test";
const DOMAIN="acme-works.test";
const WORK_EMAIL=`petr@${DOMAIN}`;
const ORIGIN="https://origintrophy.com";
const NOTES="The registered name does not match the register entry you gave us.";
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));

const COMPLETE={legalName:"Acme Works s.r.o.",registrationNumber:"CZ-12345678",
  displayName:"Acme Works",domain:DOMAIN,workEmail:WORK_EMAIL,country:"CZ",
  sector:"Manufacturing",website:"https://acme-works.test",summary:"We make things."};

/** Exactly what the server requires: literal true, and the current version. */
const ACCEPTED={accepted:true,version:BUSINESS_PARTICIPATION_TERMS_VERSION};
const TERMS_BODY={termsAccepted:true,termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION};

const count=(sql:DatabaseSync,query:string)=>(sql.prepare(query).get() as {n:number}).n;
const row=(sql:DatabaseSync,query:string,...values:SQLInputValue[])=>
  sql.prepare(query).get(...values) as Record<string,unknown>|undefined;
const acceptances=(sql:DatabaseSync)=>
  sql.prepare(`SELECT id,application_id AS applicationId,company_id AS companyId,
    account_id AS accountId,terms_version AS termsVersion,terms_locale AS termsLocale,
    application_revision AS applicationRevision,accepted_at AS acceptedAt,
    mutation_id AS mutationId FROM application_terms_acceptances ORDER BY accepted_at,id`)
    .all() as Record<string,unknown>[];

/** Nothing at all was written: not the business, not its trail, not an acceptance. */
function nothingWasWritten(sql:DatabaseSync,note:string) {
  for(const table of ["companies","participants","business_participants","memberships",
    "applications","business_work_email_claims","application_terms_acceptances"])
    assert.equal(count(sql,`SELECT COUNT(*) AS n FROM ${table}`),0,
      `${note} must not write ${table}`);
  // The draft's own creation event predates any submission, so only the
  // application-scoped events are the ones a refused submission must not write.
  assert.equal(count(sql,
    "SELECT COUNT(*) AS n FROM audit_events WHERE action LIKE 'application.%'"),0,
    `${note} must not write an application audit event`);
}

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"applicant");
  await accounts.signUp({email:"reviewer@operator.test",password:PASSWORD},1_000,"reviewer");
  sql.prepare("UPDATE accounts SET work_email_verified_at=1 WHERE id='reviewer'").run();
  sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();
  return {sql,db,accounts,
    onboarding:new BusinessOnboardingService(db),
    submission:new BusinessSubmissionService(db),
    review:new BusinessReviewService(db)};
}

async function proveWorkEmail(onboarding:BusinessOnboardingService,sql:DatabaseSync,now:number) {
  const scheduled:WorkEmailVerificationRequestIntent[]=[];
  await onboarding.requestWorkEmailVerification("applicant",now,
    {schedule:async intent=>{scheduled.push(intent);}});
  await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],now,PROTECTOR);
  const envelope=sql.prepare(`SELECT envelope_version AS version,envelope_key_id AS keyId,
    envelope_nonce AS nonce,envelope_ciphertext AS ciphertext,request_id AS requestId
    FROM auth_mail_outbox WHERE purpose='work_email_verification' ORDER BY created_at DESC LIMIT 1`)
    .get() as {version:string;keyId:string;nonce:string;ciphertext:string;requestId:string};
  const opened=await PROTECTOR.open(envelope,envelope.requestId);
  assert.ok(opened);
  const claim=BusinessOnboardingService.readSealedClaim(opened);
  assert.ok(claim);
  assert.equal((await onboarding.verifyWorkEmail(claim.token,now+10)).status,"verified");
}

/** Complete, attested and proved: everything a submission needs except the terms. */
async function readyDraft(onboarding:BusinessOnboardingService,sql:DatabaseSync) {
  assert.equal((await onboarding.save("applicant",{...COMPLETE,attested:true},null,2_000)).status,"saved");
  await proveWorkEmail(onboarding,sql,2_100);
  const draft=await onboarding.read("applicant");
  assert.ok(draft);
  assert.equal(draft.readyToSubmit,true);
  return draft;
}

/* ------------------------------------------------------------------ */
/* Failing closed                                                      */
/* ------------------------------------------------------------------ */

// 1
test("a submission without an explicit, current acceptance writes nothing at all",async()=>{
  const refusals=[
    // Absent: an old client, or a request built by hand.
    [{accepted:undefined,version:undefined},"terms_acceptance_required"],
    [{accepted:undefined,version:BUSINESS_PARTICIPATION_TERMS_VERSION},"terms_acceptance_required"],
    // Explicitly declined.
    [{accepted:false,version:BUSINESS_PARTICIPATION_TERMS_VERSION},"terms_acceptance_required"],
    // Malformed: truthy is not acceptance, and neither is a string that reads
    // like one. Only the literal passes.
    [{accepted:"true",version:BUSINESS_PARTICIPATION_TERMS_VERSION},"terms_acceptance_required"],
    [{accepted:1,version:BUSINESS_PARTICIPATION_TERMS_VERSION},"terms_acceptance_required"],
    [{accepted:{},version:BUSINESS_PARTICIPATION_TERMS_VERSION},"terms_acceptance_required"],
    // Accepted, but not to THIS document: absent, malformed, or a version that
    // was current when the page loaded and is not current now.
    [{accepted:true,version:undefined},"terms_version_stale"],
    [{accepted:true,version:null},"terms_version_stale"],
    [{accepted:true,version:42},"terms_version_stale"],
    [{accepted:true,version:""},"terms_version_stale"],
    [{accepted:true,version:"business-participation-terms-2025-01-01"},"terms_version_stale"],
    [{accepted:true,version:`${BUSINESS_PARTICIPATION_TERMS_VERSION} `},"terms_version_stale"],
  ] as const;
  for(const [acceptance,reason] of refusals) {
    const {sql,onboarding,submission}=await setup();
    try {
      const draft=await readyDraft(onboarding,sql);
      assert.deepEqual(await submission.submit("applicant",draft.revision,acceptance,3_000),
        {status:"rejected",reason},JSON.stringify(acceptance));
      nothingWasWritten(sql,JSON.stringify(acceptance));
    } finally {sql.close();}
  }
});

// 2
test("the terms are a separate act from the representative attestation",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    // The statement is withdrawn by editing a detail it covered. The terms are
    // accepted; the attestation is not, and it is still required on its own.
    const edited=await onboarding.save("applicant",{legalName:"Acme Works a.s."},draft.revision,2_500);
    assert.equal(edited.status,"saved");
    const withoutAttestation=await onboarding.read("applicant");
    assert.equal(withoutAttestation?.attestedAt,null);
    assert.deepEqual(await submission.submit("applicant",withoutAttestation!.revision,ACCEPTED,3_000),
      {status:"rejected",reason:"attestation_required"});
    nothingWasWritten(sql,"terms without attestation");

    // ...and the mirror image: attested, but the terms not accepted.
    assert.equal((await onboarding.save("applicant",{attested:true},
      withoutAttestation!.revision,2_600)).status,"saved");
    const attested=await onboarding.read("applicant");
    assert.equal(typeof attested?.attestedAt,"number");
    assert.deepEqual(await submission.submit("applicant",attested!.revision,
      {accepted:false,version:BUSINESS_PARTICIPATION_TERMS_VERSION},3_100),
      {status:"rejected",reason:"terms_acceptance_required"});
    nothingWasWritten(sql,"attestation without terms");

    // Both, and it goes through. The two are recorded in different places,
    // because they are different facts about different things.
    const ready=await onboarding.read("applicant");
    const result=await submission.submit("applicant",ready!.revision,ACCEPTED,3_200);
    assert.equal(result.status,"submitted");
    const application=row(sql,`SELECT attested_at AS attestedAt,terms_version AS termsVersion
      FROM applications`);
    assert.equal(application?.attestedAt,ready!.attestedAt,
      "the attestation timestamp is the draft's own");
    assert.equal(application?.termsVersion,BUSINESS_PARTICIPATION_TERMS_VERSION);
    assert.notEqual(ready!.attestationVersion,BUSINESS_PARTICIPATION_TERMS_VERSION,
      "the attestation and the participation terms are separately versioned documents");
  } finally {sql.close();}
});

/* ------------------------------------------------------------------ */
/* What is recorded, and where it comes from                           */
/* ------------------------------------------------------------------ */

// 3
test("an accepted submission records version, time, application and account atomically",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const result=await submission.submit("applicant",draft.revision,ACCEPTED,3_000);
    assert.equal(result.status,"submitted");
    if(result.status!=="submitted")throw new Error("unreachable");

    const rows=acceptances(sql);
    assert.equal(rows.length,1);
    const [accepted]=rows;
    assert.equal(accepted.termsVersion,BUSINESS_PARTICIPATION_TERMS_VERSION);
    assert.equal(accepted.acceptedAt,3_000,"the time is the server's clock, not the browser's");
    assert.equal(accepted.applicationId,result.applicationId);
    assert.equal(accepted.companyId,result.companyId);
    assert.equal(accepted.accountId,"applicant",
      "the account is the authenticated one, never a value from the request");
    // The round this acceptance is about, so "which submission was this for?"
    // is answerable rather than inferred from timestamps.
    assert.equal(accepted.applicationRevision,
      row(sql,"SELECT revision FROM applications WHERE id=?",result.applicationId)?.revision);
    assert.equal(accepted.mutationId,
      row(sql,"SELECT mutation_id AS mutationId FROM applications WHERE id=?",
        result.applicationId)?.mutationId,
      "the acceptance names the exact submission mutation it was written by");

    // Recorded, and auditable, with no secret in it.
    const audit=row(sql,`SELECT actor_id AS actorId,target_id AS targetId,details_json AS details
      FROM audit_events WHERE action='application.terms_accepted'`);
    assert.equal(audit?.actorId,"applicant");
    assert.equal(audit?.targetId,result.applicationId);
    assert.deepEqual(JSON.parse(String(audit?.details)),
      {termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION,termsLocale:"en"});

    // Nothing commercial moved: accepting terms is not approval and buys nothing.
    const company=row(sql,`SELECT verification,ranking_eligible AS rankingEligible FROM companies`);
    assert.deepEqual([company?.verification,company?.rankingEligible],["pending",0]);
    const participant=row(sql,`SELECT publication_state AS publicationState,
      verification_state AS verificationState,ranking_eligible AS rankingEligible FROM participants`);
    assert.deepEqual([participant?.publicationState,participant?.verificationState,
      participant?.rankingEligible],["private","pending",0]);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM payment_orders"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM support_records"),0);
  } finally {sql.close();}
});

// 4
test("an acceptance that cannot be recorded rolls the whole submission back",async()=>{
  const {sql,onboarding}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const submission=new BusinessSubmissionService(
      failingOn(sql,/INSERT INTO application_terms_acceptances/));
    await assert.rejects(()=>submission.submit("applicant",draft.revision,ACCEPTED,3_000),
      /injected storage failure/);
    // The company, the participant, the membership, the claim, the application
    // and its audit trail all go with it. A business whose acceptance was never
    // written must not exist.
    nothingWasWritten(sql,"a failed acceptance");
    assert.equal(row(sql,"SELECT submitted_at AS submittedAt FROM business_application_drafts")
      ?.submittedAt,null,"and the draft is not marked as spent");
  } finally {sql.close();}
});

// 5
test("a retry after a successful submission records no second acceptance",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const first=await submission.submit("applicant",draft.revision,ACCEPTED,3_000);
    assert.equal(first.status,"submitted");

    // The response was lost and the person pressed the button again, with the
    // same ticked box and the same version.
    assert.equal((await submission.submit("applicant",null,ACCEPTED,3_500)).status,"already_submitted");
    assert.equal((await submission.submit("applicant",draft.revision,ACCEPTED,3_600)).status,
      "already_submitted");
    // The exact successful operation is still complete if replayed after the
    // public document has moved on. A stale or absent acceptance must not turn
    // an idempotent read-back into a demand to accept terms for no new act.
    assert.equal((await submission.submit("applicant",draft.revision,
      {accepted:true,version:"business-participation-terms-old"},3_700)).status,
      "already_submitted");
    assert.equal((await submission.submit("applicant",draft.revision,
      {accepted:false,version:undefined},3_800)).status,"already_submitted");

    assert.equal(acceptances(sql).length,1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM applications"),1);
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM audit_events WHERE action='application.terms_accepted'"),1);
  } finally {sql.close();}
});

// 6
test("two concurrent first submissions produce one business and one acceptance",async()=>{
  const {sql,db,onboarding}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const held=heldAtTransaction(db);
    const slow=new BusinessSubmissionService(held.db).submit("applicant",draft.revision,ACCEPTED,3_000);
    await held.reached;
    // The other tab wins while this one is at the transaction boundary.
    const fast=await new BusinessSubmissionService(db).submit("applicant",draft.revision,ACCEPTED,3_100);
    assert.equal(fast.status,"submitted");
    held.release();
    assert.equal((await slow).status,"already_submitted");

    const rows=acceptances(sql);
    assert.equal(rows.length,1,"the loser records no acceptance of its own");
    assert.equal(rows[0].acceptedAt,3_100,"the acceptance belongs to the submission that won");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1);
  } finally {sql.close();}
});

/* ------------------------------------------------------------------ */
/* Each round on its own                                               */
/* ------------------------------------------------------------------ */

// 7
test("a resubmission records its own acceptance and never reuses the first",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const first=await submission.submit("applicant",draft.revision,ACCEPTED,3_000);
    assert.equal(first.status,"submitted");
    if(first.status!=="submitted")throw new Error("unreachable");

    assert.equal((await review.startReview("reviewer",first.companyId,2,"Picking this up",3_100)).status,
      "reviewing");
    assert.equal((await review.requestChanges("reviewer",first.companyId,3,NOTES,3_200)).status,
      "changes_requested");

    const reopened=await onboarding.read("applicant");
    assert.equal(reopened?.editable,true);
    // A reopened round needs the terms again: the acceptance from the first
    // round is evidence about the first round.
    assert.deepEqual(await submission.submit("applicant",reopened!.revision,
      {accepted:false,version:BUSINESS_PARTICIPATION_TERMS_VERSION},3_300),
      {status:"rejected",reason:"terms_acceptance_required"});
    assert.equal(acceptances(sql).length,1,"a refused resubmission adds nothing");
    assert.equal(row(sql,"SELECT state FROM applications")?.state,"changes_requested",
      "and leaves the application exactly where the reviewer left it");

    const resent=await submission.submit("applicant",reopened!.revision,ACCEPTED,3_400);
    assert.equal(resent.status,"resubmitted");

    const rows=acceptances(sql);
    assert.equal(rows.length,2,"append-only: the first round's acceptance is still there");
    assert.deepEqual(rows.map(accepted=>accepted.acceptedAt),[3_000,3_400]);
    assert.notEqual(rows[0].applicationRevision,rows[1].applicationRevision,
      "each round is recorded against the revision it produced");
    assert.notEqual(rows[0].mutationId,rows[1].mutationId);
    assert.equal(rows[1].applicationId,rows[0].applicationId,"the same application, a later round");
    assert.equal(rows[1].applicationRevision,
      row(sql,"SELECT revision FROM applications")?.revision);
    for(const accepted of rows)
      assert.equal(accepted.termsVersion,BUSINESS_PARTICIPATION_TERMS_VERSION);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1,"still one business");
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM audit_events WHERE action='application.terms_accepted'"),2);
  } finally {sql.close();}
});

// 8
test("a losing or stale resubmission records no acceptance",async()=>{
  const {sql,db,onboarding,submission,review}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const first=await submission.submit("applicant",draft.revision,ACCEPTED,3_000);
    if(first.status!=="submitted")throw new Error("unreachable");
    await review.startReview("reviewer",first.companyId,2,"Picking this up",3_100);
    await review.requestChanges("reviewer",first.companyId,3,NOTES,3_200);
    const reopened=await onboarding.read("applicant");

    // Two tabs send the same round back at once.
    const held=heldAtTransaction(db);
    const slow=new BusinessSubmissionService(held.db)
      .submit("applicant",reopened!.revision,ACCEPTED,3_300);
    await held.reached;
    assert.equal((await submission.submit("applicant",reopened!.revision,ACCEPTED,3_400)).status,
      "resubmitted");
    held.release();
    // The loser is answered with the submission that already happened rather
    // than applying its own round a second time.
    assert.equal((await slow).status,"already_submitted");

    const rows=acceptances(sql);
    assert.equal(rows.length,2,"one acceptance for the first round, one for the winning resubmission");
    assert.deepEqual(rows.map(accepted=>accepted.acceptedAt),[3_000,3_400]);
  } finally {sql.close();}
});

test("a resubmission cannot proceed when the application belongs to another account",async()=>{
  const {sql,accounts,onboarding,submission,review}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const first=await submission.submit("applicant",draft.revision,ACCEPTED,3_000);
    if(first.status!=="submitted")throw new Error("unreachable");
    await review.startReview("reviewer",first.companyId,2,"Picking this up",3_100);
    await review.requestChanges("reviewer",first.companyId,3,NOTES,3_200);

    // Make the reopened draft contain a correction that would be externally
    // visible if the resubmission were allowed to win.
    const reopened=(await onboarding.read("applicant"))!;
    const edited=await onboarding.save("applicant",{displayName:"Acme Corrected"},
      reopened.revision,3_250);
    assert.equal(edited.status,"saved");
    const afterEdit=(await onboarding.read("applicant"))!;
    const reattested=await onboarding.save("applicant",{attested:true},afterEdit.revision,3_260);
    assert.equal(reattested.status,"saved");
    const ready=(await onboarding.read("applicant"))!;

    await accounts.signUp({email:"other@personal.test",password:PASSWORD},3_270,"other");
    // Simulate corrupted or incorrectly reassigned durable ownership. The
    // service must bind the mutation and its evidence to the application owner,
    // not merely write a zero-row acceptance after changing everything else.
    sql.prepare("UPDATE applications SET applicant_id='other'").run();
    const before={
      company:row(sql,"SELECT name FROM companies")?.name,
      participant:row(sql,"SELECT display_name AS displayName FROM participants")?.displayName,
      acceptances:acceptances(sql).length,
      audits:count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='application.terms_accepted'"),
      resolved:row(sql,"SELECT resolved_at AS resolvedAt FROM application_change_requests")?.resolvedAt,
      state:row(sql,"SELECT state FROM applications")?.state,
    };

    assert.deepEqual(await submission.submit("applicant",ready.revision,ACCEPTED,3_300),
      {status:"rejected",reason:"revision_conflict"});
    assert.deepEqual({
      company:row(sql,"SELECT name FROM companies")?.name,
      participant:row(sql,"SELECT display_name AS displayName FROM participants")?.displayName,
      acceptances:acceptances(sql).length,
      audits:count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='application.terms_accepted'"),
      resolved:row(sql,"SELECT resolved_at AS resolvedAt FROM application_change_requests")?.resolvedAt,
      state:row(sql,"SELECT state FROM applications")?.state,
    },before,"the owner mismatch leaves the entire resubmission round untouched");
  } finally {sql.close();}
});

// 9
test("an application submitted under an older version is never claimed to have accepted this one",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    assert.equal((await submission.submit("applicant",draft.revision,ACCEPTED,3_000)).status,"submitted");

    // Stand in for an application that predates this slice: the column holds an
    // older string and there is no acceptance row behind it.
    sql.prepare("UPDATE applications SET terms_version='business-submission-disclosure-2026-09'").run();
    sql.prepare("DELETE FROM application_terms_acceptances").run();

    const application=row(sql,`SELECT id,state,terms_version AS termsVersion FROM applications`);
    assert.equal(application?.termsVersion,"business-submission-disclosure-2026-09");
    assert.equal(acceptances(sql).length,0,
      "an older application carries no acceptance of these terms, and none is invented for it");

    // It is not silently upgraded either: the row keeps its own version until a
    // new submission actually accepts the current one, and a new submission is
    // exactly what a submitted application cannot do.
    assert.equal((await submission.submit("applicant",null,ACCEPTED,3_500)).status,
      "already_submitted");
    assert.equal(row(sql,"SELECT terms_version AS termsVersion FROM applications")?.termsVersion,
      "business-submission-disclosure-2026-09");
    assert.equal(acceptances(sql).length,0);
  } finally {sql.close();}
});

/* ------------------------------------------------------------------ */
/* The HTTP boundary                                                   */
/* ------------------------------------------------------------------ */

function httpSetup(clock={value:10_000}) {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const context:AuthContext={
    db,csrf:CSRF,limiter:new PersistentRateLimiter(db),
    appOrigin:ORIGIN,secureCookies:true,iterations:ITERATIONS,now:()=>clock.value,
  };
  return {sql,db,context,clock,accounts:new AccountService(db,ITERATIONS),
    onboarding:new BusinessOnboardingService(db)};
}

async function request(path:string,options:{body?:unknown;cookies?:Record<string,string>;
  method?:string}={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json"});
  const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
  if(cookieHeader)headers.set("cookie",cookieHeader);
  headers.set("origin",ORIGIN);
  headers.set(CSRF_HEADER_NAME,cookies[CSRF_COOKIE_NAME]??"");
  const method=options.method??"POST";
  const body=method==="GET"?undefined:JSON.stringify(options.body??{});
  return new Request(`${ORIGIN}${path}`,{method,headers,body});
}

function setCookies(response:Response):Record<string,string> {
  const jar:Record<string,string>={};
  for(const value of response.headers.getSetCookie())
    { const [pair]=value.split(";"); const index=pair.indexOf("=");
      jar[pair.slice(0,index)]=pair.slice(index+1); }
  return jar;
}

// 10
test("the submit route fails closed on the terms and says what to do about it",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding}=httpSetup(clock);
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"applicant");
    sql.prepare("UPDATE accounts SET email_verified_at=? WHERE id='applicant'").run(clock.value);
    const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const jar={...anonymous,...setCookies(await handleSignIn(
      await request("/api/auth/sign-in",{body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context))};

    assert.equal((await onboarding.save("applicant",{...COMPLETE,attested:true},null,clock.value)).status,
      "saved");
    await proveWorkEmail(onboarding,sql,clock.value);

    // The server reads the body exactly as it arrives: no coercion, no default.
    const missing=await handleSubmitBusinessApplication(
      await request("/api/business/application/submit",{body:{},cookies:jar}),context);
    assert.equal(missing.status,400);
    assert.deepEqual(await missing.json(),
      {error:"submission_failed",reason:"terms_acceptance_required"});

    const declined=await handleSubmitBusinessApplication(await request(
      "/api/business/application/submit",
      {body:{termsAccepted:false,termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION},cookies:jar}),context);
    assert.equal(declined.status,400);
    assert.deepEqual(await declined.json(),
      {error:"submission_failed",reason:"terms_acceptance_required"});

    const truthy=await handleSubmitBusinessApplication(await request(
      "/api/business/application/submit",
      {body:{termsAccepted:"yes",termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION},cookies:jar}),context);
    assert.equal(truthy.status,400,"a truthy value is not an acceptance");

    // A page that was open when the wording changed: 409, and the body names
    // the version that has to be read now.
    const stale=await handleSubmitBusinessApplication(await request(
      "/api/business/application/submit",
      {body:{termsAccepted:true,termsVersion:"business-participation-terms-2020-01"},cookies:jar}),context);
    assert.equal(stale.status,409);
    assert.deepEqual(await stale.json(),{error:"terms_version_stale",reason:"terms_version_stale",
      termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION});

    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),0);
    assert.equal(acceptances(sql).length,0);

    // ...and the accepted request is the ordinary submission it always was.
    const accepted=await handleSubmitBusinessApplication(
      await request("/api/business/application/submit",{
        body:{...TERMS_BODY,termsLocale:"de"},
        cookies:{...jar,"ot-language":"cs"},
      }),context);
    assert.equal(accepted.status,201);
    const rows=acceptances(sql);
    assert.equal(rows.length,1);
    assert.equal(rows[0].accountId,"applicant");
    assert.equal(rows[0].acceptedAt,clock.value);
    assert.equal(rows[0].termsLocale,"cs",
      "the server-owned preference wins; a locale field in JSON is ignored");
    const audit=row(sql,`SELECT details_json AS details FROM audit_events
      WHERE action='application.terms_accepted'`);
    assert.deepEqual(JSON.parse(String(audit?.details)),
      {termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION,termsLocale:"cs"});
  } finally {sql.close();}
});

test("the submit route keeps completed-request replays idempotent across terms versions",async()=>{
  const clock={value:20_000};
  const {sql,context,accounts,onboarding}=httpSetup(clock);
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"applicant");
    sql.prepare("UPDATE accounts SET email_verified_at=? WHERE id='applicant'").run(clock.value);
    const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const jar={...anonymous,...setCookies(await handleSignIn(
      await request("/api/auth/sign-in",{body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context))};
    assert.equal((await onboarding.save("applicant",{...COMPLETE,attested:true},null,clock.value)).status,
      "saved");
    await proveWorkEmail(onboarding,sql,clock.value);

    const first=await handleSubmitBusinessApplication(
      await request("/api/business/application/submit",{body:TERMS_BODY,cookies:jar}),context);
    assert.equal(first.status,201);

    for(const body of [{},
      {termsAccepted:true,termsVersion:"business-participation-terms-old"}]) {
      const replay=await handleSubmitBusinessApplication(
        await request("/api/business/application/submit",{body,cookies:jar}),context);
      assert.equal(replay.status,200);
      assert.equal((await replay.json() as {status:string}).status,"already_submitted");
    }
    assert.equal(acceptances(sql).length,1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1);
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM audit_events WHERE action='application.terms_accepted'"),1);
  } finally {sql.close();}
});

// 11
test("the draft contract states the same terms the module publishes",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts}=httpSetup(clock);
  try {
    await accounts.signUp({email:EMAIL,password:PASSWORD},clock.value,"applicant");
    sql.prepare("UPDATE accounts SET email_verified_at=? WHERE id='applicant'").run(clock.value);
    const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
    const jar={...anonymous,...setCookies(await handleSignIn(
      await request("/api/auth/sign-in",{body:{email:EMAIL,password:PASSWORD},cookies:anonymous}),context))};

    const read=await handleReadBusinessDraft(
      await request("/api/business/application",{method:"GET",cookies:jar}),context);
    assert.equal(read.status,200);
    const body=await read.json() as {contract:{terms:{version:string;statement:string;
      summary:readonly string[];path:string}}};
    assert.deepEqual(body.contract.terms,{
      version:BUSINESS_PARTICIPATION_TERMS_VERSION,
      statement:BUSINESS_PARTICIPATION_TERMS_STATEMENT,
      summary:BUSINESS_PARTICIPATION_TERMS.summary,
      path:BUSINESS_PARTICIPATION_TERMS_PATH,
    });
  } finally {sql.close();}
});

/* ------------------------------------------------------------------ */
/* What the document is, and is not                                    */
/* ------------------------------------------------------------------ */

// 12
test("the published document says the things the product actually does",()=>{
  const terms=BUSINESS_PARTICIPATION_TERMS;
  assert.equal(terms.version,BUSINESS_PARTICIPATION_TERMS_VERSION);
  assert.deepEqual(terms.sections.map(section=>section.id),
    ["scope","applicant","review","sponsored-ranking","no-payment-terms","record"]);
  for(const section of terms.sections) {
    assert.ok(section.points.length>0,section.id);
    for(const point of section.points)assert.ok(point.trim().length>20,`${section.id}: ${point}`);
  }
  const text=[terms.lead,...terms.sections.flatMap(section=>section.points),
    ...terms.outsidePoints].join(" ").toLowerCase();

  // The founder-required substance, each checked against the wording rather
  // than assumed from a heading.
  for(const required of [
    "not approval","buys nothing","no payment is taken",
    "authorised to submit","representative statement",
    "ask you for changes","approved profile details",
    "higher total means a higher position","recalculated",
    "no position is guaranteed","commercial visibility",
    "never combined","cannot be bought",
    "refund and cancellation terms","accepted separately",
    "the account you were signed in with",
  ])assert.ok(text.includes(required),`the terms must state: ${required}`);

  // ...and the substance it may NOT invent. None of this has been drafted,
  // decided or reviewed, and writing it would manufacture an agreement.
  for(const forbidden of [
    "governing law","jurisdiction","arbitration","indemnif","liability is limited",
    "limitation of liability","warrant that","disclaim","registered office","company number",
    "vat","consumer rights","perpetual","irrevocable","exclusive licence","exclusive license",
    "legally binding contract","waive",
  ])assert.ok(!text.includes(forbidden),`the terms must not invent: ${forbidden}`);

  // Product conditions contain no implementation or legal-review progress
  // commentary. Those facts are tracked in TASKS, where they cannot be mistaken
  // for a term a Business is being asked to accept.
  for(const progressCopy of ["not been reviewed by a lawyer","not written yet",
    "this site collects","today","prevent a complaint","prevent a dispute"])
    assert.ok(!text.includes(progressCopy),`public terms must not contain project state: ${progressCopy}`);
  assert.ok(BUSINESS_PARTICIPATION_TERMS_STATEMENT.toLowerCase().includes("accept"));
});

// 13
test("no payment or checkout is enabled by accepting these terms",()=>{
  assert.equal(PAYMENT_CHECKOUT_AVAILABLE,false,
    "the participation terms do not open a checkout");
  assert.ok(PAYMENT_PLATFORM_GAPS.includes("payment_terms_not_recorded"),
    "payment/refund/cancellation terms still do not exist, and the gap must still say so");
  assert.ok(PAYMENT_PLATFORM_GAPS.includes("checkout_not_implemented"));
  const text=BUSINESS_PARTICIPATION_TERMS.sections
    .flatMap(section=>section.points).join(" ").toLowerCase();
  assert.ok(text.includes("separate from this document"));
  assert.ok(text.includes("not accepting them"));
});

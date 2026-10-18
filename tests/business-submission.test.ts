import {installDatabaseClock} from './helpers/database-clock.ts';
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import {
  BusinessOnboardingService, type WorkEmailVerificationRequestIntent,
} from "../lib/business/onboarding.ts";
import { BusinessSubmissionService } from "../lib/business/submission.ts";
import { CompanyWorkflow } from "../lib/preseason/company-workflow.ts";
import * as workflowModule from "../lib/preseason/company-workflow.ts";
import * as submissionModule from "../lib/business/submission.ts";
import { applicationStateLabels } from "../lib/i18n/flows-en.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { BUSINESS_PARTICIPATION_TERMS_VERSION } from "../lib/business/participation-terms.ts";


/**
 * Submission: the moment the resumable form becomes a real claimed business.
 *
 * What these tests are actually holding is that the moment is indivisible. One
 * transaction creates the company, its canonical participant, the Business link,
 * the owner membership, the application, the company-scoped work-email claim and
 * the mark on the draft - or it creates nothing. Every half of that is a
 * different failure with real consequences: a company nobody can prove they own,
 * a draft that would materialise a second company, an application under review
 * whose legal details somebody can still edit.
 *
 * The second thing they hold is that submitting buys nothing. The company lands
 * unverified, unpublished and not ranking-eligible, exactly where the reviewed
 * approval path expects to find it.
 */
function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  // Default synthetic fixture epoch; explicit race clocks override this, and native expiry tests install no override.
  installDatabaseClock(sql,()=>1_000);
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

const ITERATIONS=MINIMUM_ITERATIONS;
const EMAIL="founder@personal.test";
const PASSWORD="correct horse battery staple";
const DOMAIN="acme-works.test";
const WORK_EMAIL=`petr@${DOMAIN}`;
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

const COMPLETE={legalName:"Acme Works s.r.o.",registrationNumber:"CZ-12345678",
  displayName:"Acme Works",domain:DOMAIN,workEmail:WORK_EMAIL,country:"CZ",
  sector:"Manufacturing",website:"https://acme-works.test",summary:"We make things."};

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  return {sql,db,accounts,onboarding:new BusinessOnboardingService(db),
    submission:new BusinessSubmissionService(db)};
}

/** Drives one full claim and returns the raw token, exactly as the mail would. */
async function proveWorkEmail(onboarding:BusinessOnboardingService,sql:DatabaseSync,now:number) {
  const scheduled:WorkEmailVerificationRequestIntent[]=[];
  assert.deepEqual(await onboarding.requestWorkEmailVerification("account-1",now,
    {schedule:async intent=>{scheduled.push(intent);}}),{status:"verification_sent"});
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
  assert.equal((await onboarding.verifyWorkEmail(claim.token,now+10)).status,"verified");
}

/** A draft that is complete, attested and proved - everything submission needs. */
async function readyDraft(onboarding:BusinessOnboardingService,sql:DatabaseSync,
  overrides:Record<string,unknown>={}) {
  const saved=await onboarding.save("account-1",{...COMPLETE,...overrides,attested:true},null,2_000);
  assert.equal(saved.status,"saved");
  await proveWorkEmail(onboarding,sql,2_100);
  const draft=await onboarding.read("account-1");
  assert.ok(draft);
  assert.equal(draft.readyToSubmit,true);
  return draft;
}

const count=(sql:DatabaseSync,query:string)=>(sql.prepare(query).get() as {n:number}).n;
const row=(sql:DatabaseSync,query:string,...values:SQLInputValue[])=>
  sql.prepare(query).get(...values) as Record<string,unknown>|undefined;

// 1
test("a complete, attested and proved application becomes exactly one business",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const result=await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    assert.equal(result.status,"submitted");
    if(result.status!=="submitted")throw new Error("unreachable");
    const {companyId}=result;

    const company=row(sql,`SELECT slug,name,legal_name AS legalName,registration_number AS registrationNumber,
      domain,country,sector,summary,verification,ranking_eligible AS rankingEligible
      FROM companies WHERE id=?`,companyId);
    assert.deepEqual([company?.slug,company?.name,company?.legalName,company?.registrationNumber],
      ["acme-works","Acme Works","Acme Works s.r.o.","CZ-12345678"]);
    assert.deepEqual([company?.domain,company?.country,company?.sector,company?.summary],
      [DOMAIN,"CZ","Manufacturing","We make things."]);

    // Submitting is a request for review, so nothing about it is commercial: the
    // company is unverified and not eligible, and the participant is private.
    assert.equal(company?.verification,"pending");
    assert.equal(company?.rankingEligible,0);
    const participant=row(sql,`SELECT type,lifecycle_state AS lifecycleState,
      publication_state AS publicationState,verification_state AS verificationState,
      ranking_eligible AS rankingEligible,display_name AS displayName FROM participants WHERE id=?`,companyId);
    assert.deepEqual([participant?.type,participant?.lifecycleState,participant?.publicationState],
      ["business","draft","private"]);
    assert.deepEqual([participant?.verificationState,participant?.rankingEligible],["pending",0]);
    assert.equal(row(sql,"SELECT company_id AS companyId FROM business_participants WHERE participant_id=?",
      companyId)?.companyId,companyId);

    // The person who proved the mailbox is the owner, and the proof is recorded
    // against THIS company rather than only against their account.
    assert.equal(row(sql,"SELECT role FROM memberships WHERE company_id=? AND account_id='account-1'",
      companyId)?.role,"owner");
    const claim=row(sql,`SELECT domain,work_email AS workEmail,verified_at AS verifiedAt
      FROM business_work_email_claims WHERE company_id=? AND account_id='account-1'`,companyId);
    assert.deepEqual([claim?.domain,claim?.workEmail],[DOMAIN,WORK_EMAIL]);
    assert.equal(claim?.verifiedAt,draft.workEmailVerifiedAt,
      "the claim records when the mailbox was actually proved, not when it was submitted");

    // The application exists in the state the person put it in, with what they
    // attested to and the disclosure version they were shown.
    const application=row(sql,`SELECT id,state,revision,attested_at AS attestedAt,
      terms_version AS termsVersion,applicant_id AS applicantId FROM applications WHERE company_id=?`,companyId);
    assert.equal(application?.state,"submitted");
    assert.equal(application?.attestedAt,draft.attestedAt);
    assert.equal(application?.termsVersion,BUSINESS_PARTICIPATION_TERMS_VERSION);
    assert.equal(application?.applicantId,"account-1");
    assert.equal(application?.id,result.applicationId);

    // ...and the draft now points at what it became, which is what stops it ever
    // becoming a second company.
    const marked=row(sql,`SELECT submitted_at AS submittedAt,company_id AS companyId
      FROM business_application_drafts WHERE account_id='account-1'`);
    assert.deepEqual([marked?.submittedAt,marked?.companyId],[3_000,companyId]);
    assert.equal(result.draft.submitted,true);
    assert.equal(result.draft.readyToSubmit,false);

    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='application.created'"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='application.transition'"),1);
  } finally {sql.close();}
});

// 2
test("an application that is not complete, attested and proved cannot be submitted",async()=>{
  for(const scenario of ["incomplete","attestation_required","work_email_unverified"] as const) {
    const {sql,onboarding,submission}=await setup();
    try {
      if(scenario==="incomplete") {
        await onboarding.save("account-1",{...COMPLETE,attested:true},null,2_000);
        await proveWorkEmail(onboarding,sql,2_100);
        // Clearing a required detail after proving the mailbox: complete is a
        // condition at the moment of submitting, not a fact that once held.
        await onboarding.save("account-1",{registrationNumber:""},
          (await onboarding.read("account-1"))!.revision,2_200);
      } else if(scenario==="attestation_required") {
        await onboarding.save("account-1",{...COMPLETE,attested:false},null,2_000);
        await proveWorkEmail(onboarding,sql,2_100);
      } else {
        await onboarding.save("account-1",{...COMPLETE,attested:true},null,2_000);
      }
      const draft=await onboarding.read("account-1");
      assert.equal(draft?.readyToSubmit,false);
      assert.deepEqual(await submission.submit("account-1",draft!.revision,ACCEPTED_TERMS,3_000),
        {status:"rejected",reason:scenario});
      // A refusal writes nothing at all.
      for(const table of ["companies","participants","business_participants","memberships",
        "applications","business_work_email_claims"])
        assert.equal(count(sql,`SELECT COUNT(*) AS n FROM ${table}`),0,`${scenario} must not write ${table}`);
      assert.equal(row(sql,"SELECT submitted_at AS submittedAt FROM business_application_drafts")?.submittedAt,null);
    } finally {sql.close();}
  }
});

// 3
test("submitting without a draft, and submitting on a stale revision, are refused",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    assert.deepEqual(await submission.submit("account-1",null,ACCEPTED_TERMS,3_000),
      {status:"rejected",reason:"no_draft"});
    const draft=await readyDraft(onboarding,sql);
    assert.deepEqual(await submission.submit("account-1",draft.revision+7,ACCEPTED_TERMS,3_000),
      {status:"rejected",reason:"revision_conflict"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),0);
    // The right revision still works, so the refusal was about staleness.
    assert.equal((await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_100)).status,"submitted");
  } finally {sql.close();}
});

// 4
test("submitting twice is the same submission, never a second company",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const first=await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    assert.equal(first.status,"submitted");
    if(first.status!=="submitted")throw new Error("unreachable");

    // The response was lost and the person pressed the button again.
    const again=await submission.submit("account-1",null,ACCEPTED_TERMS,3_500);
    assert.equal(again.status,"already_submitted");
    if(again.status!=="already_submitted")throw new Error("unreachable");
    assert.equal(again.companyId,first.companyId);
    // ...and again with the revision they happen to be holding.
    const third=await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_600);
    assert.equal(third.status,"already_submitted");

    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM participants"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM applications"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM memberships"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_work_email_claims"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='application.transition'"),1);
  } finally {sql.close();}
});

// 5
test("a submitted application is frozen: no save, no new claim, no manual review",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const submitted=await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    assert.equal(submitted.status,"submitted");
    const before=row(sql,`SELECT legal_name AS legalName,domain,work_email AS workEmail,revision
      FROM business_application_drafts WHERE account_id='account-1'`);

    // Editing the legal details a reviewer is looking at.
    assert.deepEqual(await onboarding.save("account-1",{legalName:"Something Else s.r.o."},null,3_100),
      {status:"rejected",reason:"already_submitted"});
    // Moving the claim out from under the company that was created on it.
    assert.deepEqual(await onboarding.save("account-1",
      {domain:"other.test",workEmail:"petr@other.test"},null,3_200),
      {status:"rejected",reason:"already_submitted"});
    assert.deepEqual(await onboarding.requestWorkEmailVerification("account-1",3_300,
      {schedule:async()=>{}}),{status:"rejected",reason:"already_submitted"});
    assert.deepEqual(await onboarding.requestManualReview("account-1",
      "our shared mailbox cannot receive external mail",3_400),
      {status:"rejected",reason:"already_submitted"});

    const after=row(sql,`SELECT legal_name AS legalName,domain,work_email AS workEmail,revision
      FROM business_application_drafts WHERE account_id='account-1'`);
    assert.deepEqual(after,before,"a refused write leaves the draft exactly as it was");
    // The proof that the company rests on is still there and still points at it.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_work_email_claims"),1);
  } finally {sql.close();}
});

// 6
test("company standing is the claim, so it survives what clears the account timestamp",async()=>{
  const {sql,db,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const result=await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    assert.equal(result.status,"submitted");
    if(result.status!=="submitted")throw new Error("unreachable");
    const workflow=new CompanyWorkflow(db);

    // The owner can act on the company they proved.
    assert.equal((await workflow.companyAccess("account-1",result.companyId,true)).accountId,"account-1");

    // The account-level timestamp is the draft-time fact, and slice 1 clears it
    // whenever a claim changes. That must no longer be able to strip an owner of
    // a company that has already been materialised.
    sql.prepare("UPDATE accounts SET work_email_verified_at=NULL WHERE id='account-1'").run();
    assert.equal((await workflow.companyAccess("account-1",result.companyId,true)).accountId,"account-1");

    // Somebody else's membership is not standing, and neither is a membership
    // without a claim: both halves are required.
    await new AccountService(db,ITERATIONS).signUp({email:"other@personal.test",password:PASSWORD},
      1_000,"account-2");
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,'admin',1)")
      .run(result.companyId,"account-2");
    await assert.rejects(workflow.companyAccess("account-2",result.companyId,true),
      /Company access denied/,"a membership with no proved claim is not company standing");

    // A disabled account loses everything regardless of its claim.
    sql.prepare("UPDATE accounts SET disabled_at=9 WHERE id='account-1'").run();
    await assert.rejects(workflow.companyAccess("account-1",result.companyId,true));
  } finally {sql.close();}
});

// 7
test("a domain or a public name another company already holds is refused, not crashed",async()=>{
  for(const clash of ["domain","slug"] as const) {
    const {sql,onboarding,submission}=await setup();
    try {
      // A company that exists already, claiming one or the other.
      sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,created_at)
        VALUES ('incumbent',?,'Incumbent','Incumbent','X-1',?,'CZ','Technology',1)`)
        .run(clash==="slug"?"acme-works":"incumbent",clash==="domain"?DOMAIN:"incumbent.test");
      if(clash==="slug")
        sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,created_at,updated_at)
          VALUES ('incumbent','business','acme-works','Incumbent','CZ','Technology',1,1)`).run();

      const draft=await readyDraft(onboarding,sql);
      assert.deepEqual(await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_000),
        {status:"rejected",reason:clash==="domain"?"domain_already_claimed":"display_name_unavailable"});
      // The whole transaction rolled back: no half-created company survives.
      assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1);
      assert.equal(count(sql,"SELECT COUNT(*) AS n FROM memberships"),0);
      assert.equal(count(sql,"SELECT COUNT(*) AS n FROM applications"),0);
      assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_work_email_claims"),0);
      assert.equal(row(sql,"SELECT submitted_at AS submittedAt FROM business_application_drafts")?.submittedAt,null);
    } finally {sql.close();}
  }
});

// 8
test("a display name with no usable public identifier is refused before anything is written",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    // Saved through the same service the form uses, so this is a name somebody
    // can really end up with rather than a value forced into the row.
    const draft=await readyDraft(onboarding,sql,{displayName:"‼️ ‼️"});
    assert.deepEqual(await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_000),
      {status:"rejected",reason:"display_name_unavailable"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),0);
  } finally {sql.close();}
});

// 9 - deterministic concurrency
test("two submissions of the same application create exactly one company",async()=>{
  const {sql,db,onboarding}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const held=heldAtTransaction(db);
    // The first request reaches its transaction and stops there.
    const slow=new BusinessSubmissionService(held.db).submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    await held.reached;
    // The second one runs to completion in the meantime - the same draft, the
    // same revision, a different tab.
    const fast=await new BusinessSubmissionService(db).submit("account-1",draft.revision,ACCEPTED_TERMS,3_100);
    assert.equal(fast.status,"submitted");
    held.release();
    const late=await slow;

    // The loser learns what happened rather than being told it succeeded, and
    // its own company id was never used.
    assert.equal(late.status,"already_submitted");
    if(late.status!=="already_submitted"||fast.status!=="submitted")throw new Error("unreachable");
    assert.equal(late.companyId,fast.companyId);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM participants"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM memberships"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM applications"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_work_email_claims"),1);
    assert.equal(row(sql,"SELECT company_id AS companyId FROM business_application_drafts")?.companyId,
      fast.companyId);
  } finally {sql.close();}
});

// 10 - deterministic concurrency
test("a submission cannot materialise a claim that changed after it was read",async()=>{
  const {sql,db,onboarding}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const held=heldAtTransaction(db);
    const slow=new BusinessSubmissionService(held.db).submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    await held.reached;

    // While it waits, the applicant changes the company being claimed. That
    // rolls the claim generation and resets the proof, so what the stalled
    // request is holding is a company nobody has proved they belong to.
    const moved=await onboarding.save("account-1",{domain:"other.test",workEmail:"petr@other.test"},
      draft.revision,3_050);
    assert.equal(moved.status,"saved");
    held.release();

    assert.deepEqual(await slow,{status:"rejected",reason:"revision_conflict"});
    // Nothing was created from the claim that no longer exists.
    for(const table of ["companies","participants","memberships","applications",
      "business_work_email_claims"])
      assert.equal(count(sql,`SELECT COUNT(*) AS n FROM ${table}`),0,`${table} must be untouched`);
    const after=row(sql,`SELECT submitted_at AS submittedAt,domain,work_email_state AS workEmailState
      FROM business_application_drafts WHERE account_id='account-1'`);
    assert.deepEqual([after?.submittedAt,after?.domain,after?.workEmailState],
      [null,"other.test","unverified"]);
  } finally {sql.close();}
});

// 11 - deterministic concurrency
test("an account disabled while a submission is in flight materialises nothing",async()=>{
  const {sql,db,onboarding}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const held=heldAtTransaction(db);
    const slow=new BusinessSubmissionService(held.db).submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    await held.reached;
    sql.prepare("UPDATE accounts SET disabled_at=3050 WHERE id='account-1'").run();
    held.release();

    assert.deepEqual(await slow,{status:"rejected",reason:"account_unavailable"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM memberships"),0);
  } finally {sql.close();}
});

// 12 - review rounds 1 and 2
test("no exported path can materialise a company outside the submission boundary",async()=>{
  const {sql,onboarding}=await setup();
  try {
    await readyDraft(onboarding,sql);
    // The account-level fact exists: this account HAS proved a work mailbox, on
    // acme-works.test. That fact alone used to be the whole check.
    assert.notEqual(row(sql,"SELECT work_email_verified_at AS v FROM accounts WHERE id='account-1'")?.v,null);

    // The raw privileged builders are not reachable from anywhere. They wrote a
    // company, an owner membership and company-scoped standing, and they carried
    // their invariants in how the caller composed them - so a second caller
    // composing them differently could create all of that while skipping the
    // compare-and-swap, the attested draft, the disclosure record and the mark
    // on the draft, or could advance an application to `submitted` on its own.
    const forbidden=["materialisationStatements","submissionStatements","createDraft"];
    for(const name of forbidden) {
      assert.equal(name in workflowModule,false,`${name} must not be exported`);
      assert.equal(name in submissionModule,false,`${name} must not be exported`);
      assert.equal(name in CompanyWorkflow.prototype,false,`${name} must not be callable on CompanyWorkflow`);
      assert.equal(name in BusinessSubmissionService.prototype,false,
        `${name} must not be callable on the submission service`);
    }
    // ...and the submission service exposes exactly one operation, so there is
    // no second entry point to compose either.
    assert.deepEqual(Object.getOwnPropertyNames(BusinessSubmissionService.prototype)
      .filter(name=>name!=="constructor"),["submit"]);
    assert.deepEqual(Object.keys(submissionModule).sort(),["BusinessSubmissionService"]);
    // The shared workflow keeps its authorization and review state machine and
    // nothing that creates a business. `systemAccept` is the automatic review's
    // one guarded decision on an existing submission (lib/business/auto-review.ts).
    assert.deepEqual(Object.getOwnPropertyNames(CompanyWorkflow.prototype)
      .filter(name=>name!=="constructor").sort(),
      ["companyAccess","enabledIdentity","identity","platformAccess","setEligibility","systemAccept","transition"]);

    // Nothing was created by any of that.
    for(const table of ["companies","participants","memberships","applications",
      "business_work_email_claims"])
      assert.equal(count(sql,`SELECT COUNT(*) AS n FROM ${table}`),0,`${table} must be untouched`);
  } finally {sql.close();}
});

// 13 - review round 2
test("a verified but unattested or mismatched draft cannot become a company",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    // Verified, and then the attestation withdrawn: the proof is still durable,
    // but nobody has stated that these details are accurate.
    const withdrawn=await onboarding.save("account-1",{attested:false},draft.revision,2_500);
    assert.equal(withdrawn.status,"saved");
    assert.deepEqual(await submission.submit("account-1",null,ACCEPTED_TERMS,3_000),
      {status:"rejected",reason:"attestation_required"});
    for(const table of ["companies","participants","memberships","applications",
      "business_work_email_claims"])
      assert.equal(count(sql,`SELECT COUNT(*) AS n FROM ${table}`),0,`${table} must be untouched`);

    // Attested again, and submitted: the company says exactly what the attested
    // draft said, because the insert reads its values from that row rather than
    // from anything handed to it.
    const reattested=await onboarding.save("account-1",{attested:true},
      (await onboarding.read("account-1"))!.revision,2_600);
    assert.equal(reattested.status,"saved");
    const current=(await onboarding.read("account-1"))!;
    const result=await submission.submit("account-1",current.revision,ACCEPTED_TERMS,3_100);
    assert.equal(result.status,"submitted");
    if(result.status!=="submitted")throw new Error("unreachable");
    const company=row(sql,`SELECT name,legal_name AS legalName,registration_number AS registrationNumber,
      domain,country,sector,summary FROM companies WHERE id=?`,result.companyId);
    // node:sqlite hands back null-prototype rows, so this is spread into a plain
    // object before comparing.
    assert.deepEqual({...company},{name:current.displayName,legalName:current.legalName,
      registrationNumber:current.registrationNumber,domain:current.domain,country:current.country,
      sector:current.sector,summary:current.summary});
    // The participant mirrors that same company row.
    const participant=row(sql,"SELECT slug,display_name AS displayName,country,category FROM participants WHERE id=?",
      result.companyId);
    assert.deepEqual([participant?.displayName,participant?.country,participant?.category],
      [current.displayName,current.country,current.sector]);
    // The attestation recorded on the application is the draft's own timestamp.
    assert.equal(row(sql,"SELECT attested_at AS attestedAt FROM applications WHERE company_id=?",
      result.companyId)?.attestedAt,current.attestedAt);
  } finally {sql.close();}
});

// 13b - review rounds 1 and 2
test("a proof that already became a company cannot be spent on a second one",async()=>{
  const {sql,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    assert.equal((await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_000)).status,"submitted");

    // The draft is still 'verified' - that is what the frozen record says - but
    // the proof on it has been spent, and the only path that could spend it
    // answers with the submission that already happened.
    const again=await submission.submit("account-1",null,ACCEPTED_TERMS,4_000);
    assert.equal(again.status,"already_submitted");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_work_email_claims"),1);
    // ...and the draft cannot be reopened to produce another one.
    assert.deepEqual(await onboarding.save("account-1",{displayName:"Acme Works Two"},null,4_100),
      {status:"rejected",reason:"already_submitted"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1);
  } finally {sql.close();}
});

// 13c - review round 2
test("an attestation withdrawn while a submission is in flight materialises nothing",async()=>{
  const {sql,db,onboarding}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const held=heldAtTransaction(db);
    const slow=new BusinessSubmissionService(held.db).submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    await held.reached;

    // The person unticks the representative statement before the transaction
    // runs. Nothing may be created from details nobody currently stands behind.
    const withdrawn=await onboarding.save("account-1",{attested:false},draft.revision,3_050);
    assert.equal(withdrawn.status,"saved");
    held.release();

    assert.deepEqual(await slow,{status:"rejected",reason:"revision_conflict"});
    for(const table of ["companies","participants","memberships","applications",
      "business_work_email_claims"])
      assert.equal(count(sql,`SELECT COUNT(*) AS n FROM ${table}`),0,`${table} must be untouched`);
    assert.equal(row(sql,"SELECT submitted_at AS submittedAt FROM business_application_drafts")?.submittedAt,null);
  } finally {sql.close();}
});

// 14 - review round 1, blocker 1
test("a submitted application is not called under review until a reviewer starts one",async()=>{
  const {sql,db,onboarding,submission}=await setup();
  try {
    const draft=await readyDraft(onboarding,sql);
    const result=await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    assert.equal(result.status,"submitted");
    if(result.status!=="submitted")throw new Error("unreachable");

    // The screen is given the state the application record actually holds,
    // rather than inferring one from "this draft was submitted".
    assert.equal(result.draft.applicationState,"submitted");
    assert.equal((await onboarding.read("account-1"))?.applicationState,"submitted");
    // submitted and under_review are different states that only a reviewer moves
    // between, so they must never read the same on screen.
    assert.notEqual(applicationStateLabels.submitted,applicationStateLabels.under_review);
    assert.equal(/under\s*review/i.test(applicationStateLabels.submitted),false,
      "submitting does not start a review, so it must not say one is under way");

    // Once a reviewer really does start, the state - and only then the label -
    // becomes under_review.
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,work_email_verified_at,created_at)
      VALUES ('reviewer','test','reviewer','reviewer@operator.test',1,1)`).run();
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();
    await new CompanyWorkflow(db).transition("reviewer",result.companyId,2,"under_review",
      {notes:"Review started"},3_500);
    assert.equal((await onboarding.read("account-1"))?.applicationState,"under_review");
    assert.equal(applicationStateLabels.under_review,"Under review");
  } finally {sql.close();}
});

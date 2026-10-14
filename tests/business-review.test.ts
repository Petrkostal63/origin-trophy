import {installDatabaseClock} from './helpers/database-clock.ts';
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import {
  BusinessOnboardingService, canSubmitDraft, type WorkEmailVerificationRequestIntent,
} from "../lib/business/onboarding.ts";
import { BusinessSubmissionService } from "../lib/business/submission.ts";
import { BusinessReviewService } from "../lib/business/review.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { BUSINESS_PARTICIPATION_TERMS_VERSION } from "../lib/business/participation-terms.ts";


/**
 * The review round trip: a reviewer picks an application up, sends it back with
 * the changes that are needed, and the applicant corrects it and sends it back.
 *
 * What these tests hold above everything else is that a `changes_requested`
 * application is never a dead end. The state and the reviewer's reason are one
 * transaction, the applicant reads the reason verbatim, the form reopens for
 * exactly the fields that may move, and resubmission corrects the business that
 * already exists rather than creating a second one.
 *
 * And that none of it is commercial: the company stays unverified and not
 * ranking-eligible through every step here.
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
const PASSWORD="correct horse battery staple";
const DOMAIN="acme-works.test";
const WORK_EMAIL=`petr@${DOMAIN}`;
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));
const NOTES="The registered name does not match the register entry you gave us.";

const COMPLETE={legalName:"Acme Works s.r.o.",registrationNumber:"CZ-12345678",
  displayName:"Acme Works",domain:DOMAIN,workEmail:WORK_EMAIL,country:"CZ",
  sector:"Manufacturing",website:"https://acme-works.test",summary:"We make things."};

const count=(sql:DatabaseSync,query:string)=>(sql.prepare(query).get() as {n:number}).n;
const row=(sql:DatabaseSync,query:string,...values:SQLInputValue[])=>
  sql.prepare(query).get(...values) as Record<string,unknown>|undefined;

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,ITERATIONS);
  await accounts.signUp({email:"founder@personal.test",password:PASSWORD},1_000,"applicant");
  await accounts.signUp({email:"reviewer@operator.test",password:PASSWORD},1_000,"reviewer");
  // The reviewer role is a platform fact, and `platformAccess` also demands the
  // account-level work-email proof, exactly as the reviewed helper always has.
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

/** An application that exists, is submitted, and is waiting for a reviewer. */
async function submittedApplication(sql:DatabaseSync,onboarding:BusinessOnboardingService,
  submission:BusinessSubmissionService) {
  const saved=await onboarding.save("applicant",{...COMPLETE,attested:true},null,2_000);
  assert.equal(saved.status,"saved");
  await proveWorkEmail(onboarding,sql,2_100);
  const draft=await onboarding.read("applicant");
  assert.ok(draft);
  const result=await submission.submit("applicant",draft.revision,ACCEPTED_TERMS,3_000);
  assert.equal(result.status,"submitted");
  if(result.status!=="submitted")throw new Error("unreachable");
  return result.companyId;
}

/** Submitted, picked up, and sent back with notes. */
async function reopenedApplication(sql:DatabaseSync,onboarding:BusinessOnboardingService,
  submission:BusinessSubmissionService,review:BusinessReviewService) {
  const companyId=await submittedApplication(sql,onboarding,submission);
  const picked=await review.startReview("reviewer",companyId,2,"Picking this up",3_100);
  assert.equal(picked.status,"reviewing");
  const sentBack=await review.requestChanges("reviewer",companyId,3,NOTES,3_200);
  assert.equal(sentBack.status,"changes_requested");
  return companyId;
}

// 1
test("a reviewer picks an application up and sends it back with the reason attached",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const companyId=await submittedApplication(sql,onboarding,submission);
    assert.equal(row(sql,"SELECT state,revision FROM applications WHERE company_id=?",companyId)?.state,
      "submitted");

    const picked=await review.startReview("reviewer",companyId,2,"Picking this up",3_100);
    assert.equal(picked.status,"reviewing");
    if(picked.status!=="reviewing")throw new Error("unreachable");
    assert.equal(picked.application.state,"under_review");
    assert.equal(picked.application.revision,3);
    assert.equal(picked.application.outstandingChangeRequest,null);

    const sentBack=await review.requestChanges("reviewer",companyId,3,NOTES,3_200);
    assert.equal(sentBack.status,"changes_requested");
    if(sentBack.status!=="changes_requested")throw new Error("unreachable");
    assert.equal(sentBack.application.state,"changes_requested");
    assert.equal(sentBack.application.outstandingChangeRequest?.notes,NOTES);

    // The state and the reason are one fact. There is no ordering in which the
    // applicant can see the state without the reason for it.
    const stored=row(sql,`SELECT notes,requested_revision AS requestedRevision,reviewer_id AS reviewerId,
      resolved_at AS resolvedAt FROM application_change_requests WHERE company_id=?`,companyId);
    assert.deepEqual([stored?.notes,stored?.requestedRevision,stored?.reviewerId,stored?.resolvedAt],
      [NOTES,4,"reviewer",null]);

    // ...and the applicant reads it verbatim, on their own screen.
    const draft=await onboarding.read("applicant");
    assert.equal(draft?.applicationState,"changes_requested");
    assert.equal(draft?.changeRequest?.notes,NOTES);
    assert.equal(draft?.editable,true,"the form reopens, which is the point of asking");

    // Nothing commercial moved at any step.
    const company=row(sql,"SELECT verification,ranking_eligible AS rankingEligible FROM companies WHERE id=?",companyId);
    assert.deepEqual([company?.verification,company?.rankingEligible],["pending",0]);
    const participant=row(sql,`SELECT publication_state AS publicationState,
      verification_state AS verificationState,ranking_eligible AS rankingEligible
      FROM participants WHERE id=?`,companyId);
    assert.deepEqual([participant?.publicationState,participant?.verificationState,participant?.rankingEligible],
      ["private","pending",0]);
  } finally {sql.close();}
});

// 2
test("only a reviewer reviews, and never their own company",async()=>{
  const {sql,db,onboarding,submission,review}=await setup();
  try {
    const companyId=await submittedApplication(sql,onboarding,submission);

    // The applicant is not a reviewer, however much they own the company.
    assert.deepEqual(await review.startReview("applicant",companyId,2,"let me in",3_100),
      {status:"rejected",reason:"forbidden"});
    assert.deepEqual(await review.requestChanges("applicant",companyId,2,NOTES,3_100),
      {status:"rejected",reason:"forbidden"});

    // A real reviewer who happens to belong to the company is refused too, on
    // both operations and on the read.
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,'reviewer','admin',1)")
      .run(companyId);
    assert.deepEqual(await review.startReview("reviewer",companyId,2,"my own",3_100),
      {status:"rejected",reason:"own_company"});
    assert.deepEqual(await review.requestChanges("reviewer",companyId,2,NOTES,3_100),
      {status:"rejected",reason:"own_company"});
    assert.equal(await review.read("reviewer",companyId),null);
    // ...and it is not offered in the queue either, rather than offered and refused.
    assert.deepEqual(await review.queue("reviewer"),[]);
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,"submitted");

    // The queue is reviewer-only as well.
    await assert.rejects(review.queue("applicant"),/Platform access denied/);
    void db;
  } finally {sql.close();}
});

// 3
test("a change request without a usable reason is refused, in the service and in the schema",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const companyId=await submittedApplication(sql,onboarding,submission);
    await review.startReview("reviewer",companyId,2,"Picking this up",3_100);

    for(const notes of ["","   ","too short",null,"x".repeat(2_001)]) {
      assert.deepEqual(await review.requestChanges("reviewer",companyId,3,notes as string,3_200),
        {status:"rejected",reason:"notes_required"});
    }
    // Nothing was written, so the application is still where the reviewer left it.
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,"under_review");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM application_change_requests"),0);

    // The same minimum holds of the stored row, not only of that code path.
    const applicationId=row(sql,"SELECT id FROM applications WHERE company_id=?",companyId)?.id as string;
    assert.throws(()=>sql.prepare(`INSERT INTO application_change_requests(id,application_id,company_id,
      reviewer_id,notes,requested_at,requested_revision) VALUES ('cr-bad',?,?,'reviewer','too short',1,1)`)
      .run(applicationId,companyId),/change_requests_notes/);
  } finally {sql.close();}
});

// 4
test("reviewer decisions are revision-safe and follow the state machine",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const companyId=await submittedApplication(sql,onboarding,submission);
    // A stale revision is refused on both operations.
    assert.deepEqual(await review.startReview("reviewer",companyId,99,"stale",3_100),
      {status:"rejected",reason:"revision_conflict"});
    // Changes cannot be requested on an application nobody has picked up: the
    // state machine allows changes_requested only out of under_review.
    assert.deepEqual(await review.requestChanges("reviewer",companyId,2,NOTES,3_100),
      {status:"rejected",reason:"not_reviewable"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM application_change_requests"),0);

    await review.startReview("reviewer",companyId,2,"Picking this up",3_200);
    assert.deepEqual(await review.requestChanges("reviewer",companyId,2,NOTES,3_300),
      {status:"rejected",reason:"revision_conflict"});
    assert.equal((await review.requestChanges("reviewer",companyId,3,NOTES,3_400)).status,
      "changes_requested");
    // A second round cannot be opened while one is outstanding.
    assert.deepEqual(await review.requestChanges("reviewer",companyId,4,NOTES,3_500),
      {status:"rejected",reason:"not_reviewable"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM application_change_requests"),1);
  } finally {sql.close();}
});

// 5
test("a reopened form takes corrections, withdraws the attestation, and locks the claim",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    await reopenedApplication(sql,onboarding,submission,review);
    const before=(await onboarding.read("applicant"))!;
    assert.equal(before.editable,true);
    assert.notEqual(before.attestedAt,null);

    // A detail the representative attested to moves, so the attestation goes
    // with it and has to be given again before this can be sent back.
    const corrected=await onboarding.save("applicant",
      {legalName:"Acme Works a.s.",attested:true},before.revision,3_300);
    assert.equal(corrected.status,"saved");
    if(corrected.status!=="saved")throw new Error("unreachable");
    assert.equal(corrected.draft.legalName,"Acme Works a.s.");
    assert.equal(corrected.draft.attestedAt,null,
      "a ticked box from before the edit is not consent to what it became");
    assert.equal(corrected.draft.readyToSubmit,false);

    // The claim is not editable here: the company on the board was created
    // against that proved domain, and re-proving one for a company that already
    // exists is not something this phase can do.
    for(const patch of [{domain:"somewhere-else.test"},{workEmail:`petr@somewhere-else.test`}]) {
      assert.deepEqual(await onboarding.save("applicant",patch,
        (await onboarding.read("applicant"))!.revision,3_400),
        {status:"rejected",reason:"claim_locked"});
    }
    const after=(await onboarding.read("applicant"))!;
    assert.equal(after.domain,DOMAIN);
    assert.equal(after.workEmailState,"verified","a refused edit leaves the proof alone");

    // Re-attesting makes it sendable again.
    const reattested=await onboarding.save("applicant",{attested:true},after.revision,3_500);
    assert.equal(reattested.status,"saved");
    assert.equal((await onboarding.read("applicant"))?.readyToSubmit,true);
  } finally {sql.close();}
});

// 6
test("resubmission corrects the business that exists and closes the round",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const companyId=await reopenedApplication(sql,onboarding,submission,review);
    const edited=await onboarding.save("applicant",
      {legalName:"Acme Works a.s.",registrationNumber:"CZ-99999999",displayName:"Acme Works Group",
        attested:true},(await onboarding.read("applicant"))!.revision,3_300);
    assert.equal(edited.status,"saved");
    await onboarding.save("applicant",{attested:true},
      (await onboarding.read("applicant"))!.revision,3_350);

    const ready=(await onboarding.read("applicant"))!;
    assert.equal(ready.readyToSubmit,true);
    const result=await submission.submit("applicant",ready.revision,ACCEPTED_TERMS,3_400);
    assert.equal(result.status,"resubmitted");
    if(result.status!=="resubmitted")throw new Error("unreachable");
    assert.equal(result.companyId,companyId);

    // One business, corrected - not a second one.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM applications"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM memberships"),1);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_work_email_claims"),1);
    const company=row(sql,`SELECT name,legal_name AS legalName,registration_number AS registrationNumber,
      domain,slug,verification,ranking_eligible AS rankingEligible FROM companies WHERE id=?`,companyId);
    assert.deepEqual([company?.name,company?.legalName,company?.registrationNumber],
      ["Acme Works Group","Acme Works a.s.","CZ-99999999"]);
    assert.equal(company?.domain,DOMAIN,"the domain is not something resubmission can move");
    assert.equal(company?.slug,"acme-works-group");
    // Still nothing commercial.
    assert.deepEqual([company?.verification,company?.rankingEligible],["pending",0]);
    // The participant mirrors the corrected company.
    const participant=row(sql,`SELECT slug,display_name AS displayName,category
      FROM participants WHERE id=?`,companyId);
    assert.deepEqual([participant?.slug,participant?.displayName],["acme-works-group","Acme Works Group"]);

    // The application is back with the reviewer and the round is closed, so the
    // applicant is not left staring at notes they have acted on.
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,"submitted");
    const closed=row(sql,`SELECT resolved_at AS resolvedAt,resolved_revision AS resolvedRevision
      FROM application_change_requests WHERE company_id=?`,companyId);
    assert.deepEqual([closed?.resolvedAt,closed?.resolvedRevision],[3_400,5]);
    // ...and the form is closed again, because the state says so.
    const after=(await onboarding.read("applicant"))!;
    assert.equal(after.editable,false);
    assert.equal(after.changeRequest,null);
    assert.deepEqual(await onboarding.save("applicant",{legalName:"Changed again s.r.o."},null,3_500),
      {status:"rejected",reason:"already_submitted"});
  } finally {sql.close();}
});

// 7
test("resubmission refuses an incomplete, unattested or stale correction",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const companyId=await reopenedApplication(sql,onboarding,submission,review);
    const reopened=(await onboarding.read("applicant"))!;

    // The attestation was withdrawn by the correction and not given again.
    await onboarding.save("applicant",{legalName:"Acme Works a.s.",attested:true},
      reopened.revision,3_300);
    assert.deepEqual(await submission.submit("applicant",null,ACCEPTED_TERMS,3_350),
      {status:"rejected",reason:"attestation_required"});
    // A required detail cleared.
    await onboarding.save("applicant",{registrationNumber:""},
      (await onboarding.read("applicant"))!.revision,3_360);
    assert.deepEqual(await submission.submit("applicant",null,ACCEPTED_TERMS,3_370),
      {status:"rejected",reason:"incomplete"});
    // A stale draft revision.
    assert.deepEqual(await submission.submit("applicant",1,ACCEPTED_TERMS,3_380),
      {status:"rejected",reason:"revision_conflict"});

    // None of that touched the record.
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,
      "changes_requested");
    assert.equal(row(sql,"SELECT legal_name AS legalName FROM companies WHERE id=?",companyId)?.legalName,
      "Acme Works s.r.o.");
    assert.equal(row(sql,"SELECT resolved_at AS resolvedAt FROM application_change_requests")?.resolvedAt,null);
  } finally {sql.close();}
});

// 8 - deterministic concurrency
test("two change requests in flight leave exactly one round open",async()=>{
  const {sql,db,onboarding,submission,review}=await setup();
  try {
    const companyId=await submittedApplication(sql,onboarding,submission);
    await review.startReview("reviewer",companyId,2,"Picking this up",3_100);

    const held=heldAtTransaction(db);
    const slow=new BusinessReviewService(held.db).requestChanges("reviewer",companyId,3,NOTES,3_200);
    await held.reached;
    const fast=await review.requestChanges("reviewer",companyId,3,"A different thing is wrong here",3_250);
    assert.equal(fast.status,"changes_requested");
    held.release();

    assert.deepEqual(await slow,{status:"rejected",reason:"revision_conflict"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM application_change_requests"),1);
    assert.equal(row(sql,"SELECT notes FROM application_change_requests")?.notes,
      "A different thing is wrong here");
    // Three transitions happened in all: the applicant's submission, the
    // pick-up, and the one change request that won. The loser wrote no audit row
    // because its own statements were gated on a mutation id it never set.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='application.transition'"),3);
    assert.equal(row(sql,"SELECT revision FROM applications WHERE company_id=?",companyId)?.revision,4);
  } finally {sql.close();}
});

// 9 - deterministic concurrency
test("two resubmissions in flight correct the business exactly once",async()=>{
  const {sql,db,onboarding,submission,review}=await setup();
  try {
    const companyId=await reopenedApplication(sql,onboarding,submission,review);
    await onboarding.save("applicant",{legalName:"Acme Works a.s.",attested:true},
      (await onboarding.read("applicant"))!.revision,3_300);
    await onboarding.save("applicant",{attested:true},
      (await onboarding.read("applicant"))!.revision,3_310);
    const ready=(await onboarding.read("applicant"))!;

    const held=heldAtTransaction(db);
    const slow=new BusinessSubmissionService(held.db).submit("applicant",ready.revision,ACCEPTED_TERMS,3_400);
    await held.reached;
    // The same application sent back from a second tab, on the same revision.
    const fast=await submission.submit("applicant",ready.revision,ACCEPTED_TERMS,3_450);
    assert.equal(fast.status,"resubmitted");
    held.release();

    // The loser is told what happened rather than told it succeeded, and the
    // application moved exactly one step.
    const late=await slow;
    assert.equal(late.status,"already_submitted");
    assert.equal(row(sql,"SELECT state,revision FROM applications WHERE company_id=?",companyId)?.revision,5);
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,"submitted");
    assert.equal(row(sql,"SELECT legal_name AS legalName FROM companies WHERE id=?",companyId)?.legalName,
      "Acme Works a.s.");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),1);
    // The round was closed once, by the resubmission that answered it.
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM application_change_requests WHERE resolved_at IS NOT NULL"),1);
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM audit_events WHERE action='application.transition'"),4);
  } finally {sql.close();}
});

// 9b - deterministic concurrency
test("a resubmission cannot land on an application revision it never read",async()=>{
  const {sql,db,onboarding,submission,review}=await setup();
  try {
    const companyId=await reopenedApplication(sql,onboarding,submission,review);
    await onboarding.save("applicant",{legalName:"Acme Works a.s.",attested:true},
      (await onboarding.read("applicant"))!.revision,3_300);
    await onboarding.save("applicant",{attested:true},
      (await onboarding.read("applicant"))!.revision,3_310);
    const ready=(await onboarding.read("applicant"))!;

    const held=heldAtTransaction(db);
    const slow=new BusinessSubmissionService(held.db).submit("applicant",ready.revision,ACCEPTED_TERMS,3_400);
    await held.reached;
    // Something moves the application without taking it out of
    // `changes_requested`. Nothing in this phase does that - the state machine
    // lets a reopened application go only back to `submitted`, and only the
    // applicant can do that - which is precisely why the resubmission pins the
    // application revision it read instead of trusting the state alone. Written
    // here directly, because there is no legal path that produces it today and
    // the pin has to keep holding when one is added.
    sql.prepare("UPDATE applications SET revision=revision+1 WHERE company_id=?").run(companyId);
    held.release();

    assert.deepEqual(await slow,{status:"rejected",reason:"revision_conflict"});
    assert.equal(row(sql,"SELECT legal_name AS legalName FROM companies WHERE id=?",companyId)?.legalName,
      "Acme Works s.r.o.","the company must not be corrected past a revision nobody read");
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,
      "changes_requested");
    assert.equal(row(sql,"SELECT resolved_at AS resolvedAt FROM application_change_requests")?.resolvedAt,null);
  } finally {sql.close();}
});

// 10 - deterministic concurrency
test("a save that races the resubmission it was built on writes nothing",async()=>{
  const {sql,db,onboarding,submission,review}=await setup();
  try {
    const companyId=await reopenedApplication(sql,onboarding,submission,review);
    const ready=(await onboarding.read("applicant"))!;
    assert.equal(ready.readyToSubmit,true);

    const held=heldAtTransaction(db);
    const slow=new BusinessOnboardingService(held.db)
      .save("applicant",{summary:"A late edit nobody reviewed"},ready.revision,3_300);
    await held.reached;
    // The applicant sends it back from another tab first.
    assert.equal((await submission.submit("applicant",ready.revision,ACCEPTED_TERMS,3_350)).status,"resubmitted");
    held.release();

    const result=await slow;
    assert.equal(result.status,"rejected");
    // The edit did not reach the draft, so it cannot reach the reviewer either.
    assert.equal(row(sql,"SELECT summary FROM business_application_drafts")?.summary,"We make things.");
    assert.equal(row(sql,"SELECT summary FROM companies WHERE id=?",companyId)?.summary,"We make things.");
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,"submitted");
  } finally {sql.close();}
});

// 11
test("the queue shows what is waiting, oldest first, with the outstanding round",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const companyId=await reopenedApplication(sql,onboarding,submission,review);
    const queue=await review.queue("reviewer");
    assert.equal(queue.length,1);
    assert.equal(queue[0].companyId,companyId);
    assert.equal(queue[0].state,"changes_requested");
    assert.equal(queue[0].outstandingChangeRequest?.notes,NOTES);
    // An accepted application is finished, so it leaves the queue.
    sql.prepare("UPDATE applications SET state='accepted' WHERE company_id=?").run(companyId);
    assert.deepEqual(await review.queue("reviewer"),[]);
  } finally {sql.close();}
});

// 12 - review round 1, blocker 1
test("the control the reopened form actually uses lets a resubmission happen",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    // Before any of it: no draft at all, nothing to submit.
    assert.equal(canSubmitDraft(null),false);

    const companyId=await submittedApplication(sql,onboarding,submission);
    // Submitted and closed: the control is inert, which is correct.
    assert.equal(canSubmitDraft(await onboarding.read("applicant")),false);

    await review.startReview("reviewer",companyId,2,"Picking this up",3_100);
    await review.requestChanges("reviewer",companyId,3,NOTES,3_200);
    // Reopened but not corrected yet: the attestation still stands, so it is
    // ready, and the button must be live.
    const reopened=(await onboarding.read("applicant"))!;
    assert.equal(reopened.submitted,true);
    assert.equal(reopened.editable,true);
    assert.equal(reopened.applicationState,"changes_requested");
    assert.equal(canSubmitDraft(reopened),true,
      "a submitted, editable, changes_requested draft must be resubmittable");

    // A correction withdraws the attestation, so the control goes inert until it
    // is given again - and comes back after.
    await onboarding.save("applicant",{legalName:"Acme Works a.s.",attested:true},
      reopened.revision,3_300);
    assert.equal(canSubmitDraft(await onboarding.read("applicant")),false);
    await onboarding.save("applicant",{attested:true},
      (await onboarding.read("applicant"))!.revision,3_310);
    const ready=(await onboarding.read("applicant"))!;
    assert.equal(canSubmitDraft(ready),true);

    // ...and acting on it really does resubmit.
    assert.equal((await submission.submit("applicant",ready.revision,ACCEPTED_TERMS,3_400)).status,"resubmitted");
    // Closed again, so the control is inert again.
    assert.equal(canSubmitDraft(await onboarding.read("applicant")),false);
  } finally {sql.close();}
});

// 13 - review round 1, blocker 2
test("a reviewer who joins the company mid-flight writes nothing",async()=>{
  for(const operation of ["start","changes"] as const) {
    const {sql,db,onboarding,submission,review}=await setup();
    try {
      const companyId=await submittedApplication(sql,onboarding,submission);
      if(operation==="changes")await review.startReview("reviewer",companyId,2,"Picking this up",3_100);
      const revision=operation==="start"?2:3;
      const stateBefore=row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state;
      const auditBefore=count(sql,
        "SELECT COUNT(*) AS n FROM audit_events WHERE action='application.transition'");

      const held=heldAtTransaction(db);
      const service=new BusinessReviewService(held.db);
      const slow=operation==="start"
        ?service.startReview("reviewer",companyId,revision,"Picking this up",3_200)
        :service.requestChanges("reviewer",companyId,revision,NOTES,3_200);
      await held.reached;
      // Authorization was checked before the transaction opened. Between that
      // check and the write, this reviewer joins the company they are reviewing.
      sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,'reviewer','viewer',1)")
        .run(companyId);
      held.release();

      assert.deepEqual(await slow,{status:"rejected",reason:"own_company"},
        `${operation} must refuse once the reviewer belongs to the company`);
      assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,
        stateBefore,"no transition may land");
      assert.equal(count(sql,
        "SELECT COUNT(*) AS n FROM audit_events WHERE action='application.transition'"),auditBefore);
      assert.equal(count(sql,"SELECT COUNT(*) AS n FROM application_change_requests"),0);
    } finally {sql.close();}
  }
});

// 14 - review round 1, blocker 2
test("a reviewer whose authorization is revoked mid-flight writes nothing",async()=>{
  for(const revoke of ["role","disabled"] as const) {
    for(const operation of ["start","changes"] as const) {
      const {sql,db,onboarding,submission,review}=await setup();
      try {
        const companyId=await submittedApplication(sql,onboarding,submission);
        if(operation==="changes")await review.startReview("reviewer",companyId,2,"Picking this up",3_100);
        const revision=operation==="start"?2:3;
        const stateBefore=row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state;

        const held=heldAtTransaction(db);
        const service=new BusinessReviewService(held.db);
        const slow=operation==="start"
          ?service.startReview("reviewer",companyId,revision,"Picking this up",3_200)
          :service.requestChanges("reviewer",companyId,revision,NOTES,3_200);
        await held.reached;
        // The role is taken away, or the account is disabled, after the check
        // and before the write.
        if(revoke==="role")sql.prepare("DELETE FROM platform_roles WHERE account_id='reviewer'").run();
        else sql.prepare("UPDATE accounts SET disabled_at=3150 WHERE id='reviewer'").run();
        held.release();

        assert.deepEqual(await slow,{status:"rejected",reason:"forbidden"},
          `${operation} must refuse once the ${revoke} authorization is gone`);
        assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,
          stateBefore,"no privileged write may land");
        assert.equal(count(sql,"SELECT COUNT(*) AS n FROM application_change_requests"),0);
      } finally {sql.close();}
    }
  }
});

// 15 - review round 1, blocker 3
test("a display name that collides is reported as itself, not as the company's own domain",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const companyId=await reopenedApplication(sql,onboarding,submission,review);
    // Somebody else already holds the public identifier this correction wants.
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,created_at)
      VALUES ('incumbent','acme-works-group','Incumbent','Incumbent','X-1','incumbent.test','CZ','Technology',1)`).run();
    sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,created_at,updated_at)
      VALUES ('incumbent','business','acme-works-group','Incumbent','CZ','Technology',1,1)`).run();

    await onboarding.save("applicant",{displayName:"Acme Works Group",attested:true},
      (await onboarding.read("applicant"))!.revision,3_300);
    await onboarding.save("applicant",{attested:true},
      (await onboarding.read("applicant"))!.revision,3_310);
    const ready=(await onboarding.read("applicant"))!;
    assert.equal(canSubmitDraft(ready),true);

    // The company necessarily owns its own domain, so a naive check would have
    // answered "that domain is already claimed" - by this application, from
    // itself - for every constraint failure a resubmission can hit.
    assert.deepEqual(await submission.submit("applicant",ready.revision,ACCEPTED_TERMS,3_400),
      {status:"rejected",reason:"display_name_unavailable"});

    // The whole transaction rolled back: nothing about the business moved and
    // the round is still open.
    const company=row(sql,"SELECT name,slug,domain FROM companies WHERE id=?",companyId);
    assert.deepEqual([company?.name,company?.slug],["Acme Works","acme-works"]);
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,
      "changes_requested");
    assert.equal(row(sql,"SELECT resolved_at AS resolvedAt FROM application_change_requests")?.resolvedAt,null);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM companies"),2);

    // A name nobody holds goes through, which is what makes the refusal above a
    // refusal about the name rather than about resubmission in general.
    await onboarding.save("applicant",{displayName:"Acme Works International",attested:true},
      ready.revision,3_500);
    await onboarding.save("applicant",{attested:true},
      (await onboarding.read("applicant"))!.revision,3_510);
    assert.equal((await submission.submit("applicant",
      (await onboarding.read("applicant"))!.revision,ACCEPTED_TERMS,3_600)).status,"resubmitted");
    assert.equal(row(sql,"SELECT slug FROM companies WHERE id=?",companyId)?.slug,
      "acme-works-international");
  } finally {sql.close();}
});

/**
 * Cycles the application out of round 1 and into a fresh round 2 WITHOUT
 * touching the draft revision, which is what makes the ABA reachable at all.
 *
 * Resubmission deliberately does not bump the draft revision - the draft is not
 * what changed - so a request built in round 1 still matches `revision=N` once
 * round 2 is open. Only the round itself is new.
 */
async function openSecondRound(sql:DatabaseSync,onboarding:BusinessOnboardingService,
  submission:BusinessSubmissionService,review:BusinessReviewService,companyId:string) {
  const before=(await onboarding.read("applicant"))!;
  assert.equal((await submission.submit("applicant",before.revision,ACCEPTED_TERMS,3_500)).status,"resubmitted");
  const submitted=(await onboarding.read("applicant"))!;
  await review.startReview("reviewer",companyId,submitted.applicationRevision!,"Second look",3_600);
  const picked=(await onboarding.read("applicant"))!;
  const second=await review.requestChanges("reviewer",companyId,picked.applicationRevision!,
    "The registration number still does not match what the register shows.",3_700);
  assert.equal(second.status,"changes_requested");
  const now=(await onboarding.read("applicant"))!;
  assert.equal(now.revision,before.revision,"the draft revision must not have moved");
  assert.equal(now.applicationState,"changes_requested");
  assert.notEqual(now.changeRequest!.id,before.changeRequest!.id,"a genuinely new round");
  return now;
}

// 16 - review round 2, ABA
test("a save from an old round cannot land in a newer one",async()=>{
  const {sql,db,onboarding,submission,review}=await setup();
  try {
    const companyId=await reopenedApplication(sql,onboarding,submission,review);
    const roundOne=(await onboarding.read("applicant"))!;

    // A correction written against round 1, stalled at its transaction boundary.
    // It carries attested:true, exactly as the real form posts the checkbox.
    const held=heldAtTransaction(db);
    const stale=new BusinessOnboardingService(held.db).save("applicant",
      {legalName:"Round one correction s.r.o.",attested:true},roundOne.revision,3_400);
    await held.reached;

    // Round 1 is answered and closed, and a reviewer opens round 2 - all without
    // the draft revision moving, so the stale request still matches on it.
    const roundTwo=await openSecondRound(sql,onboarding,submission,review,companyId);
    held.release();

    assert.deepEqual(await stale,{status:"rejected",reason:"revision_conflict"},
      "a request that never saw this round must not be written into it");

    // Nothing of round 1's intent reached round 2.
    const draft=(await onboarding.read("applicant"))!;
    assert.equal(draft.legalName,"Acme Works s.r.o.");
    assert.equal(draft.revision,roundOne.revision,"a refused save burns no revision");
    assert.equal(row(sql,"SELECT legal_name AS legalName FROM companies WHERE id=?",companyId)?.legalName,
      "Acme Works s.r.o.");
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,
      "changes_requested");
    // Round 2 is untouched: still open, still its own notes.
    const open=row(sql,`SELECT id,notes,resolved_at AS resolvedAt FROM application_change_requests
      WHERE resolved_at IS NULL`);
    assert.equal(open?.id,roundTwo.changeRequest!.id);
    assert.equal(open?.notes,"The registration number still does not match what the register shows.");
    // ...and round 1 is closed, by the resubmission that answered it.
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM application_change_requests WHERE resolved_at IS NOT NULL"),1);
  } finally {sql.close();}
});

// 17 - review round 2, ABA
test("a stale request cannot change the attestation of a round it never saw",async()=>{
  const {sql,db,onboarding,submission,review}=await setup();
  try {
    const companyId=await reopenedApplication(sql,onboarding,submission,review);
    const roundOne=(await onboarding.read("applicant"))!;
    assert.notEqual(roundOne.attestedAt,null);

    // Withdrawing the representative statement is a real write, and the only
    // form of this race that is constructible: an old request that ADDS an
    // attestation to an already attested draft assigns nothing, so it never
    // reaches a transaction at all, and one built against an UNattested round 1
    // would carry a different draft revision, which the existing guard catches.
    // Withdrawal is the direction that would otherwise land.
    const held=heldAtTransaction(db);
    const stale=new BusinessOnboardingService(held.db)
      .save("applicant",{attested:false},roundOne.revision,3_400);
    await held.reached;

    const roundTwo=await openSecondRound(sql,onboarding,submission,review,companyId);
    assert.notEqual(roundTwo.attestedAt,null,"round 2 starts from an attested draft");
    held.release();

    assert.deepEqual(await stale,{status:"rejected",reason:"revision_conflict"});
    const draft=(await onboarding.read("applicant"))!;
    assert.equal(draft.attestedAt,roundTwo.attestedAt,
      "an old request must not withdraw an attestation it never saw given");
    assert.equal(draft.attestationVersion,roundTwo.attestationVersion);
    assert.equal(draft.revision,roundOne.revision);
    // The application and its open round are as the reviewer left them.
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)?.state,
      "changes_requested");
    assert.equal(row(sql,"SELECT id FROM application_change_requests WHERE resolved_at IS NULL")?.id,
      roundTwo.changeRequest!.id);
  } finally {sql.close();}
});

const FINAL_CHECKS={legalEntity:true,domain:true,authority:true};

test("final approval uses the submitted evidence, changes verification atomically, and never credits money or ranking",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const companyId=await submittedApplication(sql,onboarding,submission);
    const evidence=(await review.queue("reviewer"))[0].evidence;
    assert.equal(evidence.legalName,COMPLETE.legalName);
    assert.equal(evidence.registrationNumber,COMPLETE.registrationNumber);
    assert.equal(evidence.website,COMPLETE.website);
    assert.equal(evidence.termsVersion,BUSINESS_PARTICIPATION_TERMS_VERSION);
    assert.notEqual(evidence.attestedAt,null);
    await review.startReview("reviewer",companyId,2,"Checking submitted evidence",3_100);
    const before=count(sql,"SELECT COUNT(*) AS n FROM audit_events");
    for(const checks of [undefined,{}, {...FINAL_CHECKS,domain:false},{...FINAL_CHECKS,authority:"true"}]) {
      assert.deepEqual(await review.finalize("reviewer",companyId,3,"accepted","Evidence checked",checks,3_200),
        {status:"rejected",reason:"checks_required"});
    }
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events"),before);
    assert.deepEqual(await review.finalize("reviewer",companyId,3,"accepted","Evidence checked",FINAL_CHECKS,3_200),
      {status:"decided",decision:"accepted",companyId,revision:4});
    assert.deepEqual(row(sql,"SELECT verification,ranking_eligible FROM companies WHERE id=?",companyId),
      Object.assign(Object.create(null),{verification:"verified",ranking_eligible:1}));
    const participant=row(sql,`SELECT p.verification_state,p.publication_state,p.ranking_eligible FROM participants p
      JOIN business_participants bp ON bp.participant_id=p.id WHERE bp.company_id=?`,companyId)!;
    assert.equal(participant.verification_state,"verified");
    assert.equal(participant.publication_state,"published");
    // Approval makes it ranking-eligible (2026-10-14); it still credits no money,
    // so the board lists it only once a confirmed payment exists.
    assert.equal(participant.ranking_eligible,1);
    for(const table of ["payment_orders","support_records","commercial_ledger_entries"])
      assert.equal(count(sql,`SELECT COUNT(*) AS n FROM ${table}`),0,table);
    const audit=row(sql,"SELECT details_json FROM audit_events WHERE action='application.transition' ORDER BY created_at DESC LIMIT 1")!;
    assert.deepEqual(JSON.parse(audit.details_json as string).checks,FINAL_CHECKS);
    assert.deepEqual(await review.finalize("reviewer",companyId,3,"accepted","Replay",FINAL_CHECKS,3_300),
      {status:"rejected",reason:"revision_conflict"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events"),before+1);
  } finally {sql.close();}
});

test("final rejection records one decision, keeps verification pending, and requires under-review state and notes",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const companyId=await submittedApplication(sql,onboarding,submission);
    assert.deepEqual(await review.finalize("reviewer",companyId,2,"rejected","Not ready",undefined,3_100),
      {status:"rejected",reason:"not_reviewable"});
    await review.startReview("reviewer",companyId,2,"Checking",3_100);
    for(const notes of ["","   ","x".repeat(2001),undefined])
      assert.deepEqual(await review.finalize("reviewer",companyId,3,"rejected",notes,undefined,3_200),
        {status:"rejected",reason:"notes_required"});
    assert.equal((await review.finalize("reviewer",companyId,3,"rejected","Authority not proven",undefined,3_200)).status,"decided");
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)!.state,"rejected");
    assert.equal(row(sql,"SELECT verification FROM companies WHERE id=?",companyId)!.verification,"pending");
    assert.deepEqual(await review.queue("reviewer"),[]);
    assert.deepEqual(await review.finalize("reviewer",companyId,4,"accepted","Try again",FINAL_CHECKS,3_300),
      {status:"rejected",reason:"not_reviewable"});
  } finally {sql.close();}
});

test("a competing final rejection defeats stale approval without a second audit or partial verification",async()=>{
  const {sql,db,onboarding,submission,review}=await setup();
  try {
    const companyId=await submittedApplication(sql,onboarding,submission);
    await review.startReview("reviewer",companyId,2,"Checking",3_100);
    const held=heldAtTransaction(db);
    const slow=new BusinessReviewService(held.db).finalize("reviewer",companyId,3,"accepted","Checked",FINAL_CHECKS,3_200);
    await held.reached;
    assert.equal((await review.finalize("reviewer",companyId,3,"rejected","Rejected",undefined,3_210)).status,"decided");
    const audits=count(sql,"SELECT COUNT(*) AS n FROM audit_events");
    held.release();
    assert.deepEqual(await slow,{status:"rejected",reason:"revision_conflict"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events"),audits);
    assert.equal(row(sql,"SELECT verification FROM companies WHERE id=?",companyId)!.verification,"pending");
  } finally {sql.close();}
});

test("final approval refuses reviewer disablement, role removal and own-company membership at its batch boundary",async()=>{
  for(const race of ["disable","role","membership"] as const) {
    const {sql,db,onboarding,submission,review}=await setup();
    try {
      const companyId=await submittedApplication(sql,onboarding,submission);
      await review.startReview("reviewer",companyId,2,"Checking",3_100);
      const audits=count(sql,"SELECT COUNT(*) AS n FROM audit_events");
      const held=heldAtTransaction(db);
      const slow=new BusinessReviewService(held.db).finalize("reviewer",companyId,3,"accepted","Checked",FINAL_CHECKS,3_200);
      await held.reached;
      if(race==="disable")sql.prepare("UPDATE accounts SET disabled_at=3150,lifecycle_state='self_deactivated' WHERE id='reviewer'").run();
      if(race==="role")sql.prepare("DELETE FROM platform_roles WHERE account_id='reviewer'").run();
      if(race==="membership")sql.prepare("INSERT INTO memberships VALUES (?,'reviewer','viewer',3150)").run(companyId);
      held.release();
      assert.deepEqual(await slow,{status:"rejected",reason:race==="membership"?"own_company":"forbidden"},race);
      assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)!.state,"under_review");
      assert.equal(row(sql,"SELECT verification FROM companies WHERE id=?",companyId)!.verification,"pending");
      assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events"),audits);
      const participant=row(sql,`SELECT p.verification_state,p.publication_state FROM participants p
        JOIN business_participants bp ON bp.participant_id=p.id WHERE bp.company_id=?`,companyId)!;
      assert.equal(participant.verification_state,"pending");
      assert.equal(participant.publication_state,"private");
    } finally {sql.close();}
  }
});

test("an audit insertion failure rolls the final decision and all dependent verification changes back",async()=>{
  const {sql,onboarding,submission,review}=await setup();
  try {
    const companyId=await submittedApplication(sql,onboarding,submission);
    await review.startReview("reviewer",companyId,2,"Checking",3_100);
    sql.exec(`CREATE TRIGGER fail_final_audit BEFORE INSERT ON audit_events
      WHEN NEW.action='application.transition' BEGIN SELECT RAISE(ABORT,'test audit outage'); END`);
    await assert.rejects(review.finalize("reviewer",companyId,3,"accepted","Checked",FINAL_CHECKS,3_200),/test audit outage/);
    assert.equal(row(sql,"SELECT state FROM applications WHERE company_id=?",companyId)!.state,"under_review");
    assert.equal(row(sql,"SELECT verification FROM companies WHERE id=?",companyId)!.verification,"pending");
    const participant=row(sql,`SELECT p.verification_state FROM participants p
      JOIN business_participants bp ON bp.participant_id=p.id WHERE bp.company_id=?`,companyId)!;
    assert.equal(participant.verification_state,"pending");
  } finally {sql.close();}
});

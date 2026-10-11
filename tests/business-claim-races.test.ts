import {installDatabaseClock} from './helpers/database-clock.ts';
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import {
  BusinessOnboardingService, type BusinessDraftView, type WorkEmailVerificationRequestIntent,
} from "../lib/business/onboarding.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The claim-generation regressions from the PR #13 review.
 *
 * A work-email token is only meaningful for the claim it was requested for. An
 * account has one draft, so binding a token to the account alone would let a
 * token minted while the draft claimed company A resolve a draft that now claims
 * company B. Every step - queueing, minting, consuming - is therefore bound to
 * the claim generation, and these tests drive the exact interleavings that would
 * otherwise defeat it.
 */
function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  // Default synthetic fixture epoch; explicit race clocks override this, and native expiry tests install no override.
  installDatabaseClock(sql,()=>1_000);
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

const ITERATIONS=MINIMUM_ITERATIONS;
const EMAIL="founder@personal.test";
const PASSWORD="correct horse battery staple";
const DOMAIN_A="company-a.test";
const DOMAIN_B="company-b.test";
const WORK_A=`petr@${DOMAIN_A}`;
const WORK_B=`petr@${DOMAIN_B}`;
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

const COMPANY_A={legalName:"Company A s.r.o.",registrationNumber:"CZ-12345678",displayName:"Company A",domain:DOMAIN_A,
  workEmail:WORK_A,country:"CZ",sector:"Manufacturing"};

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  return {sql,db,accounts,onboarding:new BusinessOnboardingService(db)};
}

const draftRow=(sql:DatabaseSync)=>sql.prepare(
  `SELECT domain,work_email AS workEmail,work_email_state AS workEmailState,
   work_email_verified_at AS workEmailVerifiedAt,claim_generation_id AS claimGenerationId,
   claim_token_id AS claimTokenId,manual_review_reason AS manualReviewReason,
   attested_at AS attestedAt,revision
   FROM business_application_drafts WHERE account_id='account-1'`).get() as
  {domain:string|null;workEmail:string|null;workEmailState:string;workEmailVerifiedAt:number|null;
    claimGenerationId:string;claimTokenId:string|null;manualReviewReason:string|null;
    attestedAt:number|null;revision:number};

const accountStanding=(sql:DatabaseSync)=>(sql.prepare(
  "SELECT work_email_verified_at AS v FROM accounts WHERE id='account-1'").get() as {v:number|null}).v;

const count=(sql:DatabaseSync,query:string)=>(sql.prepare(query).get() as {n:number}).n;

const scheduling=()=>{
  const scheduled:WorkEmailVerificationRequestIntent[]=[];
  return {scheduled,scheduler:{schedule:async(intent:WorkEmailVerificationRequestIntent)=>{scheduled.push(intent);}}};
};

async function openSealedToken(sql:DatabaseSync,requestId:string) {
  const envelope=sql.prepare(`SELECT envelope_version AS version,envelope_key_id AS keyId,
    envelope_nonce AS nonce,envelope_ciphertext AS ciphertext,recipient_email AS recipientEmail
    FROM auth_mail_outbox WHERE request_id=?`).get(requestId) as
    {version:string;keyId:string;nonce:string;ciphertext:string;recipientEmail:string}|undefined;
  if(!envelope)return null;
  const opened=await PROTECTOR.open(envelope,requestId);
  if(opened===null)return null;
  const claim=BusinessOnboardingService.readSealedClaim(opened);
  return claim?{...claim,recipientEmail:envelope.recipientEmail}:null;
}

const save=async(onboarding:BusinessOnboardingService,sql:DatabaseSync,
  patch:Record<string,unknown>,now:number)=>{
  const current=draftRow(sql);
  const result=await onboarding.save("account-1",patch,current?current.revision:null,now);
  assert.equal(result.status,"saved",`save should succeed: ${JSON.stringify(result)}`);
  return (result as {status:"saved";draft:BusinessDraftView}).draft;
};

// BLOCKER 1 (a)
test("a worker that read company A cannot mint or verify against company B",async()=>{
  const {sql,db,onboarding}=await setup();
  try {
    await onboarding.save("account-1",COMPANY_A,null,2_000);
    const {scheduled,scheduler}=scheduling();
    assert.equal((await onboarding.requestWorkEmailVerification("account-1",2_100,scheduler)).status,
      "verification_sent");
    const intent=scheduled[0];
    assert.equal(intent.workEmail,WORK_A);
    const generationA=draftRow(sql).claimGenerationId;
    assert.equal(intent.claimGenerationId,generationA);

    // The worker has read company A and is about to open its transaction.
    const held=heldAtTransaction(db);
    const worker=new BusinessOnboardingService(held.db);
    const running=worker.prepareWorkEmailVerificationFulfilment(intent,2_100,PROTECTOR);
    await held.reached;

    // The applicant switches the draft to company B first.
    await save(onboarding,sql,{domain:DOMAIN_B,workEmail:WORK_B},2_200);
    const generationB=draftRow(sql).claimGenerationId;
    assert.notEqual(generationB,generationA);

    held.release();
    assert.deepEqual(await running,{status:"discarded"},
      "a message queued for company A must not be fulfilled against company B");

    // Nothing was minted and nothing was queued to company A's mailbox.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens"),0);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_mail_outbox"),0);
    const row=draftRow(sql);
    assert.equal(row.workEmail,WORK_B);
    assert.equal(row.workEmailState,"unverified","company B must not be left pending");
    assert.equal(row.claimTokenId,null);
  } finally {sql.close();}
});

// BLOCKER 1 (a), the other half: a token that DID get minted for A
test("a token minted for company A cannot verify company B",async()=>{
  const {sql,onboarding}=await setup();
  try {
    await onboarding.save("account-1",COMPANY_A,null,2_000);
    const {scheduled,scheduler}=scheduling();
    await onboarding.requestWorkEmailVerification("account-1",2_100,scheduler);
    assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],2_100,PROTECTOR),
      {status:"prepared"});
    const claim=await openSealedToken(sql,scheduled[0].requestId);
    assert.ok(claim);
    assert.equal(claim.recipientEmail,WORK_A);
    assert.equal(draftRow(sql).workEmailState,"pending");

    // The applicant moves to company B while A's mail is in flight.
    await save(onboarding,sql,{domain:DOMAIN_B,workEmail:WORK_B},2_200);

    // Whoever controls company A's mailbox opens the link.
    assert.deepEqual(await onboarding.verifyWorkEmail(claim.token,2_300),{status:"rejected"},
      "A's token must not resolve the claim on B");
    const row=draftRow(sql);
    assert.equal(row.workEmail,WORK_B);
    assert.equal(row.workEmailState,"unverified");
    assert.equal(row.workEmailVerifiedAt,null);
    assert.equal(accountStanding(sql),null,"no Business standing may come from the wrong company");
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM audit_events WHERE action='business.work_email_verified'"),0);
  } finally {sql.close();}
});

// BLOCKER 1 (b)
test("an intent queued for company A is discarded once the draft claims company B",async()=>{
  const {sql,onboarding}=await setup();
  try {
    await onboarding.save("account-1",COMPANY_A,null,2_000);
    const {scheduled,scheduler}=scheduling();
    await onboarding.requestWorkEmailVerification("account-1",2_100,scheduler);

    // The worker has not started yet when the claim changes.
    await save(onboarding,sql,{domain:DOMAIN_B,workEmail:WORK_B},2_200);

    assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],2_250,PROTECTOR),
      {status:"discarded"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens"),0);
    assert.equal(draftRow(sql).workEmailState,"unverified");
  } finally {sql.close();}
});

// BLOCKER 1 (c)
test("a stale worker cannot reopen a claim that has gone to manual review",async()=>{
  const {sql,onboarding}=await setup();
  try {
    await onboarding.save("account-1",COMPANY_A,null,2_000);
    const {scheduled,scheduler}=scheduling();
    await onboarding.requestWorkEmailVerification("account-1",2_100,scheduler);

    const reason="Our domain does not accept external mail and nobody reads the shared mailbox.";
    assert.equal((await onboarding.requestManualReview("account-1",reason,2_200)).status,
      "manual_review_requested");
    assert.equal(draftRow(sql).workEmailState,"manual_review");

    assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],2_250,PROTECTOR),
      {status:"discarded"},"a reviewer is looking at this claim; it must not go back to pending");
    const row=draftRow(sql);
    assert.equal(row.workEmailState,"manual_review");
    assert.equal(row.claimTokenId,null);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_tokens"),0);
  } finally {sql.close();}
});

// BLOCKER 2
test("changing a verified claim withdraws the account-level Business standing",async()=>{
  const {sql,onboarding}=await setup();
  try {
    await onboarding.save("account-1",COMPANY_A,null,2_000);
    const {scheduled,scheduler}=scheduling();
    await onboarding.requestWorkEmailVerification("account-1",2_100,scheduler);
    await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],2_100,PROTECTOR);
    const claim=await openSealedToken(sql,scheduled[0].requestId);
    assert.ok(claim);
    assert.equal((await onboarding.verifyWorkEmail(claim.token,2_200)).status,"verified");
    assert.equal(accountStanding(sql),2_200,"verifying company A confers standing");

    // Now claim a different company.
    await save(onboarding,sql,{domain:DOMAIN_B,workEmail:WORK_B},2_300);
    const row=draftRow(sql);
    assert.equal(row.workEmailState,"unverified");
    assert.equal(row.workEmailVerifiedAt,null);
    // The account-level flag requireVerifiedIdentity reads must go with it, or a
    // proof of A would keep standing in for a claim on B.
    assert.equal(accountStanding(sql),null,
      "stale proof of another company must not remain as Business standing");

    // Only verifying B restores it.
    const second=scheduling();
    await onboarding.requestWorkEmailVerification("account-1",2_400,second.scheduler);
    await onboarding.prepareWorkEmailVerificationFulfilment(second.scheduled[0],2_400,PROTECTOR);
    const claimB=await openSealedToken(sql,second.scheduled[0].requestId);
    assert.ok(claimB);
    assert.equal(claimB.recipientEmail,WORK_B);
    assert.equal((await onboarding.verifyWorkEmail(claimB.token,2_500)).status,"verified");
    assert.equal(accountStanding(sql),2_500);
    assert.equal(draftRow(sql).workEmailState,"verified");
  } finally {sql.close();}
});

// RE-REVIEW BLOCKER 1 — a rejected save must be side-effect free
//
// The dependents of a claim-changing save used to be gated on the draft having
// reached revision N+1. That is not proof that THIS request got it there: a
// concurrent save can take the draft to the same revision while keeping the
// claim and its standing perfectly valid, and the losing request would still
// have cleared Business standing and consumed live claim tokens on its way to
// reporting revision_conflict.
test("a losing claim-changing save cannot clear the Business standing it did not win",async()=>{
  const {sql,db,onboarding}=await setup();
  try {
    await onboarding.save("account-1",COMPANY_A,null,2_000);
    const {scheduled,scheduler}=scheduling();
    await onboarding.requestWorkEmailVerification("account-1",2_100,scheduler);
    await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],2_100,PROTECTOR);
    const claim=await openSealedToken(sql,scheduled[0].requestId);
    assert.ok(claim);
    assert.equal((await onboarding.verifyWorkEmail(claim.token,2_200)).status,"verified");
    assert.equal(accountStanding(sql),2_200);
    const settled=draftRow(sql);

    // R1 reads the verified claim and prepares a claim change, then stalls on
    // the way to its transaction.
    const held=heldAtTransaction(db);
    const loser=new BusinessOnboardingService(held.db);
    const losing=loser.save("account-1",{domain:DOMAIN_B,workEmail:WORK_B},settled.revision,2_300);
    await held.reached;

    // R2 commits an ordinary edit first, taking the draft to the same revision
    // R1 was going to produce, while the claim and its proof stay valid.
    await save(onboarding,sql,{sector:"Logistics"},2_350);
    const afterWinner=draftRow(sql);
    assert.equal(afterWinner.revision,settled.revision+1);
    assert.equal(afterWinner.workEmailState,"verified");

    held.release();
    assert.deepEqual(await losing,{status:"rejected",reason:"revision_conflict"});

    // Nothing of R1's survives: the winner's edit stands, the claim is still
    // proved, and the account-level standing was not cleared on the way out.
    const after=draftRow(sql);
    assert.equal((await onboarding.read("account-1"))?.sector,"Logistics");
    assert.equal(after.domain,DOMAIN_A,"the losing claim change must not have landed");
    assert.equal(after.workEmailState,"verified");
    assert.equal(after.workEmailVerifiedAt,2_200);
    assert.equal(after.claimGenerationId,afterWinner.claimGenerationId,
      "a loser must not roll the claim generation");
    assert.equal(after.claimTokenId,afterWinner.claimTokenId);
    assert.equal(accountStanding(sql),2_200,
      "a rejected save must not clear standing it did not win the right to clear");
  } finally {sql.close();}
});

// RE-REVIEW BLOCKER 1, the token half
test("a losing claim-changing save cannot consume the live claim token",async()=>{
  const {sql,db,onboarding}=await setup();
  try {
    await onboarding.save("account-1",COMPANY_A,null,2_000);
    const {scheduled,scheduler}=scheduling();
    await onboarding.requestWorkEmailVerification("account-1",2_100,scheduler);
    await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],2_100,PROTECTOR);
    const claim=await openSealedToken(sql,scheduled[0].requestId);
    assert.ok(claim);
    const pending=draftRow(sql);
    assert.equal(pending.workEmailState,"pending");

    const held=heldAtTransaction(db);
    const loser=new BusinessOnboardingService(held.db);
    const losing=loser.save("account-1",{domain:DOMAIN_B,workEmail:WORK_B},pending.revision,2_200);
    await held.reached;

    await save(onboarding,sql,{sector:"Logistics"},2_250);

    held.release();
    assert.deepEqual(await losing,{status:"rejected",reason:"revision_conflict"});

    // The live token for the still-current claim is untouched, and still works.
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='work_email_verification' AND consumed_at IS NULL"),1);
    assert.equal(draftRow(sql).workEmailState,"pending");
    assert.equal((await onboarding.verifyWorkEmail(claim.token,2_300)).status,"verified",
      "the losing save must not have burned a token belonging to the claim that survived");
    assert.equal(accountStanding(sql),2_300);
  } finally {sql.close();}
});

// RE-REVIEW BLOCKER 2 — a stale manual-review request must not attach to a newer claim
test("a stale manual-review request cannot land on a claim it never read",async()=>{
  const {sql,db,onboarding}=await setup();
  try {
    await onboarding.save("account-1",COMPANY_A,null,2_000);
    const generationA=draftRow(sql).claimGenerationId;

    // R1 reads claim A, with a reason written about company A, and stalls.
    const held=heldAtTransaction(db);
    const stale=new BusinessOnboardingService(held.db);
    const reasonForA=`Company A cannot receive external mail on ${DOMAIN_A} at all.`;
    const staleReview=stale.requestManualReview("account-1",reasonForA,2_100);
    await held.reached;

    // R2 moves the draft to company B and gets B's automatic claim in flight.
    await save(onboarding,sql,{domain:DOMAIN_B,workEmail:WORK_B},2_200);
    const {scheduled,scheduler}=scheduling();
    await onboarding.requestWorkEmailVerification("account-1",2_250,scheduler);
    assert.deepEqual(await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],2_250,PROTECTOR),
      {status:"prepared"});
    const claimB=await openSealedToken(sql,scheduled[0].requestId);
    assert.ok(claimB);
    assert.equal(claimB.recipientEmail,WORK_B);
    const beforeStale=draftRow(sql);
    assert.equal(beforeStale.workEmailState,"pending");
    assert.notEqual(beforeStale.claimGenerationId,generationA);

    held.release();
    const result=await staleReview;
    assert.equal(result.status,"rejected","a request that read company A must not resolve company B");

    // Company B is exactly as R2 left it.
    const after=draftRow(sql);
    assert.equal(after.domain,DOMAIN_B);
    assert.equal(after.workEmail,WORK_B);
    assert.equal(after.workEmailState,"pending","B must not have been dragged into manual review");
    assert.equal(after.manualReviewReason,null);
    assert.equal(after.claimGenerationId,beforeStale.claimGenerationId,
      "a stale request must not roll the generation of a claim it never saw");
    assert.equal(after.claimTokenId,beforeStale.claimTokenId);
    // B's token is still live, and still proves B.
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM auth_tokens WHERE purpose='work_email_verification' AND consumed_at IS NULL"),1);
    // No audit describing company A was written against the row holding B.
    assert.equal(count(sql,
      "SELECT COUNT(*) AS n FROM audit_events WHERE action='business.work_email_manual_review_requested'"),0);
    assert.equal((await onboarding.verifyWorkEmail(claimB.token,2_300)).status,"verified");
  } finally {sql.close();}
});

// BLOCKER 3 (a)
test("a half-finished form saves, survives a reload and completes later",async()=>{
  const {sql,onboarding}=await setup();
  try {
    // What the real form sends on the first save: every field, most of them empty.
    const first=await onboarding.save("account-1",{legalName:"Company A s.r.o.",registrationNumber:"",
      displayName:"",domain:"",workEmail:"",country:"",sector:"",website:"",summary:"",attested:false},null,2_000);
    assert.equal(first.status,"saved","a form with empty required fields must still save");
    if(first.status!=="saved")throw new Error("unreachable");
    assert.equal(first.draft.legalName,"Company A s.r.o.");
    assert.deepEqual(first.draft.missingFields,
      ["registrationNumber","displayName","domain","workEmail","country","sector"]);
    assert.equal(first.draft.readyToSubmit,false);

    // Close the browser, come back, fill in some more.
    const resumed=await onboarding.read("account-1");
    assert.equal(resumed?.legalName,"Company A s.r.o.");
    const second=await save(onboarding,sql,{registrationNumber:"CZ-12345678",displayName:"Company A",
      domain:DOMAIN_A,workEmail:WORK_A,country:"cz",sector:"",website:"",summary:"",attested:false},2_100);
    assert.deepEqual(second.missingFields,["sector"]);

    // And finish it.
    const third=await save(onboarding,sql,{sector:"Manufacturing",attested:true},2_200);
    assert.deepEqual(third.missingFields,[]);
    assert.equal(third.attestedAt,2_200);
  } finally {sql.close();}
});

// BLOCKER 3 (b)
test("changing what the attestation covered withdraws it and it must be given again",async()=>{
  const {sql,onboarding}=await setup();
  try {
    await onboarding.save("account-1",{...COMPANY_A,attested:true},null,2_000);
    assert.equal(draftRow(sql).attestedAt,2_000);

    // Each of the details the statement covers withdraws it when it moves.
    for(const [field,value] of [["legalName","Company A a.s."],["registrationNumber","CZ-87654321"],
      ["displayName","Company A Group"],["country","SK"],["sector","Logistics"]] as const) {
      await save(onboarding,sql,{[field]:value},2_100);
      assert.equal(draftRow(sql).attestedAt,null,`changing ${field} must withdraw the attestation`);
      await save(onboarding,sql,{attested:true},2_150);
      assert.notEqual(draftRow(sql).attestedAt,null);
    }

    // Changing the claimed company withdraws it as well.
    await save(onboarding,sql,{domain:DOMAIN_B,workEmail:WORK_B},2_200);
    assert.equal(draftRow(sql).attestedAt,null);

    // Re-saving a detail to the SAME value is not a change and leaves it alone.
    await save(onboarding,sql,{attested:true},2_250);
    const attestedAt=draftRow(sql).attestedAt;
    assert.notEqual(attestedAt,null);
    await save(onboarding,sql,{legalName:"Company A a.s."},2_300);
    assert.equal(draftRow(sql).attestedAt,attestedAt);
  } finally {sql.close();}
});

// RE-REVIEW BLOCKER — the payload the browser actually sends
//
// The form posts every field plus the checkbox as it currently stands. A person
// who is already attested and edits a covered detail therefore posts the changed
// value together with attested:true, because the box was ticked before they
// started typing. Honouring that flag would record a brand-new attestation for
// details nobody ever saw attested, in the very request that changed them.
test("a real form save that changes a covered detail cannot re-attest itself",async()=>{
  const {sql,onboarding}=await setup();
  try {
    // Exactly what the form sends: every field, then the box.
    const formPayload=(overrides:Record<string,unknown>={})=>({
      legalName:"Company A s.r.o.",registrationNumber:"CZ-12345678",displayName:"Company A",
      domain:DOMAIN_A,workEmail:WORK_A,
      country:"CZ",sector:"Manufacturing",website:"",summary:"",attested:true,...overrides});

    await onboarding.save("account-1",formPayload(),null,2_000);
    const attestedAt=draftRow(sql).attestedAt;
    assert.equal(attestedAt,2_000,"the first save attests to what was on screen");

    // The person edits the legal name. The checkbox is still ticked, so the
    // browser posts attested:true alongside the changed value.
    const changed=await onboarding.save("account-1",
      formPayload({legalName:"Company A a.s."}),draftRow(sql).revision,2_100);
    assert.equal(changed.status,"saved");
    const afterChange=draftRow(sql);
    assert.equal((await onboarding.read("account-1"))?.legalName,"Company A a.s.",
      "the edit itself must still persist");
    assert.equal(afterChange.attestedAt,null,
      "a stale ticked box is not consent to details it was never given for");

    // Only a later request, with the changed details already persisted and
    // unchanged, records a fresh attestation.
    const reattested=await onboarding.save("account-1",
      formPayload({legalName:"Company A a.s."}),afterChange.revision,2_200);
    assert.equal(reattested.status,"saved");
    assert.equal(draftRow(sql).attestedAt,2_200,"a fresh act of consent is recorded");

    // ...and saving again with nothing changed does not re-date it.
    await onboarding.save("account-1",
      formPayload({legalName:"Company A a.s."}),draftRow(sql).revision,2_300);
    assert.equal(draftRow(sql).attestedAt,2_200);

    // The same rule holds for every covered field, not just the legal name.
    for(const [field,value] of [["displayName","Company A Group"],["registrationNumber","CZ-87654321"],
      ["country","SK"],["sector","Logistics"],["domain",DOMAIN_B]] as const) {
      const patch=field==="domain"?{domain:DOMAIN_B,workEmail:WORK_B}:{[field]:value};
      await onboarding.save("account-1",
        formPayload({legalName:"Company A a.s.",...patch}),draftRow(sql).revision,2_400);
      assert.equal(draftRow(sql).attestedAt,null,
        `changing ${field} with the box still ticked must withdraw the attestation`);
      await onboarding.save("account-1",
        formPayload({legalName:"Company A a.s.",...patch}),draftRow(sql).revision,2_450);
      assert.notEqual(draftRow(sql).attestedAt,null);
    }
  } finally {sql.close();}
});

// BLOCKER 3 (b), the other direction
test("an attestation cannot be given before the details it covers exist",async()=>{
  const {sql,onboarding}=await setup();
  try {
    assert.deepEqual(await onboarding.save("account-1",{legalName:"Company A s.r.o.",attested:true},null,2_000),
      {status:"rejected",reason:"invalid_field",field:"attested"});
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM business_application_drafts"),0);

    await onboarding.save("account-1",COMPANY_A,null,2_100);
    await save(onboarding,sql,{attested:true},2_150);
    assert.notEqual(draftRow(sql).attestedAt,null);
    // Withdrawing is always allowed.
    await save(onboarding,sql,{attested:false},2_200);
    assert.equal(draftRow(sql).attestedAt,null);
  } finally {sql.close();}
});

// BLOCKER 3 (c)
test("a patch that changes nothing is a deliberate no-op, not malformed SQL",async()=>{
  const {sql,onboarding}=await setup();
  try {
    await onboarding.save("account-1",COMPANY_A,null,2_000);
    const before=draftRow(sql);

    // The case that previously built "SET ,revision=..." and would have thrown.
    const unchanged=await onboarding.save("account-1",{attested:false},before.revision,2_100);
    assert.equal(unchanged.status,"saved");
    const after=draftRow(sql);
    assert.equal(after.revision,before.revision,"a no-op must not burn a revision");
    assert.equal(after.attestedAt,null);

    // Clearing an optional field really clears it, and is not a no-op.
    await save(onboarding,sql,{website:"https://company-a.test"},2_200);
    assert.equal((await onboarding.read("account-1"))?.website,"https://company-a.test");
    await save(onboarding,sql,{website:""},2_300);
    assert.equal((await onboarding.read("account-1"))?.website,null);
  } finally {sql.close();}
});

// BLOCKER 3 (c), clearing the domain
test("clearing the domain clears the address that lived on it",async()=>{
  const {sql,onboarding}=await setup();
  try {
    await onboarding.save("account-1",COMPANY_A,null,2_000);
    await save(onboarding,sql,{domain:""},2_100);
    const row=draftRow(sql);
    assert.equal(row.domain,null);
    assert.equal(row.workEmail,null,"a work email cannot outlive the domain it claimed");
    assert.equal(row.workEmailState,"unverified");
    // ...but offering an address with no domain at all is still reported, not
    // silently discarded.
    assert.deepEqual(await onboarding.save("account-1",{workEmail:WORK_A},draftRow(sql).revision,2_200),
      {status:"rejected",reason:"invalid_field",field:"workEmail"});
  } finally {sql.close();}
});

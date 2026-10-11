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
import { BusinessReviewService } from "../lib/business/review.ts";
import { CompanyWorkflow } from "../lib/preseason/company-workflow.ts";
import { PreseasonRepository, type Database, type Statement } from "../lib/preseason/repository.ts";
import { BUSINESS_PARTICIPATION_TERMS_VERSION } from "../lib/business/participation-terms.ts";

import { launchPricing } from "../lib/preseason/rules.ts";

/**
 * The canonical Business website: collected and validated on the draft since
 * before this slice, but `companies` had no column for it, so the value was
 * lost the moment an application became a real business and could never reach
 * an approved public profile. This closes exactly that gap.
 *
 * What these tests hold: the already-validated draft value is copied onto the
 * company atomically with the rest of materialisation (never invented, never
 * validated a second time at a different layer); a resubmission after a
 * change request can correct it, the same way it already corrects `summary`;
 * a draft that never set one materialises a company with `website = NULL`
 * rather than a fabricated value; an invalid address is refused before it is
 * ever saved, let alone submitted; and one company's website can never appear
 * on another company's row, including through the canonical public board read.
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

const ITERATIONS=MINIMUM_ITERATIONS;
const PASSWORD="correct horse battery staple";
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

const row=(sql:DatabaseSync,query:string,...values:SQLInputValue[])=>
  sql.prepare(query).get(...values) as Record<string,unknown>|undefined;

function complete(domain:string,website:string|undefined) {
  return {legalName:"Acme Works s.r.o.",registrationNumber:"CZ-12345678",
    displayName:domain.split(".")[0],domain,workEmail:`petr@${domain}`,country:"CZ",
    sector:"Manufacturing",...(website!==undefined?{website}:{}),summary:"We make things."};
}

async function proveWorkEmail(onboarding:BusinessOnboardingService,sql:DatabaseSync,
  accountId:string,now:number) {
  const scheduled:WorkEmailVerificationRequestIntent[]=[];
  await onboarding.requestWorkEmailVerification(accountId,now,
    {schedule:async intent=>{scheduled.push(intent);}});
  await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],now,PROTECTOR);
  const envelope=sql.prepare(`SELECT envelope_version AS version,envelope_key_id AS keyId,
    envelope_nonce AS nonce,envelope_ciphertext AS ciphertext,request_id AS requestId
    FROM auth_mail_outbox WHERE purpose='work_email_verification' AND account_id=?
    ORDER BY created_at DESC LIMIT 1`).get(accountId) as
    {version:string;keyId:string;nonce:string;ciphertext:string;requestId:string};
  const opened=await PROTECTOR.open(envelope,envelope.requestId);
  assert.ok(opened);
  const claim=BusinessOnboardingService.readSealedClaim(opened);
  assert.ok(claim);
  assert.equal((await onboarding.verifyWorkEmail(claim.token,now+10)).status,"verified");
}

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  return {sql,db,accounts:new AccountService(db,ITERATIONS),
    onboarding:new BusinessOnboardingService(db),
    submission:new BusinessSubmissionService(db),
    review:new BusinessReviewService(db)};
}

// 1
test("the submitted website is persisted onto the company at first materialisation",async()=>{
  const {sql,accounts,onboarding,submission}=await setup();
  try {
    await accounts.signUp({email:"founder@personal.test",password:PASSWORD},1_000,"account-1");
    const saved=await onboarding.save("account-1",
      {...complete("acme-works.test","https://acme-works.test"),attested:true},null,2_000);
    assert.equal(saved.status,"saved");
    await proveWorkEmail(onboarding,sql,"account-1",2_100);
    const draft=await onboarding.read("account-1");
    assert.ok(draft);
    assert.equal(draft.readyToSubmit,true);

    const result=await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    assert.equal(result.status,"submitted");
    if(result.status!=="submitted")throw new Error("unreachable");

    assert.equal(row(sql,"SELECT website FROM companies WHERE id=?",result.companyId)?.website,
      "https://acme-works.test");
  } finally {sql.close();}
});

// 2
test("a draft that never set a website materialises the company with website NULL",async()=>{
  const {sql,accounts,onboarding,submission}=await setup();
  try {
    await accounts.signUp({email:"founder@personal.test",password:PASSWORD},1_000,"account-1");
    const saved=await onboarding.save("account-1",
      {...complete("acme-works.test",undefined),attested:true},null,2_000);
    assert.equal(saved.status,"saved");
    await proveWorkEmail(onboarding,sql,"account-1",2_100);
    const draft=await onboarding.read("account-1");
    assert.ok(draft);
    assert.equal(draft.website,null);
    assert.equal(draft.readyToSubmit,true,"website is optional, not a submission blocker");

    const result=await submission.submit("account-1",draft.revision,ACCEPTED_TERMS,3_000);
    assert.equal(result.status,"submitted");
    if(result.status!=="submitted")throw new Error("unreachable");

    // No value is invented for a company whose applicant never gave one.
    assert.equal(row(sql,"SELECT website FROM companies WHERE id=?",result.companyId)?.website,null);
  } finally {sql.close();}
});

// 3
test("a website with no valid http(s) protocol is refused before it is ever saved",async()=>{
  const {sql,accounts,onboarding}=await setup();
  try {
    await accounts.signUp({email:"founder@personal.test",password:PASSWORD},1_000,"account-1");
    // A bare `acme-works.test` is no longer refused: it is completed to
    // `https://acme-works.test` first (see `input-normalization.ts`), and the
    // strict rule is applied to the result. What stays refused is anything that
    // is not an http(s) address even after that tidying.
    for(const bad of ["ftp://acme-works.test","javascript:alert(1)","not a url","acme","user@acme-works.test","https://u:p@acme-works.test"]) {
      const result=await onboarding.save("account-1",{website:bad},null,2_000);
      assert.deepEqual(result,{status:"rejected",reason:"invalid_field",field:"website"});
    }
    // Nothing was ever created by any of the refused saves.
    assert.equal(row(sql,"SELECT id FROM business_application_drafts WHERE account_id='account-1'"),
      undefined);
  } finally {sql.close();}
});

// 4
test("resubmission corrects the company's website exactly as it corrects summary",async()=>{
  const {sql,accounts,onboarding,submission,review}=await setup();
  try {
    await accounts.signUp({email:"founder@personal.test",password:PASSWORD},1_000,"applicant");
    await accounts.signUp({email:"reviewer@operator.test",password:PASSWORD},1_000,"reviewer");
    sql.prepare("UPDATE accounts SET work_email_verified_at=1 WHERE id='reviewer'").run();
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();

    await onboarding.save("applicant",
      {...complete("acme-works.test","https://acme-works.test"),attested:true},null,2_000);
    await proveWorkEmail(onboarding,sql,"applicant",2_100);
    const draft=await onboarding.read("applicant");
    assert.ok(draft);
    const submitted=await submission.submit("applicant",draft.revision,ACCEPTED_TERMS,3_000);
    assert.equal(submitted.status,"submitted");
    if(submitted.status!=="submitted")throw new Error("unreachable");
    const companyId=submitted.companyId;

    const picked=await review.startReview("reviewer",companyId,2,"Picking this up",3_100);
    assert.equal(picked.status,"reviewing");
    const sentBack=await review.requestChanges("reviewer",companyId,3,
      "Please double-check your public website address.",3_200);
    assert.equal(sentBack.status,"changes_requested");

    // The applicant corrects only the website - not a claim-identity field, so
    // this does not withdraw the representative attestation.
    const before=(await onboarding.read("applicant"))!;
    assert.equal(before.attestedAt,draft.attestedAt,
      "changing the website must not itself withdraw an existing attestation");
    const edited=await onboarding.save("applicant",{website:"https://new.acme-works.test"},
      before.revision,3_300);
    assert.equal(edited.status,"saved");

    const ready=(await onboarding.read("applicant"))!;
    assert.equal(ready.readyToSubmit,true);
    const result=await submission.submit("applicant",ready.revision,ACCEPTED_TERMS,3_400);
    assert.equal(result.status,"resubmitted");

    assert.equal(row(sql,"SELECT website FROM companies WHERE id=?",companyId)?.website,
      "https://new.acme-works.test");
  } finally {sql.close();}
});

// 5
test("legacy companies with no recorded website are exposed as null, not fabricated",async()=>{
  const sql=migratedDatabase();
  try {
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,
      summary,verification,ranking_eligible,created_at)
      VALUES ('legacy','legacy','Legacy Co','Legacy Co s.r.o.','CZ-9','legacy.test','CZ','Technology',
      '','verified',1,1)`).run();
    const company=row(sql,"SELECT website FROM companies WHERE id='legacy'");
    assert.equal(company?.website,null);
  } finally {sql.close();}
});

// 6
test("one company's website can never leak onto another's row, including on the public board",async()=>{
  const {sql,db,accounts,onboarding,submission}=await setup();
  try {
    await accounts.signUp({email:"founder-a@personal.test",password:PASSWORD},1_000,"account-a");
    await accounts.signUp({email:"founder-b@personal.test",password:PASSWORD},1_000,"account-b");
    await accounts.signUp({email:"reviewer@operator.test",password:PASSWORD},1_000,"reviewer");
    sql.prepare("UPDATE accounts SET work_email_verified_at=1 WHERE id='reviewer'").run();
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','operator',1)").run();

    async function onboardAndSubmit(accountId:string,domain:string,website:string) {
      await onboarding.save(accountId,{...complete(domain,website),attested:true},null,2_000);
      await proveWorkEmail(onboarding,sql,accountId,2_100);
      const draft=await onboarding.read(accountId);
      assert.ok(draft);
      const result=await submission.submit(accountId,draft.revision,ACCEPTED_TERMS,3_000);
      assert.equal(result.status,"submitted");
      if(result.status!=="submitted")throw new Error("unreachable");
      return result.companyId;
    }

    const companyA=await onboardAndSubmit("account-a","acme-works.test","https://acme-works.test");
    const companyB=await onboardAndSubmit("account-b","zenith-works.test","https://zenith-works.test");

    // Read directly: each company keeps only its own value.
    assert.equal(row(sql,"SELECT website FROM companies WHERE id=?",companyA)?.website,
      "https://acme-works.test");
    assert.equal(row(sql,"SELECT website FROM companies WHERE id=?",companyB)?.website,
      "https://zenith-works.test");

    // Approve and fund both, so each appears on the canonical public board read
    // (`PreseasonRepository.board`) - the one place `companies.website` is
    // exposed outside authenticated Business/reviewer surfaces, and only for
    // companies that are actually verified, ranking-eligible and paid.
    const workflow=new CompanyWorkflow(db);
    sql.prepare("INSERT INTO pricing_versions VALUES (?,?,?,?,?)")
      .run(launchPricing.id,"preseason",JSON.stringify(launchPricing),1,1);
    for(const companyId of [companyA,companyB]) {
      await workflow.transition("reviewer",companyId,2,"under_review",{notes:"Review started"},3_500);
      await workflow.transition("reviewer",companyId,3,"accepted",
        {notes:"All checks verified",checks:{legalEntity:true,domain:true,authority:true}},3_600);
      await workflow.setEligibility("reviewer",companyId,true,"Approved for test campaign",3_700);
      sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,
        amount_minor,support_minor,currency,pricing_version_id,pricing_tier_id,created_at,expires_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(`order-${companyId}`,companyId,companyId,"preseason","live","entry",2500,2500,"EUR",
          launchPricing.id,"founding-ten",1,1_000_000);
      // The board lists only companies holding a live founding entry.
      sql.prepare("INSERT INTO founding_entries(company_id,campaign_id,mode,ordinal,confirmed_at,order_id,founding_ten) VALUES (?,?,?,?,?,?,1)")
        .run(companyId,"preseason","live",companyId===companyA?1:2,1,`order-${companyId}`);
    }
    const repo=new PreseasonRepository(db);
    await repo.appendVerifiedPaymentState({id:"event-a",providerEventId:"provider-a",
      orderId:`order-${companyA}`,sequence:1,kind:"confirmed",confirmedMinor:2500,reversedMinor:0,
      occurredAt:10,recordedAt:10,payloadHash:"hash-a"});
    await repo.appendVerifiedPaymentState({id:"event-b",providerEventId:"provider-b",
      orderId:`order-${companyB}`,sequence:1,kind:"confirmed",confirmedMinor:2500,reversedMinor:0,
      occurredAt:20,recordedAt:20,payloadHash:"hash-b"});

    const board=await repo.board({campaignId:"preseason",mode:"live",currency:"EUR"});
    assert.equal(board.length,2);
    const byId=new Map(board.map(entry=>[entry.id,entry]));
    assert.equal(byId.get(companyA)?.website,"https://acme-works.test");
    assert.equal(byId.get(companyB)?.website,"https://zenith-works.test");
  } finally {sql.close();}
});

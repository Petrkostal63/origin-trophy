import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { PreseasonRepository, type Database, type Statement } from "../lib/preseason/repository.ts";
import { launchPricing, type PaymentEvent } from "../lib/preseason/rules.ts";
import { CompanyWorkflow } from "../lib/preseason/company-workflow.ts";
import { recordWebhook } from "../lib/preseason/stripe-test.ts";
import type Stripe from "stripe";

function setup() {
  const sql=new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())
    sql.exec(readFileSync("drizzle/"+file,"utf8"));
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {
      bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; },
    };
  }
  const db:Database={prepare,async batch<T>(stmts:Statement[]) {
    sql.exec("BEGIN");
    try { const result=[];for(const stmt of stmts)result.push(await stmt.all<T>());sql.exec("COMMIT");return result; }
    catch(error) {sql.exec("ROLLBACK");throw error;}
  }};
  sql.prepare("INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,verification,ranking_eligible,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .run("a","a","Test Company","Test Company","TEST","example.test","CZ","Technology","verified",1,1);
  sql.prepare("INSERT INTO pricing_versions VALUES (?,?,?,?,?)").run(launchPricing.id,"preseason",JSON.stringify(launchPricing),1,1);
  // This company is created after the backfill migration ran, so its canonical
  // participant is created explicitly, exactly as the application layer must.
  sql.prepare("INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .run("a","business","a","Test Company","CZ","Technology","active","published","verified","clear",1,1,1);
  sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES ('a','a')").run();
  sql.prepare("INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,pricing_version_id,pricing_tier_id,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .run("order","a","a","preseason","test","entry",2500,2500,"EUR",launchPricing.id,"founding-ten",1,1000);
  return {sql,db,repo:new PreseasonRepository(db)};
}
const payment:PaymentEvent={id:"event",providerEventId:"provider-event",orderId:"order",sequence:1,kind:"confirmed",confirmedMinor:2500,reversedMinor:0,occurredAt:10,recordedAt:10,payloadHash:"hash"};
test("actual migration and prepared repository preserve payment/audit idempotency",async()=>{
  const {sql,repo}=setup();
  try {
    await repo.appendVerifiedPaymentState(payment);
    await repo.appendVerifiedPaymentState({...payment,id:"replay"});
    const scope={campaignId:"preseason",mode:"test" as const,currency:"EUR"};
    assert.equal((await repo.board(scope))[0].supportMinor,2500);
    assert.equal((await repo.board({...scope,mode:"live"})).length,0);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events").get()?.n,1);
    await repo.appendVerifiedPaymentState({...payment,id:"refund",providerEventId:"refund",sequence:2,kind:"refunded",reversedMinor:500,occurredAt:20,recordedAt:20,payloadHash:"refund-hash"});
    assert.equal((await repo.board(scope))[0].supportMinor,2000);
    await assert.rejects(repo.appendVerifiedPaymentState({...payment,confirmedMinor:2400}));
    assert.equal((await repo.board(scope))[0].supportMinor,2000);
    assert.equal((await repo.pricing("preseason"))?.tiers[0].minimumMinor,2500);
  } finally {sql.close();}
});
test("database constraints reject invalid money, duplicate domains and unauthorized logo approval",()=>{
  const {sql}=setup();
  try {
    assert.throws(()=>sql.prepare("UPDATE payment_orders SET support_minor=3000 WHERE id='order'").run());
    assert.throws(()=>sql.prepare("INSERT INTO brand_assets(id,company_id,storage_key,mime_type,state) VALUES ('logo','a','key','image/png','approved')").run());
    assert.throws(()=>sql.prepare("INSERT INTO memberships VALUES ('a','missing','owner',1)").run());
  } finally {sql.close();}
});

/**
 * A company that already exists, seeded directly.
 *
 * This used to go through CompanyWorkflow.createDraft. That helper is gone: it
 * took the proved work mailbox as an argument, which made it a second way to
 * mint the company-scoped standing that company authorization is now decided on,
 * from a string nobody had proved. Companies are materialised by the Business
 * submission path out of a durable verified draft, which
 * tests/business-submission.test.ts covers end to end. What THIS test is about
 * is the review state machine afterwards, so its starting position is a fixture
 * rather than a production entry point.
 */
function seedCompany(sql:DatabaseSync,companyId:string,ownerId:string,domain:string) {
  const applicationId=`application-${companyId}`;
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,created_at)
    VALUES (?,?,'New Company','New Company Ltd','TEST-1',?,'CZ','Technology',1)`).run(companyId,companyId,domain);
  sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at)
    VALUES (?,'business',?,'New Company','CZ','Technology','draft','private','pending','clear',0,1,1)`)
    .run(companyId,companyId);
  sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)").run(companyId,companyId);
  sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,'owner',1)")
    .run(companyId,ownerId);
  sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
    VALUES (?,?,?,?,1,1)`).run(companyId,ownerId,domain,`owner@${domain}`);
  // Seeded already submitted, because submitting is no longer something the
  // general transition helper can do: `transition` is narrowed to reviewer
  // decisions, and an application reaches `submitted` only through the Business
  // submission path, which tests/business-submission.test.ts drives end to end.
  sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,terms_version,updated_at)
    VALUES (?,?,?,'submitted',1,'test-v1',1)`).run(applicationId,companyId,ownerId);
  return companyId;
}

test("company review transitions enforce reviewer separation, attestation and revisions",async()=>{
  const {sql,db}=setup(); const workflow=new CompanyWorkflow(db);
  try {
    const account=sql.prepare("INSERT INTO accounts(id,provider,subject,email,work_email_verified_at,created_at) VALUES (?,'test',?,?,?,1)");
    account.run("owner","owner","owner@new.test",1);
    account.run("reviewer","reviewer","reviewer@operator.test",1);
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','operator',1)").run();
    const companyId=seedCompany(sql,"new-company","owner","new.test");
    // The applicant is not a reviewer, whatever else they are.
    await assert.rejects(workflow.transition("owner",companyId,1,"accepted",{notes:"self approval"}));
    await workflow.transition("reviewer",companyId,1,"under_review",{notes:"Review started"});
    await assert.rejects(workflow.transition("reviewer",companyId,1,"accepted",{notes:"Stale version"}));
    await assert.rejects(workflow.transition("reviewer",companyId,2,"accepted",{notes:"Missing verification"}));
    await workflow.transition("reviewer",companyId,2,"accepted",{notes:"All test checks verified",checks:{legalEntity:true,domain:true,authority:true}});
    await assert.rejects(workflow.setEligibility("owner",companyId,true,"self approval"));
    await workflow.setEligibility("reviewer",companyId,true,"Approved for test campaign");
    assert.equal(sql.prepare("SELECT verification FROM companies WHERE id=?").get(companyId)?.verification,"verified");
    const participant=sql.prepare("SELECT type,verification_state AS verificationState,publication_state AS publicationState,moderation_state AS moderationState,ranking_eligible AS rankingEligible FROM participants WHERE id=?").get(companyId);
    assert.equal(participant?.type,"business");
    assert.equal(participant?.verificationState,"verified");
    assert.equal(participant?.publicationState,"published");
    assert.equal(participant?.moderationState,"clear");
    assert.equal(participant?.rankingEligible,1);
    assert.equal(sql.prepare("SELECT company_id AS companyId FROM business_participants WHERE participant_id=?").get(companyId)?.companyId,companyId);
    // Without the company-scoped claim the owner has no company access at all,
    // so the whole sequence above rested on it.
    sql.prepare("DELETE FROM business_work_email_claims WHERE company_id=?").run(companyId);
    await assert.rejects(workflow.companyAccess("owner",companyId,true),/Company access denied/);
    assert.equal(sql.prepare("SELECT revision FROM applications WHERE company_id=?").get(companyId)?.revision,3);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='application.transition'").get()?.n,2);
  } finally {sql.close();}
});
test("application acceptance never clears an explicit moderation block",async()=>{
  const {sql,db}=setup(); const workflow=new CompanyWorkflow(db);
  try {
    const account=sql.prepare("INSERT INTO accounts(id,provider,subject,email,work_email_verified_at,created_at) VALUES (?,'test',?,?,?,1)");
    account.run("owner-blocked","owner-blocked","owner@blocked.test",1);
    account.run("reviewer-blocked","reviewer-blocked","reviewer@operator.test",1);
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer-blocked','reviewer',1)").run();

    const companyId=seedCompany(sql,"blocked-company","owner-blocked","blocked.test");
    sql.prepare("UPDATE participants SET moderation_state='blocked' WHERE id=?").run(companyId);

    await workflow.transition("reviewer-blocked",companyId,1,"under_review",
      {notes:"Review started"},100);
    await workflow.transition("reviewer-blocked",companyId,2,"accepted",
      {notes:"Business checks passed",checks:{legalEntity:true,domain:true,authority:true}},200);

    const participant=sql.prepare(`SELECT moderation_state AS moderationState,
      publication_state AS publicationState,verification_state AS verificationState
      FROM participants WHERE id=?`).get(companyId);
    assert.equal(participant?.moderationState,"blocked");
    assert.equal(participant?.publicationState,"private",
      "application approval must not publish an independently blocked participant");
    assert.equal(participant?.verificationState,"verified",
      "Business verification and content moderation remain separate facts");
  } finally {sql.close();}
});

test("signed-event inbox replay is idempotent and cannot grant ranking credit",async()=>{
  const {sql,db,repo}=setup();
  try {
    const event={id:"evt_inbox",type:"checkout.session.completed",created:1,livemode:false,data:{object:{id:"cs_test_inbox"}}} as Stripe.Event;
    await recordWebhook(db,event);await recordWebhook(db,event);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM webhook_inbox").get()?.n,1);
    assert.equal((await repo.board({campaignId:"preseason",mode:"test",currency:"EUR"})).length,0);
    await assert.rejects(recordWebhook(db,{...event,created:2}));
  } finally {sql.close();}
});

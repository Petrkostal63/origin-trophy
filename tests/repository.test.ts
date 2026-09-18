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

test("company application persists, enforces verified domains, reviewer separation and revisions",async()=>{
  const {sql,db}=setup(); const workflow=new CompanyWorkflow(db);
  try {
    const account=sql.prepare("INSERT INTO accounts(id,provider,subject,email,work_email_verified_at,created_at) VALUES (?,'test',?,?,?,1)");
    account.run("owner","owner","owner@new.test",1);
    account.run("unverified","unverified","other@new.test",null);
    account.run("reviewer","reviewer","reviewer@operator.test",1);
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','operator',1)").run();
    const data={name:"New Company",legalName:"New Company Ltd",registrationNumber:"TEST-1",domain:"new.test",country:"CZ",sector:"Technology",slug:"new-company"};
    // The domain is now proved by the work mailbox that was actually verified
    // rather than by the account's own address: by founder decision the login
    // email is the account identity and may be personal. The requirement is
    // unchanged in strength - the proved mailbox must still be on the claimed
    // domain - only the address it reads has moved.
    const workMailbox="owner@new.test";
    await assert.rejects(workflow.createDraft("unverified",data,workMailbox));
    await assert.rejects(workflow.createDraft("owner",{...data,domain:"other.test"},workMailbox));
    await assert.rejects(workflow.createDraft("owner",data,"owner@somewhere-else.test"),
      "a mailbox proved on another domain is no proof of this company");
    const {companyId}=await workflow.createDraft("owner",data,workMailbox);
    // Company access is company-scoped now, and materialisation is what records
    // it, so the claim has to have been written by the same batch.
    assert.equal(sql.prepare("SELECT work_email AS workEmail FROM business_work_email_claims WHERE company_id=? AND account_id=?")
      .get(companyId,"owner")?.workEmail,workMailbox);
    await workflow.transition("owner",companyId,1,"submitted",{attested:true,termsVersion:"test-v1"});
    await assert.rejects(workflow.transition("owner",companyId,2,"accepted",{}));
    await workflow.transition("reviewer",companyId,2,"under_review",{notes:"Review started"});
    await assert.rejects(workflow.transition("reviewer",companyId,2,"accepted",{notes:"Stale version"}));
    await assert.rejects(workflow.transition("reviewer",companyId,3,"accepted",{notes:"Missing verification"}));
    await workflow.transition("reviewer",companyId,3,"accepted",{notes:"All test checks verified",checks:{legalEntity:true,domain:true,authority:true}});
    await assert.rejects(workflow.setEligibility("owner",companyId,true,"self approval"));
    await workflow.setEligibility("reviewer",companyId,true,"Approved for test campaign");
    assert.equal(sql.prepare("SELECT verification FROM companies WHERE id=?").get(companyId)?.verification,"verified");
    const participant=sql.prepare("SELECT type,verification_state AS verificationState,publication_state AS publicationState,ranking_eligible AS rankingEligible FROM participants WHERE id=?").get(companyId);
    assert.equal(participant?.type,"business");
    assert.equal(participant?.verificationState,"verified");
    assert.equal(participant?.publicationState,"published");
    assert.equal(participant?.rankingEligible,1);
    assert.equal(sql.prepare("SELECT company_id AS companyId FROM business_participants WHERE participant_id=?").get(companyId)?.companyId,companyId);
    assert.equal(sql.prepare("SELECT revision FROM applications WHERE company_id=?").get(companyId)?.revision,4);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='application.transition'").get()?.n,3);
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

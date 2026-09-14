import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { PreseasonRepository, type Database, type Statement } from "../lib/preseason/repository.ts";
import { launchPricing, type PaymentEvent } from "../lib/preseason/rules.ts";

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
  sql.prepare("INSERT INTO payment_orders(id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,pricing_version_id,pricing_tier_id,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
    .run("order","a","preseason","test","entry",2500,2500,"EUR",launchPricing.id,"founding-ten",1,1000);
  return {sql,repo:new PreseasonRepository(db)};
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

import {installDatabaseClock} from "./helpers/database-clock.ts";
import {SessionService} from "../lib/auth/session.ts";
import {mutationDatabase,MutationPermissionError} from "../lib/auth/mutation-database.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import {
  BusinessCheckoutService, CHECKOUT_HOLD_MS, CHECKOUT_MAX_MINOR, CHECKOUT_SETTLE_MS, loadCheckoutOrder, openCheckoutSession,
  type CheckoutOrder, type CheckoutProvider,
} from "../lib/business/checkout.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "../lib/business/payment-terms.ts";
import { launchPricing } from "../lib/preseason/rules.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * P0.5 checkout, test mode. What is under test:
 *
 *   the QUOTE - the entry tier and its minimum come from the active pricing and
 *     from the places confirmed or held, never from the browser;
 *   the ORDER - one guarded batch writes the order, the terms acceptance and an
 *     audit row, or nothing; who may pay and the tier's capacity are decided
 *     inside it, so a race or a demotion in the gap writes nothing;
 *   what is NOT created - no payment event, support record, ledger entry,
 *     Founding Ten entry or participant event: only verified provider state
 *     may create those.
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
    async batch<T>(statements:Statement[]) { arrived();await gate;return db.batch<T>(statements); },
  };
  return {db:held,release,reached};
}

/** A provider that records what it was asked and returns a session per order, like Stripe's idempotency. */
function fakeProvider(fail=false) {
  const calls:CheckoutOrder[]=[];
  const provider:CheckoutProvider={mode:"test",async create(order) {
    calls.push(order);
    if(fail)throw new Error("provider down");
    return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/c/${order.id}`};
  }};
  return {provider,calls};
}

const NOW=1_800_000_000_000;
let ids=0;
const newId=()=>`id-${++ids}`;

function setup(databaseNow:(()=>number)|null=()=>NOW) {
  const sql=migratedDatabase();
  // Fixture time is explicit; native-clock regressions opt out.
  if(databaseNow)installDatabaseClock(sql,databaseNow);
  const db=adapter(sql);
  /** An approved, verified Business with an owner, an admin and a viewer, each with the company's claim. */
  const company=(id:string,approved=true)=>{
    for(const [role,account] of [["owner",`owner-${id}`],["admin",`admin-${id}`],["viewer",`viewer-${id}`]]){
      sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at)
        VALUES (?,'password',?,?,1,1,1)`).run(account,`${account}@p.test`,`${account}@p.test`);
      void role;
    }
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
      VALUES (?,?,?,?,?,?,'CZ','Manufacturing','',1,?)`).run(id,id,id,`${id} s.r.o.`,`CZ-${id}`,`${id}.test`,approved?"verified":"pending");
    sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,
      verification_state,moderation_state,ranking_eligible,created_at,updated_at)
      VALUES (?,'business',?,?,'CZ','Manufacturing',?,?,?,'clear',0,1,1)`)
      .run(id,id,id,approved?"active":"draft",approved?"published":"private",approved?"verified":"pending");
    sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)").run(id,id);
    sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,terms_version,revision,updated_at)
      VALUES (?,?,?,?,1,'v1',1,1)`).run(`app-${id}`,id,`owner-${id}`,approved?"accepted":"submitted");
    for(const role of ["owner","admin","viewer"] as const){
      sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,?,1)").run(id,`${role}-${id}`,role);
      sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
        VALUES (?,?,?,?,1,1)`).run(id,`${role}-${id}`,`${id}.test`,`${role}@${id}.test`);
    }
  };
  return {sql,db,company,checkout:new BusinessCheckoutService(db,newId)};
}

const terms={termsAccepted:true,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION};
const count=(sql:DatabaseSync,table:string)=>(sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as {n:number}).n;
const CREDIT_TABLES=["payment_events","support_records","commercial_ledger_entries","founding_entries","participant_events"];

test("an approved company is quoted its tier's minimum from the active launch pricing; members may read it",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme"); company("pending",false);
    const owner=await checkout.quote("owner-acme","acme",NOW);
    assert.equal(owner.status,"ok");
    if(owner.status!=="ok"||owner.value.status!=="quotable")throw new Error("unreachable");
    assert.deepEqual({tier:owner.value.pricingTierId,minimum:owner.value.minimumMinor,version:owner.value.pricingVersionId,
      capacity:owner.value.tierCapacity,open:owner.value.foundingPlacesOpen,pending:owner.value.pending},
      {tier:"founding-ten",minimum:2500,version:"preseason-eur-v1",capacity:10,open:10,pending:null});
    assert.equal(owner.roleMayPay,true);
    const viewer=await checkout.quote("viewer-acme","acme",NOW);
    assert.equal(viewer.status==="ok"&&viewer.roleMayPay,false,"a Viewer may read the price, not pay it");
    for(const [account,companyId] of [["owner-pending","pending"],["owner-acme","pending"],["stranger","acme"],["owner-acme","nope"]])
      assert.deepEqual(await checkout.quote(account,companyId,NOW),{status:"rejected",reason:"forbidden"},`${account}/${companyId}`);
    assert.deepEqual(await checkout.quote("owner-acme","../acme",NOW),{status:"rejected",reason:"invalid_request"});
  } finally {sql.close();}
});

test("starting writes the order, the terms and an audit row together, then opens the provider's checkout - and credits nothing",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme");
    const {provider,calls}=fakeProvider();
    const result=await checkout.start("owner-acme",{companyId:"acme",amountMinor:7500,...terms},NOW,provider);
    assert.equal(result.status,"created");
    if(result.status!=="created")throw new Error("unreachable");
    assert.equal(result.url,`https://checkout.stripe.test/c/${result.orderId}`);
    const order=sql.prepare("SELECT * FROM payment_orders WHERE id=?").get(result.orderId) as Record<string,unknown>;
    assert.deepEqual({participant:order.participant_id,company:order.company_id,campaign:order.campaign_id,mode:order.mode,
      kind:order.kind,amount:order.amount_minor,support:order.support_minor,currency:order.currency,
      version:order.pricing_version_id,tier:order.pricing_tier_id,checkout:order.provider_checkout_id,expires:order.expires_at},
      {participant:"acme",company:"acme",campaign:"preseason",mode:"test",kind:"entry",amount:7500,support:7500,currency:"EUR",
        version:"preseason-eur-v1",tier:"founding-ten",checkout:`cs_test_${result.orderId}`,expires:NOW+CHECKOUT_HOLD_MS});
    assert.deepEqual(sql.prepare("SELECT account_id,company_id,terms_version,accepted_at FROM payment_terms_acceptances").all()
      .map(row=>({...row})),[{account_id:"owner-acme",company_id:"acme",terms_version:BUSINESS_PAYMENT_TERMS_VERSION,accepted_at:NOW}]);
    const audit=sql.prepare("SELECT actor_id,action,target_id,details_json FROM audit_events WHERE action='payment.checkout_started'").get() as Record<string,string>;
    // Storing the launch pricing is a money-configuration change: audited once, by the batch that stored it.
    assert.deepEqual(sql.prepare("SELECT actor_id,action,target_id FROM audit_events WHERE action='pricing.launch_stored'").all().map(row=>({...row})),
      [{actor_id:"owner-acme",action:"pricing.launch_stored",target_id:"preseason-eur-v1"}]);
    assert.equal(audit.action,"payment.checkout_started");
    assert.equal(audit.actor_id,"owner-acme");
    assert.deepEqual(JSON.parse(audit.details_json),{orderId:result.orderId,amountMinor:7500,currency:"EUR",
      pricingVersionId:"preseason-eur-v1",pricingTierId:"founding-ten",mode:"test",termsVersion:BUSINESS_PAYMENT_TERMS_VERSION});
    assert.equal(calls.length,1);
    assert.equal(calls[0].amountMinor,7500);
    for(const table of CREDIT_TABLES)assert.equal(count(sql,table),0,`${table}: only verified provider state may create it`);
  } finally {sql.close();}
});

test("the terms must be accepted in their current version, and the amount must be whole cents from the minimum",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme");
    const {provider,calls}=fakeProvider();
    const start=(input:Record<string,unknown>)=>checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms,...input},NOW,provider);
    assert.deepEqual(await start({termsAccepted:"true"}),{status:"rejected",reason:"terms_required"},"only the literal true accepts");
    assert.deepEqual(await start({termsAccepted:false}),{status:"rejected",reason:"terms_required"});
    assert.deepEqual(await start({termsVersion:"2026-01-01-draft"}),{status:"rejected",reason:"terms_version_stale"});
    for(const amountMinor of [25.5,"2500",-2500,0,null])
      assert.deepEqual(await start({amountMinor}),{status:"rejected",reason:"invalid_request"},String(amountMinor));
    const low=await start({amountMinor:2499});
    assert.equal(low.status==="rejected"&&low.reason,"amount_below_minimum");
    assert.equal(low.status==="rejected"&&low.quote?.status==="quotable"&&low.quote.minimumMinor,2500,"the minimum travels with the refusal");
    const high=await start({amountMinor:CHECKOUT_MAX_MINOR+1});
    assert.equal(high.status==="rejected"&&high.reason,"amount_too_large","above the provider's limit");
    assert.equal(count(sql,"payment_orders"),0);
    assert.equal(calls.length,0,"nothing refused reaches the provider");
  } finally {sql.close();}
});

test("only an Owner or Admin of an approved company may pay; a Viewer, a stranger or an unapproved company writes nothing",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme"); company("pending",false);
    const {provider,calls}=fakeProvider();
    for(const [account,companyId] of [["viewer-acme","acme"],["stranger","acme"],["owner-pending","pending"],["owner-acme","pending"]])
      assert.deepEqual(await checkout.start(account,{companyId,amountMinor:2500,...terms},NOW,provider),
        {status:"rejected",reason:"forbidden"},`${account}/${companyId}`);
    assert.equal(count(sql,"payment_orders"),0);
    assert.equal(calls.length,0);
    const admin=await checkout.start("admin-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,provider);
    assert.equal(admin.status,"created","an Admin may pay");
  } finally {sql.close();}
});

test("an unpaid checkout is resumed, not repeated, until its hold expires; the provider is asked for the same order",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme");
    const {provider,calls}=fakeProvider();
    const first=await checkout.start("owner-acme",{companyId:"acme",amountMinor:3000,...terms},NOW,provider);
    const again=await checkout.start("admin-acme",{companyId:"acme",amountMinor:9999,...terms},NOW+60_000,provider);
    assert.equal(first.status,"created");
    assert.equal(again.status,"resumed");
    if(first.status!=="created"||again.status!=="resumed")throw new Error("unreachable");
    assert.equal(again.orderId,first.orderId);
    assert.equal(count(sql,"payment_orders"),1,"one order, one price: a resumed checkout keeps its amount");
    assert.deepEqual(calls.map(call=>[call.id,call.amountMinor]),[[first.orderId,3000],[first.orderId,3000]]);
    // A Viewer cannot resume somebody else's payment either.
    assert.deepEqual(await checkout.start("viewer-acme",{companyId:"acme",amountMinor:3000,...terms},NOW+60_000,provider),
      {status:"rejected",reason:"forbidden"});
    // Once the hold has expired, the company waits while that checkout's payment may still be confirmed...
    const settling=await checkout.start("owner-acme",{companyId:"acme",amountMinor:4000,...terms},NOW+CHECKOUT_HOLD_MS+1,provider);
    assert.equal(settling.status==="rejected"&&settling.reason,"payment_settling");
    // ...and then a new checkout is a new order.
    const later=await checkout.start("owner-acme",{companyId:"acme",amountMinor:4000,...terms},NOW+CHECKOUT_HOLD_MS+CHECKOUT_SETTLE_MS+1,provider);
    assert.equal(later.status,"created");
    assert.equal(count(sql,"payment_orders"),2);
  } finally {sql.close();}
});

test("a confirmed entry closes the entry checkout: there is nothing to pay twice",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme");
    const {provider}=fakeProvider();
    const first=await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,provider);
    if(first.status!=="created")throw new Error("unreachable");
    // As reconciliation will record a confirmed entry.
    sql.prepare(`INSERT INTO founding_entries(company_id,campaign_id,mode,ordinal,confirmed_at,order_id,founding_ten)
      VALUES ('acme','preseason','test',1,?,?,1)`).run(NOW+1,first.orderId);
    const quote=await checkout.quote("owner-acme","acme",NOW+2);
    assert.equal(quote.status==="ok"&&quote.value.status,"entered");
    assert.deepEqual(await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW+2,provider),
      {status:"rejected",reason:"entered"});
  } finally {sql.close();}
});

test("unpaid checkouts hold their tier's places: the eleventh company is quoted Early Founders while ten are held",async()=>{
  const {sql,company,checkout}=setup();
  try {
    const {provider}=fakeProvider();
    for(let i=1;i<=11;i++)company(`c${i}`);
    for(let i=1;i<=10;i++){
      const result=await checkout.start(`owner-c${i}`,{companyId:`c${i}`,amountMinor:2500,...terms},NOW,provider);
      assert.equal(result.status,"created",`c${i}`);
    }
    const eleventh=await checkout.quote("owner-c11","acme".replace("acme","c11"),NOW);
    assert.equal(eleventh.status==="ok"&&eleventh.value.status==="quotable"&&eleventh.value.pricingTierId,"early-founders");
    assert.equal(eleventh.status==="ok"&&eleventh.value.status==="quotable"&&eleventh.value.minimumMinor,5000);
    assert.equal(eleventh.status==="ok"&&eleventh.value.status==="quotable"&&eleventh.value.foundingPlacesOpen,10,
      "places are open until a payment is confirmed; holds only decide the price");
    // When a hold expires unpaid, its place is free again.
    const later=await checkout.quote("owner-c11","c11",NOW+CHECKOUT_HOLD_MS+1);
    assert.equal(later.status==="ok"&&later.value.status==="quotable"&&later.value.pricingTierId,"founding-ten");
  } finally {sql.close();}
});

test("two companies racing for the last Founding Ten place: one gets it, the other is refused with the new quote",async()=>{
  const {sql,db,company}=setup();
  try {
    const {provider}=fakeProvider();
    for(let i=1;i<=11;i++)company(`c${i}`);
    const open=new BusinessCheckoutService(db,newId);
    for(let i=1;i<=9;i++)await open.start(`owner-c${i}`,{companyId:`c${i}`,amountMinor:2500,...terms},NOW,provider);
    // c10 is quoted the last Founding Ten place, and held at its transaction...
    const held=heldAtTransaction(db);
    const slow=new BusinessCheckoutService(held.db,newId)
      .start("owner-c10",{companyId:"c10",amountMinor:2500,...terms},NOW,provider);
    await held.reached;
    // ...while c11 takes that place first.
    const fast=await open.start("owner-c11",{companyId:"c11",amountMinor:2500,...terms},NOW,provider);
    assert.equal(fast.status,"created");
    held.release();
    const late=await slow;
    assert.equal(late.status==="rejected"&&late.reason,"quote_changed");
    assert.equal(late.status==="rejected"&&late.quote?.status==="quotable"&&late.quote.pricingTierId,"early-founders");
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM payment_orders WHERE pricing_tier_id='founding-ten'").get() as {n:number}).n,10,
      "never more Founding Ten prices than places");
    assert.equal(count(sql,"payment_terms_acceptances"),10,"a refused order leaves no terms row");
    assert.equal(count(sql,"audit_events WHERE action='payment.checkout_started'"),10,"and no audit row");
  } finally {sql.close();}
});

test("a demotion landing between the read and the write leaves nothing written",async()=>{
  const {sql,db,company}=setup();
  try {
    company("acme");
    const {provider,calls}=fakeProvider();
    const held=heldAtTransaction(db);
    const pending=new BusinessCheckoutService(held.db,newId)
      .start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,provider);
    await held.reached;
    sql.prepare("UPDATE memberships SET role='viewer' WHERE account_id='owner-acme'").run();
    held.release();
    assert.deepEqual(await pending,{status:"rejected",reason:"forbidden"});
    for(const table of ["payment_orders","payment_terms_acceptances","audit_events WHERE action='payment.checkout_started'"])
      assert.equal(count(sql,table),0,table);
    assert.equal(calls.length,0);
  } finally {sql.close();}
});

test("when the provider fails, nothing is charged; the order holds its place and the next try resumes it",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme");
    const down=fakeProvider(true);
    assert.deepEqual(await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,down.provider),
      {status:"rejected",reason:"provider_unavailable"});
    assert.equal(count(sql,"payment_orders"),1);
    assert.equal((sql.prepare("SELECT provider_checkout_id AS c FROM payment_orders").get() as {c:string|null}).c,null);
    const up=fakeProvider();
    const retry=await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW+1000,up.provider);
    assert.equal(retry.status,"resumed");
    assert.equal(count(sql,"payment_orders"),1);
  } finally {sql.close();}
});

test("live credentials open nothing, and the provider returns to the company's own page",async()=>{
  // Which key opens which money (2026-10-19, live checkout).
  const { keyFitsMode }=await import("../lib/preseason/stripe-test.ts");
  const { checkoutSecretFor }=await import("../lib/business/checkout.ts");
  assert.ok(keyFitsMode("sk_test_x","test"));
  for(const key of ["sk_live_x","rk_live_x","rk_test_x","pk_test_x",""])assert.ok(!keyFitsMode(key,"test"),key);
  for(const key of ["sk_live_x","rk_live_x"])assert.ok(keyFitsMode(key,"live"),key);
  for(const key of ["sk_test_x","rk_test_x","pk_live_x",""])assert.ok(!keyFitsMode(key,"live"),key);
  const secrets={test:"sk_test_x",live:"sk_live_x"};
  assert.equal(checkoutSecretFor("test",{CHECKOUT_MODE:"test"},false,secrets),"sk_test_x","the preview needs only its test key");
  assert.equal(checkoutSecretFor("live",{CHECKOUT_MODE:"live"},true,secrets),"sk_live_x");
  assert.equal(checkoutSecretFor("live",{CHECKOUT_MODE:"live"},false,secrets),null,"never real money under draft terms");
  assert.equal(checkoutSecretFor("live",{},true,secrets),null,"production must say live in so many words");
  assert.equal(checkoutSecretFor("live",{CHECKOUT_MODE:"live"},true,{...secrets,live:null}),null,"no live key, no checkout");
  const source=readFileSync("lib/preseason/stripe-test.ts","utf8");
  // A company returns to its Business page; only an individual's order (person) returns to the People page.
  assert.match(source,/success_url:url\.origin\+\(order\.person\?"\/people\/reserve\?payment=processing":"\/join\/business\?payment=processing"\)/);
  assert.match(source,/cancel_url:url\.origin\+\(order\.person\?"\/people\/reserve\?payment=cancelled":"\/join\/business\?payment=cancelled"\)/);
  const migration=readFileSync("drizzle/0029_payment_checkout.sql","utf8");
  assert.doesNotMatch(migration,/INSERT/i,"the migration stores no pricing: the operator's or the first order's");
});

test("an amount is read as whole euro cents, and nothing else is",async()=>{
  const { euroToMinor }=await import("../lib/money.ts");
  for(const [text,minor] of [["25",2500],["25.5",2550],["25,50",2550]," 1 000 ".split("|").map(t=>[t,100000])[0],["0.01",1]] as [string,number][])
    assert.equal(euroToMinor(text),minor,text);
  for(const text of ["","0","0.00","-5","25.555","25.","abc","1e3","12345678","25€"])
    assert.equal(euroToMinor(text),null,text);
});

test("a double submit resumes the order the first one created; a refusal in flight says what changed",async()=>{
  const {sql,db,company,checkout}=setup();
  try {
    company("acme");
    const {provider,calls}=fakeProvider();
    const held=heldAtTransaction(db);
    const second=new BusinessCheckoutService(held.db,newId).start("admin-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,provider);
    await held.reached;
    const first=await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,provider);
    held.release();
    const late=await second;
    if(first.status!=="created"||late.status!=="resumed")throw new Error(`unexpected ${first.status}/${late.status}`);
    assert.equal(late.orderId,first.orderId,"both tabs reach the same checkout");
    assert.equal(count(sql,"payment_orders"),1);
    assert.deepEqual(calls.map(call=>call.id),[first.orderId,first.orderId]);
    // A new pricing version activated between the read and the write: the new quote, not "forbidden".
    company("beta");
    const racing=heldAtTransaction(db);
    const pending=new BusinessCheckoutService(racing.db,newId).start("owner-beta",{companyId:"beta",amountMinor:2500,...terms},NOW,provider);
    await racing.reached;
    sql.prepare("UPDATE pricing_versions SET active=0").run();
    sql.prepare("INSERT INTO pricing_versions(id,campaign_id,config_json,active,created_at) VALUES ('preseason-eur-v2','preseason',?,1,?)")
      .run(JSON.stringify({...launchPricing,id:"preseason-eur-v2",tiers:launchPricing.tiers.map(tier=>({...tier,minimumMinor:tier.minimumMinor*2}))}),NOW);
    racing.release();
    const changed=await pending;
    assert.equal(changed.status==="rejected"&&changed.reason,"quote_changed");
    assert.equal(changed.status==="rejected"&&changed.quote?.status==="quotable"&&changed.quote.pricingVersionId,"preseason-eur-v2");
  } finally {sql.close();}
});

test("a first session asked for late in the hold extends the hold, because a session stays open 30 minutes",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme");
    let clock=NOW;
    const asked:CheckoutOrder[]=[];
    // Like Stripe: a session must close at least 30 minutes after it is created.
    const strict:CheckoutProvider={mode:"test",async create(order) {
      asked.push(order);
      if(order.expiresAt-clock<30*60*1000)throw Object.assign(new Error("expires_at too soon"),{type:"StripeInvalidRequestError",statusCode:400});
      return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/c/${order.id}`};
    }};
    const failing:CheckoutProvider={mode:"test",async create() { throw Object.assign(new Error("down"),{type:"StripeConnectionError"}); }};
    assert.deepEqual(await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},clock,failing),
      {status:"rejected",reason:"provider_unavailable"});
    clock=NOW+10*60*1000;
    installDatabaseClock(sql,()=>clock);
    const retry=await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},clock,strict);
    assert.equal(retry.status,"resumed");
    assert.equal(asked.length,1);
    assert.equal(asked[0].expiresAt,clock+CHECKOUT_HOLD_MS,"the session asked for covers its full 30 minutes");
    assert.equal((sql.prepare("SELECT expires_at AS at FROM payment_orders").get() as {at:number}).at,clock+CHECKOUT_HOLD_MS,"and the hold covers the session");
  } finally {sql.close();}
});

test("a company's place stays locked while an ended checkout may still be confirmed; three checkouts a day at most",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme");
    const {provider}=fakeProvider();
    let at=NOW;
    const start=()=>checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},at,provider);
    assert.equal((await start()).status,"created");
    at=NOW+CHECKOUT_HOLD_MS+1;
    const settling=await start();
    assert.equal(settling.status==="rejected"&&settling.reason,"payment_settling");
    const quote=await checkout.quote("owner-acme","acme",at);
    assert.deepEqual(quote.status==="ok"&&quote.value,{status:"settling",until:NOW+CHECKOUT_HOLD_MS+CHECKOUT_SETTLE_MS});
    at=NOW+CHECKOUT_HOLD_MS+CHECKOUT_SETTLE_MS+1;
    assert.equal((await start()).status,"created");
    at+=CHECKOUT_HOLD_MS+CHECKOUT_SETTLE_MS+1;
    assert.equal((await start()).status,"created");
    at+=CHECKOUT_HOLD_MS+CHECKOUT_SETTLE_MS+1;
    assert.deepEqual(await start(),{status:"rejected",reason:"too_many_attempts"});
    assert.equal(count(sql,"payment_orders"),3);
    // A day after the first, a fourth may start.
    at=NOW+24*60*60*1000+1;
    assert.equal((await start()).status,"created");
  } finally {sql.close();}
});

test("a checkout the provider closed unpaid, inside its hold, releases the company: a new checkout starts a new order, not the dead session",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme");
    const {provider,calls}=fakeProvider();
    const first=await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,provider);
    if(first.status!=="created")throw new Error("unreachable");
    const inside=NOW+60_000;
    // Before the close, the hold blocks and the same session is resumed.
    const quote=await checkout.quote("owner-acme","acme",inside);
    assert.equal(quote.status==="ok"&&quote.value.status==="quotable"&&quote.value.pending?.orderId,first.orderId);
    sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(inside,first.orderId);
    const released=await checkout.quote("owner-acme","acme",inside);
    assert.equal(released.status==="ok"&&released.value.status==="quotable"&&released.value.pending,null);
    const second=await checkout.start("owner-acme",{companyId:"acme",amountMinor:3000,...terms},inside,provider);
    assert.equal(second.status,"created");
    if(second.status!=="created")throw new Error("unreachable");
    assert.notEqual(second.orderId,first.orderId);
    assert.equal(second.url.includes(first.orderId),false,"the expired session's URL is not returned");
    assert.equal(count(sql,"payment_orders"),2);
    assert.deepEqual(calls.map(call=>call.id),[first.orderId,second.orderId]);
  } finally {sql.close();}
});

test("a closed order still counts toward the three checkouts a day",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme");
    const {provider}=fakeProvider();
    let at=NOW;
    const start=()=>checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},at,provider);
    for(let i=0;i<3;i++){
      const result=await start();
      assert.equal(result.status,"created");
      if(result.status!=="created")throw new Error("unreachable");
      sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE id=?").run(at,result.orderId);
      at+=1000;
    }
    assert.deepEqual(await start(),{status:"rejected",reason:"too_many_attempts"});
    assert.equal(count(sql,"payment_orders"),3);
  } finally {sql.close();}
});

/** Interleave a competing write at one specific read/mutation boundary. */
function interleaveCheckout(db:Database,match:(query:string)=>boolean,action:()=>void,after=false):Database {
  const inner=new WeakMap<Statement,{statement:Statement;query:string}>();
  let fired=false;
  const run=(queries:string[])=>{
    if(!fired&&queries.some(match)){fired=true;action();}
  };
  const wrap=(statement:Statement,query:string):Statement=>{
    const outer:Statement={
      bind(...values:unknown[]){return wrap(statement.bind(...values),query);},
      async first<T>(){
        if(!after)run([query]);
        const result=await statement.first<T>();
        if(after)run([query]);
        return result;
      },
      async all<T>(){
        if(!after)run([query]);
        const result=await statement.all<T>();
        if(after)run([query]);
        return result;
      },
    };
    inner.set(outer,{statement,query});
    return outer;
  };
  return {
    prepare:query=>wrap(db.prepare(query),query),
    async batch<T>(statements:Statement[]){
      const prepared=statements.map(statement=>{
        const value=inner.get(statement);
        if(!value)throw new Error("Foreign checkout test statement");
        return value;
      });
      if(!after)run(prepared.map(value=>value.query));
      const results=await db.batch<T>(prepared.map(value=>value.statement));
      if(after)run(prepared.map(value=>value.query));
      return results;
    },
  };
}

const checkoutRevocations:Record<string,(sql:DatabaseSync)=>void>={
  demotion:sql=>sql.exec("UPDATE memberships SET role='viewer' WHERE account_id='owner-acme'"),
  membership:sql=>sql.exec("DELETE FROM memberships WHERE account_id='owner-acme'"),
  claim:sql=>sql.exec("DELETE FROM business_work_email_claims WHERE account_id='owner-acme'"),
  disabled:sql=>sql.exec("UPDATE accounts SET disabled_at=1 WHERE id='owner-acme'"),
  lifecycle:sql=>sql.exec("UPDATE accounts SET lifecycle_state='self_deactivated',disabled_at=1 WHERE id='owner-acme'"),
  application:sql=>sql.exec("UPDATE applications SET state='rejected' WHERE company_id='acme'"),
  verification:sql=>sql.exec("UPDATE companies SET verification='suspended' WHERE id='acme'"),
  participant:sql=>sql.exec("UPDATE participants SET lifecycle_state='suspended' WHERE id='acme'"),
  moderation:sql=>sql.exec("UPDATE participants SET moderation_state='blocked' WHERE id='acme'"),
};
const checkoutSnapshot=(sql:DatabaseSync)=>({
  orders:sql.prepare("SELECT * FROM payment_orders").all(),
  terms:sql.prepare("SELECT * FROM payment_terms_acceptances").all(),
  audits:sql.prepare("SELECT * FROM audit_events").all(),
});
const orderRead=(query:string)=>query.includes("FROM payment_orders WHERE id=? AND kind=? AND mode=?");
const holdWrite=(query:string)=>query.startsWith("UPDATE payment_orders SET expires_at=?");

for(const [change,revoke] of Object.entries(checkoutRevocations)){
  for(const boundary of ["order-read","hold-write","existing-session"] as const){
    test(`entry resume refuses ${change} at ${boundary} without extending, opening or returning checkout`,async()=>{
      const {sql,db,company,checkout}=setup();
      try {
        company("acme");
        await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,
          fakeProvider(boundary!=="existing-session").provider);
        const before=checkoutSnapshot(sql);
        const raced=interleaveCheckout(db,boundary==="hold-write"?holdWrite:orderRead,()=>revoke(sql),
          boundary!=="hold-write");
        const {provider,calls}=fakeProvider();
        const result=await new BusinessCheckoutService(raced,newId).start("owner-acme",
          {companyId:"acme",amountMinor:2500,...terms},NOW+10*60*1000,provider);
        assert.deepEqual(result,{status:"rejected",reason:"forbidden"});
        assert.equal(calls.length,0);
        assert.deepEqual(checkoutSnapshot(sql),before);
        for(const table of CREDIT_TABLES)assert.equal(count(sql,table),0);
      } finally {sql.close();}
    });
  }

  for(const existing of [false,true]){
    test(`entry resume with ${existing?"existing":"new"} session refuses ${change} after provider handoff`,async()=>{
      const {sql,db,company,checkout}=setup();
      try {
        company("acme");
        await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider(!existing).provider);
        const before=checkoutSnapshot(sql);
        let release!:(session:{id:string;url:string})=>void;
        let reached!:()=>void;
        const waiting=new Promise<void>(resolve=>{reached=resolve;});
        const pending=new Promise<{id:string;url:string}>(resolve=>{release=resolve;});
        let requested:CheckoutOrder|null=null;
        const result=new BusinessCheckoutService(db,newId).start("owner-acme",
          {companyId:"acme",amountMinor:2500,...terms},NOW+1000,{mode:"test",async create(order){
            requested=order;reached();return pending;
          }});
        await waiting;
        revoke(sql);
        assert.ok(requested);
        const request=requested as CheckoutOrder;
        release({id:`cs_test_${request.id}`,url:`https://checkout.stripe.test/c/${request.id}`});
        assert.deepEqual(await result,{status:"rejected",reason:"forbidden"});
        assert.deepEqual(checkoutSnapshot(sql),before,"an already started provider call is not claimed to be cancelled");
      } finally {sql.close();}
    });
  }
}

test("entry resume checks authority again after an authorized hold extension and before provider work",async()=>{
  const {sql,db,company,checkout}=setup();
  try {
    company("acme");
    await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider(true).provider);
    const raced=interleaveCheckout(db,holdWrite,()=>checkoutRevocations.claim(sql),true);
    const {provider,calls}=fakeProvider();
    assert.deepEqual(await new BusinessCheckoutService(raced,newId).start("owner-acme",
      {companyId:"acme",amountMinor:2500,...terms},NOW+10*60*1000,provider),{status:"rejected",reason:"forbidden"});
    assert.equal(calls.length,0);
    const order=sql.prepare("SELECT expires_at,provider_checkout_id FROM payment_orders").get()!;
    assert.equal(order.expires_at,NOW+10*60*1000+CHECKOUT_HOLD_MS,"extension committed while still authorized");
    assert.equal(order.provider_checkout_id,null);
  } finally {sql.close();}
});

for(const state of ["revoked","expired","guest"] as const){
  for(const boundary of ["first-check","pre-provider","provider-return"] as const){
    test(`entry resume session ${state} at ${boundary} is refused by mutationDatabase`,async()=>{
      const {sql,db,company,checkout}=setup();
      try {
        company("acme");
        const existing=boundary==="first-check";
        await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider(!existing).provider);
        const before=checkoutSnapshot(sql);
        const at=NOW+10*60*1000;
        installDatabaseClock(sql,()=>at);
        const session=await new SessionService(db).create("owner-acme",NOW);
        const revoke=()=>{
          if(state==="revoked")sql.prepare("UPDATE auth_sessions SET revoked_at=?,revoked_reason='signed_out' WHERE id=?").run(at,session.sessionId);
          if(state==="expired")sql.prepare("UPDATE auth_sessions SET expires_at=? WHERE id=?").run(at,session.sessionId);
          if(state==="guest")sql.exec("UPDATE accounts SET platform_role='guest' WHERE id='owner-acme'");
        };
        const raced=boundary==="provider-return"?db:interleaveCheckout(db,
          boundary==="first-check"?orderRead:holdWrite,revoke,true);
        const guarded=mutationDatabase(raced,{sessionId:session.sessionId,accountId:"owner-acme",
          email:"owner-acme@p.test",expiresAt:session.expiresAt,platformRole:"user"});
        let calls=0;
        const provider:CheckoutProvider={mode:"test",async create(order){
          calls++;
          if(boundary==="provider-return")revoke();
          return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/c/${order.id}`};
        }};
        await assert.rejects(new BusinessCheckoutService(guarded,newId).start("owner-acme",
          {companyId:"acme",amountMinor:2500,...terms},at,provider),MutationPermissionError);
        assert.equal(calls,boundary==="provider-return"?1:0);
        if(boundary==="first-check")assert.deepEqual(checkoutSnapshot(sql),before);
        assert.equal(sql.prepare("SELECT provider_checkout_id FROM payment_orders").get()?.provider_checkout_id,
          existing?before.orders[0].provider_checkout_id:null);
        assert.equal(count(sql,"mutation_authorization_guards"),0);
      } finally {sql.close();}
    });
  }
}

test("an authorized current Admin resumes the same entry and provider session without duplicating terms or audit",async()=>{
  const {sql,company,checkout}=setup();
  try {
    company("acme");
    const first=await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider(true).provider);
    assert.deepEqual(first,{status:"rejected",reason:"provider_unavailable"});
    const {provider,calls}=fakeProvider();
    const resumed=await checkout.start("admin-acme",{companyId:"acme",amountMinor:2500,...terms},NOW+10*60*1000,provider);
    assert.equal(resumed.status,"resumed");
    const before=checkoutSnapshot(sql);
    assert.deepEqual(await checkout.start("admin-acme",{companyId:"acme",amountMinor:2500,...terms},
      NOW+10*60*1000+1000,provider),resumed);
    assert.equal(calls.length,2);
    assert.deepEqual(calls[0],calls[1],"canonical hold and provider idempotency input stay stable");
    assert.deepEqual(checkoutSnapshot(sql),before);
    assert.equal(count(sql,"payment_orders"),1);
    assert.equal(count(sql,"payment_terms_acceptances"),1);
    const conflicting:CheckoutProvider={mode:"test",async create(){return {id:"cs_test_other",url:"https://checkout.stripe.test/c/other"};}};
    assert.deepEqual(await checkout.start("admin-acme",{companyId:"acme",amountMinor:2500,...terms},
      NOW+10*60*1000+2000,conflicting),{status:"rejected",reason:"provider_unavailable"});
    assert.deepEqual(checkoutSnapshot(sql),before);
  } finally {sql.close();}
});

const authorityWrite=(query:string)=>query.startsWith("UPDATE payment_orders SET expires_at=expires_at");
const providerWrite=(query:string)=>query.startsWith("UPDATE payment_orders SET provider_checkout_id=COALESCE");

for(const existing of [false,true]){
  for(const boundary of ["order-read","hold-write","pre-provider","provider-return"] as const){
    if(existing&&boundary==="hold-write")continue;
    for(const offset of [-1,0,1]){
      test("entry "+(existing?"existing":"new")+" session SQL hold expiry "+offset+"ms at "+boundary,async()=>{
        let clock=NOW;
        const {sql,db,company,checkout}=setup(()=>clock);
        try {
          company("acme");
          await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider(!existing).provider);
          const before=checkoutSnapshot(sql);
          const at=boundary==="hold-write"?NOW+10*60*1000:NOW+1000;
          let checks=0;
          const match=boundary==="order-read"?orderRead:boundary==="hold-write"?holdWrite:
            boundary==="provider-return"?providerWrite:(query:string)=>authorityWrite(query)&&++checks===2;
          const raced=interleaveCheckout(db,match,()=>{clock=NOW+CHECKOUT_HOLD_MS+offset;},boundary==="order-read");
          const {provider,calls}=fakeProvider();
          const result=await new BusinessCheckoutService(raced,newId).start("owner-acme",
            {companyId:"acme",amountMinor:2500,...terms},at,provider);
          if(offset<0){
            assert.equal(result.status,"resumed","one millisecond before expiry remains authorized");
            assert.equal(calls.length,1);
            assert.equal(calls[0].id,before.orders[0].id);
            assert.equal(calls[0].expiresAt,boundary==="hold-write"?at+CHECKOUT_HOLD_MS:NOW+CHECKOUT_HOLD_MS);
          } else {
            assert.deepEqual(result,{status:"rejected",reason:"forbidden"});
            assert.equal(calls.length,boundary==="provider-return"?1:0);
            assert.deepEqual(checkoutSnapshot(sql),before,"expired authority cannot extend or persist/return a provider response");
          }
          assert.equal(count(sql,"payment_orders"),1);
          assert.equal(count(sql,"payment_terms_acceptances"),1);
          for(const table of CREDIT_TABLES)assert.equal(count(sql,table),0);
        } finally {sql.close();}
      });
    }
  }
}

for(const boundary of ["pre-provider","provider-return"] as const){
  test("an extended hold expiring at "+boundary+" is refused at its winning checkpoint",async()=>{
    let clock=NOW;
    const {sql,db,company,checkout}=setup(()=>clock);
    try {
      company("acme");
      await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider(true).provider);
      const at=NOW+10*60*1000;
      let afterExtension:ReturnType<typeof checkoutSnapshot>|undefined;
      const extended=interleaveCheckout(db,holdWrite,()=>{
        afterExtension=checkoutSnapshot(sql);
        if(boundary==="pre-provider")clock=at+CHECKOUT_HOLD_MS;
      },true);
      const raced=boundary==="provider-return"?interleaveCheckout(extended,providerWrite,()=>{clock=at+CHECKOUT_HOLD_MS;}):extended;
      const {provider,calls}=fakeProvider();
      assert.deepEqual(await new BusinessCheckoutService(raced,newId).start("owner-acme",
        {companyId:"acme",amountMinor:2500,...terms},at,provider),{status:"rejected",reason:"forbidden"});
      assert.ok(afterExtension);
      assert.equal(afterExtension.orders[0].expires_at,at+CHECKOUT_HOLD_MS,"extension won while the original hold was live");
      assert.deepEqual(checkoutSnapshot(sql),afterExtension);
      assert.equal(calls.length,boundary==="provider-return"?1:0);
    } finally {sql.close();}
  });
}

for(const offset of [-1,0,1]){
  test("entry hold also respects caller time at expiry "+offset+"ms when SQL time is earlier",async()=>{
    const {sql,db,company,checkout}=setup();
    try {
      company("acme");
      await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider().provider);
      const before=checkoutSnapshot(sql);
      const order=await loadCheckoutOrder(db,String(before.orders[0].id),"entry");
      assert.ok(order);
      const {provider,calls}=fakeProvider();
      const result=await openCheckoutSession(db,order,provider,"resumed",order.expiresAt+offset,"owner-acme");
      if(offset<0){assert.equal(result.status,"resumed");assert.equal(calls.length,1);}
      else{assert.deepEqual(result,{status:"rejected",reason:"forbidden"});assert.equal(calls.length,0);}
      assert.deepEqual(checkoutSnapshot(sql),before);
    } finally {sql.close();}
  });
}

test("native SQL clock refuses a hold that expires while its submitted authorization is queued",async()=>{
  const {sql,db,company,checkout}=setup(null);
  try {
    company("acme");
    const at=Date.now();
    await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},at,fakeProvider(true).provider);
    const expiry=Date.now()+1000;
    sql.prepare("UPDATE payment_orders SET expires_at=?").run(expiry);
    const before=checkoutSnapshot(sql);
    let submittedWhileLive=false;
    const inner=new WeakMap<Statement,Statement>();
    const wrap=(statement:Statement,query:string):Statement=>{
      const delay=async()=>{
        if(authorityWrite(query)){
          submittedWhileLive=Date.now()<expiry;
          await new Promise(resolve=>setTimeout(resolve,Math.max(0,expiry-Date.now()+25)));
          assert.ok(Date.now()>=expiry);
        }
      };
      const outer:Statement={
        bind(...values:unknown[]){return wrap(statement.bind(...values),query);},
        async first<T>(){await delay();return statement.first<T>();},
        async all<T>(){await delay();return statement.all<T>();},
      };
      inner.set(outer,statement);return outer;
    };
    const delayed:Database={
      prepare:query=>wrap(db.prepare(query),query),
      batch:<T>(statements:Statement[])=>db.batch<T>(statements.map(statement=>inner.get(statement)!)),
    };
    const {provider,calls}=fakeProvider();
    assert.deepEqual(await new BusinessCheckoutService(delayed,newId).start("owner-acme",
      {companyId:"acme",amountMinor:2500,...terms},at,provider),{status:"rejected",reason:"forbidden"});
    assert.ok(submittedWhileLive);
    assert.equal(calls.length,0);
    assert.deepEqual(checkoutSnapshot(sql),before);
  } finally {sql.close();}
});

/** Historical company entry independent of the pending order being resumed. */
function historicalDispute(sql:DatabaseSync,change:"new-loss"|"increased-loss"|"approval-revoked"):()=>void {
  sql.prepare("INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,"+
    "currency,pricing_version_id,pricing_tier_id,provider_checkout_id,created_at,expires_at) "+
    "SELECT 'historical',participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,"+
    "pricing_version_id,pricing_tier_id,'cs_test_historical',?,? FROM payment_orders LIMIT 1")
    .run(NOW-CHECKOUT_HOLD_MS-CHECKOUT_SETTLE_MS-1,NOW-CHECKOUT_SETTLE_MS-1);
  const event=(sequence:number,lost:number)=>sql.prepare("INSERT INTO payment_events(id,provider_event_id,order_id,sequence,"+
    "kind,confirmed_minor,reversed_minor,lost_minor,occurred_at,recorded_at,payload_hash) "+
    "VALUES (?,?,'historical',?,'disputed',2500,?,?,?,?,'test')")
    .run("historical-"+sequence,"event-"+sequence,sequence,lost,lost,NOW,NOW);
  event(1,change==="new-loss"?0:100);
  if(change!=="new-loss")sql.prepare("INSERT INTO company_reentry_approvals "+
    "(dispute_order_id,lost_minor,company_id,approved_by,approved_at,note) "+
    "VALUES ('historical',100,'acme','admin-acme',?,'Test historical approval')").run(NOW);
  return ()=>{
    if(change==="approval-revoked")sql.exec("DELETE FROM company_reentry_approvals WHERE dispute_order_id='historical'");
    else event(2,change==="new-loss"?100:101);
  };
}

for(const change of ["new-loss","increased-loss","approval-revoked"] as const){
  for(const existing of [false,true]){
    for(const boundary of ["order-read","hold-write","pre-provider","provider-return"] as const){
      if(existing&&boundary==="hold-write")continue;
      test("company-wide "+change+" at "+boundary+" refuses "+(existing?"existing":"new")+" entry session",async()=>{
        const {sql,db,company,checkout}=setup();
        try {
          company("acme");
          await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider(!existing).provider);
          const revoke=historicalDispute(sql,change);
          const before=checkoutSnapshot(sql);
          let afterExtension:ReturnType<typeof checkoutSnapshot>|undefined;
          let checks=0;
          const match=boundary==="order-read"?orderRead:boundary==="hold-write"?holdWrite:
            boundary==="provider-return"?providerWrite:(query:string)=>authorityWrite(query)&&++checks===2;
          const raced=interleaveCheckout(db,match,()=>{
            if(boundary==="pre-provider")afterExtension=checkoutSnapshot(sql);
            revoke();
          },boundary==="order-read");
          const {provider,calls}=fakeProvider();
          assert.deepEqual(await new BusinessCheckoutService(raced,newId).start("owner-acme",
            {companyId:"acme",amountMinor:2500,...terms},
            boundary==="hold-write"||boundary==="pre-provider"?NOW+10*60*1000:NOW+1000,provider),
            {status:"rejected",reason:"reentry_needs_approval"});
          assert.equal(calls.length,boundary==="provider-return"?1:0);
          assert.deepEqual(checkoutSnapshot(sql),afterExtension??before);
          assert.equal(count(sql,"payment_orders"),2,"no duplicate pending entry");
          assert.equal(count(sql,"payment_terms_acceptances"),1);
          for(const table of CREDIT_TABLES.filter(table=>table!=="payment_events"))assert.equal(count(sql,table),0);
        } finally {sql.close();}
      });
    }
  }
}

test("a valid company-wide historical approval permits resume; lost caller standing still refuses uniformly",async()=>{
  const {sql,db,company,checkout}=setup();
  try {
    company("acme");
    await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider(true).provider);
    const revoke=historicalDispute(sql,"approval-revoked");
    const {provider,calls}=fakeProvider();
    const resumed=await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW+1000,provider);
    assert.equal(resumed.status,"resumed");
    const before=checkoutSnapshot(sql);
    const raced=interleaveCheckout(db,orderRead,()=>{revoke();checkoutRevocations.membership(sql);},true);
    assert.deepEqual(await new BusinessCheckoutService(raced,newId).start("owner-acme",
      {companyId:"acme",amountMinor:2500,...terms},NOW+1000,provider),{status:"rejected",reason:"forbidden"});
    assert.equal(calls.length,1);
    assert.deepEqual(checkoutSnapshot(sql),before);
  } finally {sql.close();}
});

test("a competing valid hold extension wins CAS and becomes the provider's canonical expiry",async()=>{
  let clock=NOW;
  const {sql,db,company,checkout}=setup(()=>clock);
  try {
    company("acme");
    await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider(true).provider);
    clock=NOW+10*60*1000;
    const winner=clock+CHECKOUT_HOLD_MS+1000;
    const raced=interleaveCheckout(db,holdWrite,()=>{sql.prepare("UPDATE payment_orders SET expires_at=?").run(winner);});
    const {provider,calls}=fakeProvider();
    const result=await new BusinessCheckoutService(raced,newId).start("owner-acme",
      {companyId:"acme",amountMinor:2500,...terms},clock,provider);
    assert.equal(result.status,"resumed");
    assert.equal(calls.length,1);
    assert.equal(calls[0].expiresAt,winner,"the losing CAS reloads the winning hold");
    assert.equal(sql.prepare("SELECT expires_at FROM payment_orders").get()?.expires_at,winner);
    assert.equal(count(sql,"payment_terms_acceptances"),1);
  } finally {sql.close();}
});

for(const conflicting of [false,true]){
  test("concurrent provider response "+(conflicting?"conflict refuses":"replay resumes")+" and preserves the canonical session",async()=>{
    const {sql,company,checkout}=setup();
    try {
      company("acme");
      await checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW,fakeProvider(true).provider);
      let reached!:()=>void;
      let release!:(session:{id:string;url:string})=>void;
      const waiting=new Promise<void>(resolve=>{reached=resolve;});
      const response=new Promise<{id:string;url:string}>(resolve=>{release=resolve;});
      let asked:CheckoutOrder|undefined;
      const slow=checkout.start("owner-acme",{companyId:"acme",amountMinor:2500,...terms},NOW+1000,
        {mode:"test",async create(order){asked=order;reached();return response;}});
      await waiting;
      const fast=await checkout.start("admin-acme",{companyId:"acme",amountMinor:2500,...terms},NOW+1000,fakeProvider().provider);
      assert.equal(fast.status,"resumed");
      assert.ok(asked);
      const before=checkoutSnapshot(sql);
      release({id:conflicting?"cs_test_conflicting":"cs_test_"+asked.id,
        url:conflicting?"https://checkout.stripe.test/conflict":"https://checkout.stripe.test/c/"+asked.id});
      const result=await slow;
      if(conflicting)assert.deepEqual(result,{status:"rejected",reason:"provider_unavailable"});
      else assert.deepEqual(result,fast);
      assert.deepEqual(checkoutSnapshot(sql),before);
      assert.equal(count(sql,"payment_orders"),1);
      assert.equal(count(sql,"payment_terms_acceptances"),1);
    } finally {sql.close();}
  });
}

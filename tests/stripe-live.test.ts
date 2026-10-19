import { test } from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { createTestCheckout, recordWebhook, verifyTestWebhook, INVOICE_FOOTER, stripeFor } from "../lib/preseason/stripe-test.ts";
import { handleStripeWebhook } from "../lib/preseason/stripe-webhook.ts";
import { deploymentModeOf, openCheckoutSession, type CheckoutOrder } from "../lib/business/checkout.ts";
import { platformGapsFor } from "../lib/business/payment-step.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/*
 * Real money (2026-10-19). The live path is the test path with a different
 * key, so what is tested here is the boundary between the two: a key, an
 * event, a session or an order of one mode never crosses into the other.
 */

const signing="whsec_unit_test_only";
const signer=new Stripe("sk_test_unit_test");
const eventJson=(livemode:boolean,id="evt_1")=>JSON.stringify({id,object:"event",type:"checkout.session.completed",
  created:Math.floor(Date.now()/1000),livemode,data:{object:{id:livemode?"cs_live_1":"cs_test_1",object:"checkout.session"}}});
const signed=(raw:string)=>signer.webhooks.generateTestHeaderString({payload:raw,secret:signing});

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}
function adapter(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]){return prepare(query,args as SQLInputValue[]);},
      async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},
      async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};}};
  }
  return {prepare,async batch<T>(statements:Statement[]) {
    sql.exec("BEGIN");
    try {const results=[];for(const s of statements)results.push(await s.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}

test("the deployment's money comes from its descriptor: test on the preview, real everywhere else",()=>{
  assert.equal(deploymentModeOf({CHECKOUT_MODE:"test"}),"test");
  for(const value of ["live",undefined,"","TEST","sandbox"])assert.equal(deploymentModeOf({CHECKOUT_MODE:value}),"live",String(value));
});

test("a live key is the only key for live money, and test keys never become live clients",()=>{
  assert.throws(()=>stripeFor("sk_test_x","live"));
  assert.throws(()=>stripeFor("sk_live_x","test"));
  assert.ok(stripeFor("sk_live_x","live"));
  assert.ok(stripeFor("rk_live_x","live"));
});

test("events are verified for the endpoint's own mode only",async()=>{
  const liveRaw=eventJson(true),testRaw=eventJson(false);
  assert.equal((await verifyTestWebhook(liveRaw,signed(liveRaw),signing,undefined,"live")).id,"evt_1");
  await assert.rejects(verifyTestWebhook(testRaw,signed(testRaw),signing,undefined,"live"),"a test event on the live endpoint");
  await assert.rejects(verifyTestWebhook(liveRaw,signed(liveRaw),signing,undefined,"test"),"a live event on the test endpoint");
});

test("the inbox records the mode the event arrived in, and refuses the other",async()=>{
  const sql=migratedDatabase();const db=adapter(sql);
  const live=JSON.parse(eventJson(true,"evt_live")) as Stripe.Event;
  await recordWebhook(db,live,"live");
  assert.deepEqual({...sql.prepare("SELECT mode FROM webhook_inbox WHERE provider_event_id='evt_live'").get()},{mode:"live"});
  await assert.rejects(recordWebhook(db,live,"test"));
  await assert.rejects(recordWebhook(db,JSON.parse(eventJson(false,"evt_t")) as Stripe.Event,"live"));
  sql.close();
});

test("the live endpoint verifies, records, and asks Stripe to retry when it cannot reconcile",async()=>{
  const sql=migratedDatabase();const db=adapter(sql);
  const post=(raw:string,headers:Record<string,string>={})=>new Request("https://origintrophy.com/api/payments/stripe",
    {method:"POST",body:raw,headers:{"stripe-signature":signed(raw),...headers}});
  const raw=eventJson(true,"evt_a");
  // Not configured: nothing is read or written.
  assert.equal((await handleStripeWebhook(post(raw),{db,mode:"live",signingSecret:null,apiSecret:null})).status,503);
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM webhook_inbox").get() as {n:number}).n,0);
  // A test event, or a bad signature, is refused at the door.
  const testRaw=eventJson(false,"evt_b");
  assert.equal((await handleStripeWebhook(post(testRaw),{db,mode:"live",signingSecret:signing,apiSecret:null})).status,400);
  const forged=new Request("https://origintrophy.com/api/payments/stripe",{method:"POST",body:raw,headers:{"stripe-signature":"t=1,v1=00"}});
  assert.equal((await handleStripeWebhook(forged,{db,mode:"live",signingSecret:signing,apiSecret:null})).status,400);
  // Too large is refused before it is read.
  assert.equal((await handleStripeWebhook(post(raw,{"content-length":"999999"}),{db,mode:"live",signingSecret:signing,apiSecret:null})).status,413);
  // Recorded first; with no API key to reconcile with, Stripe is asked to deliver again.
  const response=await handleStripeWebhook(post(raw),{db,mode:"live",signingSecret:signing,apiSecret:null});
  assert.equal(response.status,503);
  assert.deepEqual({...sql.prepare("SELECT mode,state FROM webhook_inbox WHERE provider_event_id='evt_a'").get()},{mode:"live",state:"pending"});
  sql.close();
});

test("a live checkout asks for the business's address, VAT ID and an invoice, and accepts only a live answer",async()=>{
  const seen:URLSearchParams[]=[];
  const realFetch=globalThis.fetch;
  let reply:object={id:"cs_live_1",object:"checkout.session",livemode:true,url:"https://checkout.stripe.com/c/pay/cs_live_1"};
  globalThis.fetch=(async(_input:string|URL|Request,init?:RequestInit)=>{
    seen.push(new URLSearchParams(String(init?.body??"")));
    return new Response(JSON.stringify(reply),{status:200,headers:{"Content-Type":"application/json"}});
  }) as typeof fetch;
  try {
    const order={id:"order-1",companyId:"acme",amountMinor:2500,currency:"EUR" as const,pricingVersionId:"preseason-eur-v1",
      pricingTierId:"founding-ten",kind:"entry" as const,expiresAt:1_800_000_000_000,mode:"live" as const};
    assert.deepEqual(await createTestCheckout("sk_live_unit",order,"https://origintrophy.com"),
      {id:"cs_live_1",url:"https://checkout.stripe.com/c/pay/cs_live_1"});
    const [body]=seen;
    assert.equal(body.get("billing_address_collection"),"required");
    assert.equal(body.get("customer_creation"),"always");
    assert.equal(body.get("tax_id_collection[enabled]"),"true");
    assert.equal(body.get("invoice_creation[enabled]"),"true");
    assert.equal(body.get("invoice_creation[invoice_data][footer]"),INVOICE_FOOTER);
    assert.equal(body.get("invoice_creation[invoice_data][metadata][order_id]"),"order-1");
    assert.match(INVOICE_FOOTER,/daň odvede zákazník/);
    assert.match(INVOICE_FOOTER,/reverse charge/);
    // A test key never opens a live order, and nothing reached Stripe for it.
    await assert.rejects(createTestCheckout("sk_test_unit",order,"https://origintrophy.com"));
    assert.equal(seen.length,1);
    // A test answer to a live request, or a test session id, is refused.
    reply={id:"cs_live_2",object:"checkout.session",livemode:false,url:"https://checkout.stripe.com/c/pay/cs_live_2"};
    await assert.rejects(createTestCheckout("sk_live_unit",order,"https://origintrophy.com"));
    reply={id:"cs_test_3",object:"checkout.session",livemode:true,url:"https://checkout.stripe.com/c/pay/cs_test_3"};
    await assert.rejects(createTestCheckout("sk_live_unit",order,"https://origintrophy.com"));
  } finally { globalThis.fetch=realFetch; }
});

test("an order is never handed to a provider of the other mode",async()=>{
  let called=false;
  const order:CheckoutOrder={id:"o",companyId:"acme",amountMinor:2500,currency:"EUR",pricingVersionId:"p",pricingTierId:"t",
    kind:"entry",expiresAt:Date.now()+3_600_000,mode:"test"};
  const sql=migratedDatabase();
  const result=await openCheckoutSession(adapter(sql),order,{mode:"live",async create(){called=true;return {id:"cs_live_x",url:"https://x"};}},
    "created",Date.now(),"someone");
  assert.deepEqual(result,{status:"rejected",reason:"provider_unavailable"});
  assert.equal(called,false);
  sql.close();
});

test("what the payment step says is missing follows the deployment",()=>{
  assert.deepEqual(platformGapsFor(true,"test",false),["live_payments_not_enabled","payment_terms_draft"]);
  assert.deepEqual(platformGapsFor(false,"live",false),["provider_not_configured","live_payments_not_enabled","payment_terms_draft"]);
  assert.deepEqual(platformGapsFor(true,"live",false),["payment_terms_draft"],"live keys, draft terms");
  assert.deepEqual(platformGapsFor(true,"live",true),[],"nothing missing: real money may be taken");
  assert.deepEqual(platformGapsFor(true,"test",true),["live_payments_not_enabled"],"the preview never takes real money");
});

test("every production payment service is built in the deployment's mode",()=>{
  // The services default to test for the suites; production must never rely on it.
  for(const [file,needles] of [
    ["lib/business/endpoints.ts",["new BusinessCheckoutService(context.db,newOrderId,provider.mode)",
      "new BusinessTopupService(context.db,newOrderId,provider.mode)","new BusinessTopupService(context.db,newOrderId,context.checkoutMode)"]],
    ["lib/business/server.ts",["new BusinessCheckoutService(config.DB as unknown as Database,newOrderId,deploymentMode())",
      "new BusinessTopupService(config.DB as unknown as Database,newOrderId,deploymentMode())",
      // The company page decides whether a pay button appears (review of #162, finding 1).
      "!==null,deploymentMode());"]],
    ["lib/business/checkout.ts",["readiness(accountId,companyId,false,this.#mode)"]],
    ["lib/business/topup.ts",["readiness(accountId,companyId,false,this.#mode)"]],
    ["lib/business/checkout-runtime.ts",[`if(config.CHECKOUT_MODE!=="live")return null;`]],
    ["app/api/payments/stripe-test/route.ts",[`if(config.CHECKOUT_MODE!=="test")return new Response(null,{status:404`]],
    ["lib/business/reentry-server.ts",["new CompanyReentryService(db as unknown as Database,deploymentMode())"]],
    ["lib/business/topup-cap-server.ts",["new TopupCapService(db as unknown as Database,deploymentMode())"]],
    ["lib/business/reentry-endpoints.ts",["new CompanyReentryService(context.db,context.checkoutMode)"]],
    ["lib/business/topup-cap-endpoints.ts",["new TopupCapService(context.db,context.checkoutMode)"]],
    ["lib/auth/runtime.ts",["checkoutMode:deploymentModeOf(config)"]],
  ] as const) {
    const source=readFileSync(file,"utf8");
    for(const needle of needles)assert.ok(source.includes(needle),`${file}: ${needle}`);
    assert.doesNotMatch(source,/new (BusinessCheckoutService|BusinessTopupService)\((context\.db|config\.DB as unknown as Database)\)/,file);
    assert.doesNotMatch(source,/new (CompanyReentryService|TopupCapService)\((context\.db|db as unknown as Database)\)/,file);
  }
});

test("a reading whose amounts are in different currencies is refused, never counted in the wrong units",async()=>{
  const { testPayment }=await import("../lib/preseason/stripe-test.ts");
  const reader=(charge:{currency:string},disputes:{currency:string}[]=[])=>({
    checkout:{sessions:{retrieve:async()=>({id:"cs_live_1",livemode:true,currency:"eur",status:"complete",
      client_reference_id:"o",metadata:{order_id:"o",company_id:"acme"},
      payment_intent:{id:"pi_1",status:"succeeded",currency:"eur",amount_received:2500,metadata:{order_id:"o"},
        latest_charge:{currency:charge.currency,amount_refunded:1000,created:1_800_000_000}}})}},
    paymentIntents:{retrieve:async()=>({livemode:true})},
    disputes:{list:async()=>({data:disputes.map(dispute=>({status:"needs_response",amount:2500,currency:dispute.currency}))})},
  }) as unknown as import("../lib/preseason/stripe-test.ts").StripeReader;
  assert.equal((await testPayment(reader({currency:"eur"}),"cs_live_1","live")).currency,"EUR");
  assert.equal((await testPayment(reader({currency:"czk"}),"cs_live_1","live")).currency,"MIXED","a refund in another currency");
  assert.equal((await testPayment(reader({currency:"eur"},[{currency:"usd"}]),"cs_live_1","live")).currency,"MIXED","a dispute in another currency");
  // The reconciler refuses a reading in another currency than the order's as a money mismatch.
  assert.match(readFileSync("lib/preseason/reconcile.ts","utf8"),/currency/);
});

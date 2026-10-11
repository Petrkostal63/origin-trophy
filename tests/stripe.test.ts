import { test } from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { createTestCheckout, disputeStatus, verifyTestWebhook,testStripe } from "../lib/preseason/stripe-test.ts";
const secret="whsec_unit_test_only";
const stripe=new Stripe("sk_test_unit_test");
function fixture(livemode=false) {
 return JSON.stringify({id:"evt_fixture",object:"event",type:"checkout.session.completed",created:Math.floor(Date.now()/1000),livemode,data:{object:{id:"cs_test_fixture",object:"checkout.session"}}});
}
test("raw signed test event accepted; altered body, expired signature and live events rejected",async()=>{
 const raw=fixture();const header=stripe.webhooks.generateTestHeaderString({payload:raw,secret});
 assert.equal((await verifyTestWebhook(raw,header,secret)).id,"evt_fixture");
 await assert.rejects(verifyTestWebhook(raw+" ",header,secret));
 const expired=stripe.webhooks.generateTestHeaderString({payload:raw,secret,timestamp:1});
 await assert.rejects(verifyTestWebhook(raw,expired,secret));
 const live=fixture(true);const liveHeader=stripe.webhooks.generateTestHeaderString({payload:live,secret});
 await assert.rejects(verifyTestWebhook(live,liveHeader,secret));
 assert.throws(()=>testStripe("sk_live_not_allowed"));
});

test("the checkout asks Stripe for exactly the order, in test mode, and refuses anything live",async()=>{
  const seen:{url:URL;headers:Headers;body:URLSearchParams}[]=[];
  const realFetch=globalThis.fetch;
  let reply:object={id:"cs_test_1",object:"checkout.session",livemode:false,url:"https://checkout.stripe.com/c/pay/cs_test_1"};
  globalThis.fetch=(async(input:string|URL|Request,init?:RequestInit)=>{
    seen.push({url:new URL(String(input instanceof Request?input.url:input)),headers:new Headers(init?.headers),body:new URLSearchParams(String(init?.body??""))});
    return new Response(JSON.stringify(reply),{status:200,headers:{"Content-Type":"application/json"}});
  }) as typeof fetch;
  try {
    const order={id:"order-1",companyId:"acme",amountMinor:2500,currency:"EUR" as const,pricingVersionId:"preseason-eur-v1",
      pricingTierId:"founding-ten",kind:"entry" as const,expiresAt:1_800_000_000_000};
    assert.deepEqual(await createTestCheckout("sk_test_unit",order,"https://origintrophy.com"),
      {id:"cs_test_1",url:"https://checkout.stripe.com/c/pay/cs_test_1"});
    assert.equal(seen.length,1);
    const [call]=seen;
    assert.equal(call.url.hostname,"api.stripe.com");
    assert.equal(call.url.pathname,"/v1/checkout/sessions");
    assert.equal(call.headers.get("idempotency-key"),"checkout:order-1:1800000000000");
    assert.equal(call.body.get("mode"),"payment");
    assert.equal(call.body.get("line_items[0][price_data][currency]"),"eur");
    assert.equal(call.body.get("line_items[0][price_data][unit_amount]"),"2500");
    assert.equal(call.body.get("expires_at"),"1800000000");
    assert.equal(call.body.get("client_reference_id"),"order-1");
    assert.equal(call.body.get("metadata[order_id]"),"order-1");
    assert.equal(call.body.get("payment_intent_data[metadata][order_id]"),"order-1");
    assert.equal(call.body.get("success_url"),"https://origintrophy.com/join/business?payment=processing");
    // Live keys, restricted keys and a non-HTTPS origin never reach Stripe.
    for(const [secret,origin] of [["sk_live_unit","https://origintrophy.com"],["rk_test_unit","https://origintrophy.com"],["sk_test_unit","http://origintrophy.com"]])
      await assert.rejects(createTestCheckout(secret,order,origin),`${secret} ${origin}`);
    assert.equal(seen.length,1);
    // A live answer, or one that is not a test session, is refused.
    reply={id:"cs_test_2",object:"checkout.session",livemode:true,url:"https://checkout.stripe.com/c/pay/cs_test_2"};
    await assert.rejects(createTestCheckout("sk_test_unit",order,"https://origintrophy.com"));
    reply={id:"cs_live_3",object:"checkout.session",livemode:false,url:"https://checkout.stripe.com/c/pay/cs_live_3"};
    await assert.rejects(createTestCheckout("sk_test_unit",order,"https://origintrophy.com"));
  } finally { globalThis.fetch=realFetch; }
});
test("dispute statuses map as pinned: unknown ones fail closed as open",()=>{
 for(const [status,expected] of [["won","won"],["lost","lost"],["warning_needs_response","inquiry"],["warning_under_review","inquiry"],
  ["warning_closed","inquiry"],["needs_response","open"],["under_review","open"],["something_new","open"],["","open"]] as const)
  assert.equal(disputeStatus(status),expected,status);
});

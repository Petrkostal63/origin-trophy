import { test } from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { verifyTestWebhook,testStripe } from "../lib/preseason/stripe-test.ts";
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

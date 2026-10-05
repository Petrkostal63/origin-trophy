import Stripe from "stripe";
import type { Database } from "./repository.ts";

export function testStripe(secret:string) {
  if(!secret.startsWith("sk_test_"))throw new Error("Only Stripe test credentials are enabled");
  return new Stripe(secret,{httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:2});
}
export async function verifyTestWebhook(raw:string,signature:string,secret:string,nowSeconds?:number) {
  if(!secret.startsWith("whsec_"))throw new Error("Webhook endpoint secret is missing");
  // No API key/network is needed for the SDK's signature verifier.
  const stripe=new Stripe("sk_test_signature_verifier",{httpClient:Stripe.createFetchHttpClient()});
  const event=await stripe.webhooks.constructEventAsync(raw,signature,secret,300,Stripe.createSubtleCryptoProvider(),nowSeconds);
  if(event.livemode)throw new Error("Live payment events are not enabled");
  return event;
}
export async function recordWebhook(db:Database,event:Stripe.Event) {
  if(event.livemode)throw new Error("Live inbox events are disabled");
  const object=event.data.object as {id?:string};
  if(!object.id)throw new Error("Missing provider object ID");
  // Stripe may expand delivery fields differently on retries. Hash canonical identity,
  // not the raw transport envelope; reconciliation fetches current provider state.
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify([event.id,event.type,object.id,event.created,event.livemode])));
  const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO webhook_inbox (provider_event_id,type,object_id,mode,payload_hash,created_at,received_at,state) VALUES (?,?,?,'test',?,?,?,'pending')")
      .bind(event.id,event.type,object.id,hash,event.created,Date.now()),
  ]);
  const stored=await db.prepare("SELECT payload_hash FROM webhook_inbox WHERE provider_event_id=?").bind(event.id).first<{payload_hash:string}>();
  if(stored?.payload_hash!==hash)throw new Error("Conflicting event identity");
}
export async function createTestCheckout(secret:string,order:{id:string;companyId:string;amountMinor:number;currency:"EUR";pricingVersionId:string;pricingTierId:string;kind:"entry"|"topup";expiresAt:number},origin:string) {
  if(!Number.isSafeInteger(order.amountMinor)||order.amountMinor<=0)throw new Error("Invalid checkout amount");
  const url=new URL(origin);
  if(url.protocol!=="https:"||url.username||url.password||url.pathname!=="/")throw new Error("Configured HTTPS origin required");
  const stripe=testStripe(secret);
  const session=await stripe.checkout.sessions.create({
    mode:"payment",client_reference_id:order.id,payment_method_types:["card"],
    line_items:[{quantity:1,price_data:{currency:"eur",unit_amount:order.amountMinor,
      product_data:{name:order.kind==="entry"?"Origin Trophy pre-season support":"Origin Trophy support top-up",
        description:"Sponsored visibility only. Higher eligible support gives a higher sponsored position. No Games result or Trophy is purchased."}}}],
    metadata:{order_id:order.id,company_id:order.companyId,pricing_version:order.pricingVersionId,pricing_tier:order.pricingTierId},
    payment_intent_data:{metadata:{order_id:order.id}},
    // The company's own Business page. Coming back here confirms nothing: only the
    // verified webhook does (P0.5 reconciliation).
    success_url:url.origin+"/join/business?payment=processing",cancel_url:url.origin+"/join/business?payment=cancelled",
    expires_at:Math.floor(order.expiresAt/1000),
  // One session per order and hold: a retry for the same hold returns the same
  // session; a hold extended after a failed attempt asks anew.
  },{idempotencyKey:`checkout:${order.id}:${order.expiresAt}`});
  if(session.livemode||!session.url||!session.id.startsWith("cs_test_"))throw new Error("Unexpected checkout response");
  return {id:session.id,url:session.url};
}

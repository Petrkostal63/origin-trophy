import Stripe from "stripe";
import type { Database } from "./repository.ts";
import { PaymentReconciler, ReconcileError, type ProviderPayment, type ReconcileOutcome } from "./reconcile.ts";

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

/** What reconciliation reads from Stripe: the parts of the SDK it uses, so tests can stand in for it. */
export type StripeReader={
  checkout:{sessions:{retrieve(id:string,params?:{expand?:string[]}):Promise<Stripe.Checkout.Session>}};
  paymentIntents:{retrieve(id:string):Promise<Stripe.PaymentIntent>};
  disputes:{list(params:{payment_intent:string;limit:number}):Promise<{data:Stripe.Dispute[]}>};
};

/** The test events that can change what an order's payment is; every other one is recorded and left. */
export const TEST_PAYMENT_EVENTS:ReadonlySet<string>=new Set([
  "checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired",
  "charge.refunded","charge.refund.updated","refund.created","refund.updated","refund.failed",
  "charge.dispute.created","charge.dispute.updated","charge.dispute.closed","charge.dispute.funds_withdrawn","charge.dispute.funds_reinstated",
]);

const intentId=(value:unknown)=>typeof value==="string"?value:(value as {id?:unknown}|null)?.id;

/** A refusal asking again will not change (a 4xx other than 429) is an operator's question; anything else is transient. */
async function stripeRead<T>(read:()=>Promise<T>):Promise<T> {
  try { return await read(); }
  catch(error) {
    const status=(error as {statusCode?:unknown}|null)?.statusCode;
    if(typeof status==="number"&&status>=400&&status<500&&status!==429)throw new ReconcileError("provider_rejected");
    throw error;
  }
}

/**
 * The order a verified test event is about, from Stripe's own objects: the
 * Checkout Session's metadata, or - for a charge, refund or dispute - its
 * PaymentIntent's. Null when the event names no order of ours.
 */
export async function testEventOrder(stripe:StripeReader,event:Stripe.Event):Promise<string|null> {
  const object=event.data.object as {object?:string;metadata?:Record<string,string>|null;client_reference_id?:string|null;payment_intent?:unknown};
  if(object.object==="checkout.session")return object.metadata?.order_id??object.client_reference_id??null;
  if(object.object!=="charge"&&object.object!=="refund"&&object.object!=="dispute")return null;
  const id=intentId(object.payment_intent);
  if(typeof id!=="string")return null;
  const intent=await stripeRead(()=>stripe.paymentIntents.retrieve(id));
  if(intent.livemode)throw new Error("Live payment state is not enabled");
  return intent.metadata?.order_id??null;
}

/**
 * An inquiry moves no money; anything else not yet won or lost is open, and takes the money back while it lasts.
 * Unknown statuses fail closed: treated as open, so the money is taken back from rank credit
 * while the founding place is kept, until Stripe says won or lost.
 */
export const disputeStatus=(status:string):ProviderPayment["disputes"][number]["status"]=>
  status==="won"?"won":status==="lost"?"lost":status.startsWith("warning_")?"inquiry":"open";

/** One order's payment as Stripe holds it now, read by its Checkout Session. */
export async function testPayment(stripe:StripeReader,checkoutId:string):Promise<ProviderPayment> {
  const session=await stripeRead(()=>stripe.checkout.sessions.retrieve(checkoutId,{expand:["payment_intent.latest_charge"]}));
  if(session.livemode)throw new Error("Live payment state is not enabled");
  const intent=session.payment_intent&&typeof session.payment_intent==="object"?session.payment_intent:null;
  const charge=intent?.latest_charge&&typeof intent.latest_charge==="object"?intent.latest_charge:null;
  const paid=intent?.status==="succeeded";
  const disputes=intent?(await stripeRead(()=>stripe.disputes.list({payment_intent:intent.id,limit:100}))).data:[];
  // Our sessions name the order three times - metadata, client reference and
  // the PaymentIntent's metadata - and the company once. A session that does
  // not, such as a payment link with a typed reference, names no order.
  const names=[session.metadata?.order_id,session.client_reference_id,...(intent?[intent.metadata?.order_id]:[])];
  const orderId=names.every(name=>typeof name==="string"&&name===names[0])?names[0] as string:null;
  return {orderId,companyId:session.metadata?.company_id??null,checkoutId:session.id,currency:(session.currency??"").toUpperCase(),
    receivedMinor:paid?intent.amount_received:0,refundedMinor:charge?.amount_refunded??0,
    disputes:disputes.map(dispute=>({status:disputeStatus(dispute.status),amountMinor:dispute.amount})),
    paidAt:paid&&charge?charge.created*1000:null,closed:session.status==="expired"};
}

export type TestEventOutcome=ReconcileOutcome|"ignored"|"failed";

/**
 * Reconciles one verified, recorded test event: the order it names is
 * brought up to what Stripe holds now, and the inbox row says how that went.
 * "failed" means the provider and our records disagree and an operator must
 * look (audited); a thrown error is transient, and Stripe should deliver the
 * event again.
 */
export async function reconcileTestEvent(db:Database,stripe:StripeReader,event:Stripe.Event,now:number,
  newId:()=>string=()=>crypto.randomUUID()):Promise<TestEventOutcome> {
  if(event.livemode)throw new Error("Live payment events are not enabled");
  const mark=(state:"processed"|"ignored"|"failed")=>db.prepare("UPDATE webhook_inbox SET state=? WHERE provider_event_id=?").bind(state,event.id).all();
  const orderId=TEST_PAYMENT_EVENTS.has(event.type)?await testEventOrder(stripe,event):null;
  if(!orderId){ await mark("ignored"); return "ignored"; }
  try {
    const object=event.data.object as {object?:string;id?:string};
    const checkoutId=object.object==="checkout.session"&&typeof object.id==="string"?object.id:null;
    const outcome=await new PaymentReconciler(db,newId).reconcile({providerEventId:event.id,orderId,mode:"test",observedAt:event.created*1000,now,checkoutId},
      order=>testPayment(stripe,order.providerCheckoutId));
    await mark("processed");
    return outcome;
  } catch(error) {
    if(!(error instanceof ReconcileError)){
      const {type,code,statusCode}=(error??{}) as {type?:unknown;code?:unknown;statusCode?:unknown};
      console.error("stripe_test_reconcile_error",JSON.stringify({type,code,statusCode}));
      throw error;
    }
    await db.batch([
      db.prepare("UPDATE webhook_inbox SET state='failed' WHERE provider_event_id=?").bind(event.id),
      db.prepare("INSERT OR IGNORE INTO audit_events (id, actor_id, action, target_id, details_json, created_at) VALUES (?, NULL, 'payment.reconcile_failed', ?, ?, ?)")
        .bind(`reconcile-failed:${event.id}`,orderId,JSON.stringify({providerEventId:event.id,type:event.type,reason:error.reason}),now),
    ]);
    return "failed";
  }
}

import Stripe from "stripe";
import type { Database } from "./repository.ts";
import { PaymentReconciler, ReconcileError, type ProviderPayment, type ReconcileOutcome } from "./reconcile.ts";
import { recordRankEvents } from "./rank-events.ts";
import type { CheckoutMode } from "../business/checkout.ts";

/*
 * Stripe, in one mode at a time. Every function here takes the mode its caller
 * is working in and refuses anything of the other: a test key never opens a
 * live session, a live event is never recorded as a test one, and Stripe's own
 * livemode flag on every answer must agree. The "test" defaults keep the test
 * suites short; production passes the deployment's mode explicitly.
 */

/** Which secrets belong to which mode. Restricted keys are accepted for live only. */
const KEY_PREFIXES:Record<CheckoutMode,readonly string[]>={test:["sk_test_"],live:["sk_live_","rk_live_"]};
export const keyFitsMode=(secret:string,mode:CheckoutMode)=>KEY_PREFIXES[mode].some(prefix=>secret.startsWith(prefix));
const live=(mode:CheckoutMode)=>mode==="live";

export function stripeFor(secret:string,mode:CheckoutMode) {
  if(!keyFitsMode(secret,mode))throw new Error(`Only Stripe ${mode} credentials are enabled here`);
  return new Stripe(secret,{httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:2});
}
export const testStripe=(secret:string)=>stripeFor(secret,"test");

export async function verifyTestWebhook(raw:string,signature:string,secret:string,nowSeconds?:number,mode:CheckoutMode="test") {
  if(!secret.startsWith("whsec_"))throw new Error("Webhook endpoint secret is missing");
  // No API key/network is needed for the SDK's signature verifier.
  const stripe=new Stripe("sk_test_signature_verifier",{httpClient:Stripe.createFetchHttpClient()});
  const event=await stripe.webhooks.constructEventAsync(raw,signature,secret,300,Stripe.createSubtleCryptoProvider(),nowSeconds);
  if(event.livemode!==live(mode))throw new Error("Payment event of the other mode");
  return event;
}
export async function recordWebhook(db:Database,event:Stripe.Event,mode:CheckoutMode="test") {
  if(event.livemode!==live(mode))throw new Error("Inbox event of the other mode");
  const object=event.data.object as {id?:string};
  if(!object.id)throw new Error("Missing provider object ID");
  // Stripe may expand delivery fields differently on retries. Hash canonical identity,
  // not the raw transport envelope; reconciliation fetches current provider state.
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify([event.id,event.type,object.id,event.created,event.livemode])));
  const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO webhook_inbox (provider_event_id,type,object_id,mode,payload_hash,created_at,received_at,state) VALUES (?,?,?,?,?,?,?,'pending')")
      .bind(event.id,event.type,object.id,mode,hash,event.created,Date.now()),
  ]);
  const stored=await db.prepare("SELECT payload_hash FROM webhook_inbox WHERE provider_event_id=?").bind(event.id).first<{payload_hash:string}>();
  if(stored?.payload_hash!==hash)throw new Error("Conflicting event identity");
}
/**
 * What every invoice says about VAT (founder, 19 October 2026). The seller is
 * not a VAT payer in Czechia; a business customer elsewhere in the EU accounts
 * for the VAT itself under the reverse charge, which is what an identified
 * person must state. Stripe adds the seller's own details and DIČ from the
 * account settings, and the customer's VAT ID from the checkout. To be
 * confirmed by the founder's accountant; a change of VAT status changes this.
 */
export const INVOICE_FOOTER=
  "Neplátce DPH v ČR. Odběratel z jiného členského státu EU: daň odvede zákazník (čl. 196 směrnice 2006/112/ES). "+
  "Not registered for VAT in Czechia. EU business customers: reverse charge, VAT to be accounted for by the recipient (Art. 196, Directive 2006/112/EC).";

/** An individual's receipt: a consumer, so no reverse-charge wording. */
export const PERSON_INVOICE_FOOTER="Neplátce DPH v ČR. Not registered for VAT in Czechia.";

export async function createTestCheckout(secret:string,order:{id:string;companyId:string|null;amountMinor:number;currency:"EUR";pricingVersionId:string;pricingTierId:string;kind:"entry"|"topup";expiresAt:number;mode?:CheckoutMode;
  /** An individual's order (lib/people/checkout.ts): no company, a consumer receipt, back to the People page. */
  person?:boolean},origin:string) {
  if(!Number.isSafeInteger(order.amountMinor)||order.amountMinor<=0)throw new Error("Invalid checkout amount");
  const url=new URL(origin);
  if(url.protocol!=="https:"||url.username||url.password||url.pathname!=="/")throw new Error("Configured HTTPS origin required");
  const mode=order.mode??"test";
  const stripe=stripeFor(secret,mode);
  const session=await stripe.checkout.sessions.create({
    mode:"payment",client_reference_id:order.id,payment_method_types:["card"],
    line_items:[{quantity:1,price_data:{currency:"eur",unit_amount:order.amountMinor,
      product_data:{name:order.person?"Origin Trophy People - sponsored position":order.kind==="entry"?"Origin Trophy pre-season support":"Origin Trophy support top-up",
        description:"Sponsored visibility only. Higher eligible support gives a higher sponsored position. No Games result or Trophy is purchased."}}}],
    // An individual's order names no company, so reconciliation compares null with null.
    metadata:{order_id:order.id,...(order.companyId?{company_id:order.companyId}:{}),pricing_version:order.pricingVersionId,pricing_tier:order.pricingTierId},
    payment_intent_data:{metadata:{order_id:order.id}},
    // A business pays: its address and, where its country has one, its VAT ID,
    // saved to a Customer so Stripe checks an EU VAT ID against VIES. The paid
    // invoice is e-mailed with the VAT note above. An individual is a consumer:
    // no tax ID, the address only where Stripe needs it, the same receipt.
    billing_address_collection:order.person?"auto":"required",
    customer_creation:"always",
    ...(order.person?{}:{tax_id_collection:{enabled:true}}),
    invoice_creation:{enabled:true,invoice_data:{
      description:order.person?"Origin Trophy - People sponsored position":order.kind==="entry"?"Origin Trophy - sponsored position, pre-season entry":"Origin Trophy - sponsored position, support top-up",
      footer:order.person?PERSON_INVOICE_FOOTER:INVOICE_FOOTER,metadata:{order_id:order.id,mode}}},
    // The payer's own page. Coming back here confirms nothing: only the
    // verified webhook does (P0.5 reconciliation).
    success_url:url.origin+(order.person?"/people/reserve?payment=processing":"/join/business?payment=processing"),
    cancel_url:url.origin+(order.person?"/people/reserve?payment=cancelled":"/join/business?payment=cancelled"),
    expires_at:Math.floor(order.expiresAt/1000),
  // One session per order and hold: a retry for the same hold returns the same
  // session; a hold extended after a failed attempt asks anew.
  },{idempotencyKey:`checkout:${order.id}:${order.expiresAt}`});
  if(session.livemode!==live(mode)||!session.url||!session.id.startsWith(`cs_${mode}_`))throw new Error("Unexpected checkout response");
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
export async function testEventOrder(stripe:StripeReader,event:Stripe.Event,mode:CheckoutMode="test"):Promise<string|null> {
  const object=event.data.object as {object?:string;metadata?:Record<string,string>|null;client_reference_id?:string|null;payment_intent?:unknown};
  if(object.object==="checkout.session")return object.metadata?.order_id??object.client_reference_id??null;
  if(object.object!=="charge"&&object.object!=="refund"&&object.object!=="dispute")return null;
  const id=intentId(object.payment_intent);
  if(typeof id!=="string")return null;
  const intent=await stripeRead(()=>stripe.paymentIntents.retrieve(id));
  if(intent.livemode!==live(mode))throw new Error("Payment state of the other mode");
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
export async function testPayment(stripe:StripeReader,checkoutId:string,mode:CheckoutMode="test"):Promise<ProviderPayment> {
  const session=await stripeRead(()=>stripe.checkout.sessions.retrieve(checkoutId,{expand:["payment_intent.latest_charge"]}));
  if(session.livemode!==live(mode))throw new Error("Payment state of the other mode");
  const intent=session.payment_intent&&typeof session.payment_intent==="object"?session.payment_intent:null;
  const charge=intent?.latest_charge&&typeof intent.latest_charge==="object"?intent.latest_charge:null;
  const paid=intent?.status==="succeeded";
  const disputes=intent?(await stripeRead(()=>stripe.disputes.list({payment_intent:intent.id,limit:100}))).data:[];
  // Our sessions name the order three times - metadata, client reference and
  // the PaymentIntent's metadata - and the company once. A session that does
  // not, such as a payment link with a typed reference, names no order.
  const names=[session.metadata?.order_id,session.client_reference_id,...(intent?[intent.metadata?.order_id]:[])];
  const orderId=names.every(name=>typeof name==="string"&&name===names[0])?names[0] as string:null;
  // Every amount read must be in one currency. Stripe documents that the
  // session and PaymentIntent keep the integration currency under Adaptive
  // Pricing, but not the charge or the disputes; if any of them disagrees, the
  // reading's currency is reported as mixed, which the reconciler refuses as a
  // money mismatch for an operator - never a refund counted in the wrong units
  // (independent review of #162).
  const currencies=new Set([session.currency,intent?.currency,charge?.currency,...disputes.map(dispute=>dispute.currency)]
    .filter((value):value is string=>typeof value==="string"&&value!=="").map(value=>value.toUpperCase()));
  const currency=currencies.size>1?"MIXED":(session.currency??"").toUpperCase();
  return {orderId,companyId:session.metadata?.company_id??null,checkoutId:session.id,currency,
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
  newId:()=>string=()=>crypto.randomUUID(),mode:CheckoutMode="test"):Promise<TestEventOutcome> {
  if(event.livemode!==live(mode))throw new Error("Payment event of the other mode");
  const mark=(state:"processed"|"ignored"|"failed")=>db.prepare("UPDATE webhook_inbox SET state=? WHERE provider_event_id=?").bind(state,event.id).all();
  const orderId=TEST_PAYMENT_EVENTS.has(event.type)?await testEventOrder(stripe,event,mode):null;
  if(!orderId){ await mark("ignored"); return "ignored"; }
  try {
    const object=event.data.object as {object?:string;id?:string};
    const checkoutId=object.object==="checkout.session"&&typeof object.id==="string"?object.id:null;
    const outcome=await new PaymentReconciler(db,newId).reconcile({providerEventId:event.id,orderId,mode,observedAt:event.created*1000,now,checkoutId},
      order=>testPayment(stripe,order.providerCheckoutId,mode));
    await mark("processed");
    // The board moved: record its rank events. Not part of the payment's batch,
    // and never fails it; the next applied payment catches up what this misses.
    if(outcome==="applied")await recordRankEvents(db,orderId,event.id,now)
      .catch(()=>console.error("rank_events_error",JSON.stringify({mode})));
    return outcome;
  } catch(error) {
    if(!(error instanceof ReconcileError)){
      const {type,code,statusCode}=(error??{}) as {type?:unknown;code?:unknown;statusCode?:unknown};
      console.error("stripe_reconcile_error",JSON.stringify({mode,type,code,statusCode}));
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

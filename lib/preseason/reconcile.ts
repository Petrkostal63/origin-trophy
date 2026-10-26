import { eligibleSupport, pricingSchema, type Order, type PaymentEvent } from "./rules.ts";
import type { Database, Statement } from "./repository.ts";

/**
 * P0.5 reconciliation: what the payment provider holds for one order becomes
 * the order's next payment state - and with it, in the same batch, the support
 * record, the ledger, the Founding entry and the participant's events.
 *
 * Only a verified provider event starts it, and it does not trust what that
 * event says: it reads the order's payment from the provider afterwards. So
 * events that arrive late, twice or out of order all converge on the
 * provider's current state, and the browser's return from checkout confirms
 * nothing.
 */

/** One order's payment as the provider holds it now. */
export type ProviderPayment={
  /** The order the provider's own objects name; it must be this order. */
  orderId:string|null; checkoutId:string; currency:string;
  /** The company the provider's objects name; it must be the order's. */
  companyId:string|null;
  /** Money received: 0 until the payment succeeds, then the order's amount. */
  receivedMinor:number; refundedMinor:number;
  /** An inquiry moves no money; an open or lost dispute takes it back; a won one returns it. */
  disputes:{status:"inquiry"|"open"|"won"|"lost";amountMinor:number}[];
  /** When the payment succeeded (ms); null while unpaid. */
  paidAt:number|null;
  /** The provider closed the checkout: it can no longer be paid. */
  closed:boolean;
};
export type PaymentState={kind:PaymentEvent["kind"];confirmedMinor:number;reversedMinor:number};
export type ReconcileOrder=Order&{participantId:string;providerCheckoutId:string|null;pricingConfig:string;payerAccountId:string|null};
export type ReconcileOutcome="applied"|"unchanged"|"unpaid"|"duplicate";

/** The provider and our records disagree: an operator decides, and retrying will not help. */
export type ReconcileReason="unknown_order"|"mode_mismatch"|"no_checkout"|"provider_mismatch"|"money_mismatch"
  |"kind_unsupported"|"provider_rejected";
export class ReconcileError extends Error {
  readonly reason:ReconcileReason;
  constructor(reason:ReconcileReason) {
    super(`Payment reconciliation needs an operator: ${reason}`);
    this.reason=reason;
  }
}

/** How much of what was received the bank has taken back in disputes already LOST. */
export function lostMinor(payment:ProviderPayment) {
  return Math.min(payment.disputes.filter(d=>d.status==="lost").reduce((sum,d)=>sum+d.amountMinor,0),payment.receivedMinor);
}

/** How much of what was received has been taken back, by refund and by dispute. */
export function takenBack(payment:ProviderPayment) {
  const refund=Math.min(payment.refundedMinor,payment.receivedMinor);
  const disputed=payment.disputes.filter(d=>d.status==="open"||d.status==="lost").reduce((sum,d)=>sum+d.amountMinor,0);
  return {refund,chargeback:Math.min(disputed,payment.receivedMinor-refund)};
}

/**
 * The order's cumulative state: what was received, and how much of it the
 * provider has taken back. Null while nothing has been received.
 */
export function paymentState(payment:ProviderPayment,previous:PaymentState|null):PaymentState|null {
  if(payment.receivedMinor===0)return null;
  const {refund,chargeback}=takenBack(payment);
  const reversedMinor=refund+chargeback;
  const kind:PaymentEvent["kind"]=payment.disputes.some(d=>d.status==="open"||d.status==="lost")?"disputed"
    :previous&&reversedMinor<previous.reversedMinor?"reinstated":refund>0?"refunded":"confirmed";
  return {kind,confirmedMinor:payment.receivedMinor,reversedMinor};
}

const whole=(value:number)=>Number.isSafeInteger(value)&&value>=0;
/** The provider's reading must be about this order and this checkout, in its currency, for exactly its amount. */
function check(order:ReconcileOrder,checkoutId:string,payment:ProviderPayment,previous:PaymentState|null) {
  if(payment.orderId!==order.id||payment.checkoutId!==checkoutId||payment.companyId!==order.companyId)
    throw new ReconcileError("provider_mismatch");
  const amounts=[payment.receivedMinor,payment.refundedMinor,...payment.disputes.map(d=>d.amountMinor)];
  if(payment.currency!==order.currency||!amounts.every(whole)||(payment.receivedMinor!==0&&payment.receivedMinor!==order.amountMinor)||
    (previous!==null&&payment.receivedMinor<previous.confirmedMinor)||(payment.paidAt!==null&&!whole(payment.paidAt)))
    throw new ReconcileError("money_mismatch");
}

const ORDER=`SELECT o.id, o.company_id AS companyId, o.participant_id AS participantId, o.campaign_id AS campaignId, o.mode, o.kind,
  o.amount_minor AS amountMinor, o.support_minor AS supportMinor, o.currency, o.provider_checkout_id AS providerCheckoutId,
  p.config_json AS pricingConfig, COALESCE(t.account_id,pt.account_id) AS payerAccountId
  FROM payment_orders o JOIN pricing_versions p ON p.id=o.pricing_version_id
  LEFT JOIN payment_terms_acceptances t ON t.order_id=o.id
  LEFT JOIN person_payment_terms_acceptances pt ON pt.order_id=o.id WHERE o.id=?`;
const LATEST=`SELECT sequence, kind, confirmed_minor AS confirmedMinor, reversed_minor AS reversedMinor, lost_minor AS lostMinor, occurred_at AS occurredAt
  FROM payment_events WHERE order_id=? ORDER BY sequence DESC LIMIT 1`;
/** Ledger categories, each with the direction it normally moves in. */
const NATURAL={gross_support:"credit",eligible_rank_credit:"credit",refund:"debit",chargeback:"debit"} as const;
type Category=keyof typeof NATURAL;
/**
 * Everything one state means: the ledger's four targets and the support
 * record's state. A state is new when any of them is, not only its totals - a
 * refund replacing part of a dispute moves money between categories.
 */
function consequences(order:ReconcileOrder,state:PaymentState,payment:ProviderPayment) {
  const {refund,chargeback}=takenBack(payment);
  const eligible=eligibleSupport(order,{id:"-",providerEventId:"-",orderId:order.id,sequence:1,kind:state.kind,
    confirmedMinor:state.confirmedMinor,reversedMinor:state.reversedMinor,occurredAt:0,recordedAt:0,payloadHash:"-"});
  const supportState=payment.disputes.some(d=>d.status==="open")?"disputed"
    :state.reversedMinor===0?"confirmed":state.reversedMinor>=state.confirmedMinor?"reversed":"partially_reversed";
  const targets:Record<Category,number>={gross_support:state.confirmedMinor,eligible_rank_credit:eligible,refund,chargeback};
  return {refund,chargeback,eligible,supportState,targets};
}
/** How many times one event may write before it gives up and asks to be delivered again. */
const MAX_ATTEMPTS=5;
/** Two writers raced: the loser's batch wrote nothing, and it starts again from a fresh reading. */
const conflict=(error:unknown)=>/UNIQUE constraint failed: (payment_events|founding_entries)\./.test(String((error as Error|null)?.message??error));

async function sha256(text:string) {
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}

export class PaymentReconciler {
  private readonly db:Database;
  private readonly newId:()=>string;
  constructor(db:Database,newId:()=>string) { this.db=db; this.newId=newId; }

  /**
   * Brings one order up to what the provider holds now, because of the
   * verified event `providerEventId`. "duplicate": that event was applied
   * already and a fresh provider reading agrees with the stored consequences. "unchanged": nothing moved since the last state. "unpaid":
   * nothing received. A ReconcileError leaves the order to an operator; any
   * other error is transient and the event should be delivered again.
   *
   * Why a stale reading cannot stay: what is recorded is read before the
   * provider is asked, and a write takes the next sequence, so of two writers
   * from the same reading one conflicts and reads again. A decision to write
   * NOTHING is checked the same way - the latest sequence is read again after
   * the provider answered, and if it moved the reading starts over. And a
   * writer reads the provider once more after its own write, writing again
   * until what it reads is what is stored: an older reading that lands after
   * a newer one is corrected by the writer that landed it. A committed event
   * is not a convergence marker: if the postcommit fetch fails, a replay must
   * still read the provider and resume corrections from the persisted rounds.
   */
  async reconcile(input:{providerEventId:string;orderId:string;mode:"test"|"live";observedAt:number;now:number;
    /** The session the event itself is about, when it is a session event. */
    checkoutId?:string|null},
    fetch:(order:ReconcileOrder&{providerCheckoutId:string})=>Promise<ProviderPayment>):Promise<ReconcileOutcome> {
    let written=0;
    for(let attempt=1;attempt<=MAX_ATTEMPTS;attempt++){
      const order=await this.db.prepare(ORDER).bind(input.orderId).first<ReconcileOrder>();
      if(!order)throw new ReconcileError("unknown_order");
      if(order.mode!==input.mode)throw new ReconcileError("mode_mismatch");
      // Only rank support is reconciled here; advertising and Games money keep their own ledgers.
      if(order.kind!=="entry"&&order.kind!=="topup")throw new ReconcileError("kind_unsupported");
      // The event's own session first: an order whose session id was never
      // stored (the answer to its checkout was lost) is still reconciled by
      // it, because the session's metadata must name this order.
      const checkoutId=input.checkoutId??order.providerCheckoutId;
      if(!checkoutId)throw new ReconcileError("no_checkout");
      // Keep the original event and the existing #2, #3, ... lineage. Rounds
      // come from committed rows, so a fresh invocation cannot reuse a prior
      // correction id. The unique event id and order sequence arbitrate races.
      const prefix=`${input.providerEventId}#`;
      const events=(await this.db.prepare(`SELECT provider_event_id AS id FROM payment_events
        WHERE provider_event_id=? OR (order_id=? AND substr(provider_event_id,1,?)=?)`)
        .bind(input.providerEventId,order.id,prefix.length,prefix).all<{id:string}>()).results;
      const replay=events.some(event=>event.id===input.providerEventId);
      let round=replay?1:0;
      for(const event of events){
        const suffix=event.id.slice(prefix.length);
        const value=Number(suffix);
        if(event.id.startsWith(prefix)&&/^[1-9]\d*$/.test(suffix)&&Number.isSafeInteger(value)&&value>=2)
          round=Math.max(round,value);
      }
      const previous=await this.db.prepare(LATEST).bind(order.id).first<PaymentState&{sequence:number;occurredAt:number;lostMinor:number}>();
      const booked=await this.booked(order.id);
      const support=await this.db.prepare("SELECT state FROM support_records WHERE order_id=?").bind(order.id).first<{state:string}>();
      const payment=await fetch({...order,providerCheckoutId:checkoutId});
      // A session of this order's that it does not record - from an attempt
      // whose answer was lost. Unpaid, it is nothing; paid, an operator decides.
      if(order.providerCheckoutId&&payment.checkoutId!==order.providerCheckoutId){
        if(payment.receivedMinor===0)return "unpaid";
        throw new ReconcileError("provider_mismatch");
      }
      check(order,checkoutId,payment,previous);
      const state=paymentState(payment,previous);
      const next=state?consequences(order,state,payment):null;
      const same=state!==null&&next!==null&&previous!==null&&previous.confirmedMinor===state.confirmedMinor&&previous.reversedMinor===state.reversedMinor
        &&previous.lostMinor===lostMinor(payment)
        &&support?.state===next.supportState&&(Object.keys(NATURAL) as Category[]).every(category=>booked[category]===next.targets[category]);
      // An unpaid checkout the provider has closed releases its company at
      // once, instead of after the settling hour (lib/business/checkout.ts).
      if(!state&&payment.closed)await this.db.prepare(`UPDATE payment_orders SET provider_closed_at=?
        WHERE id=? AND provider_checkout_id=? AND provider_closed_at IS NULL`).bind(input.now,order.id,payment.checkoutId).all();
      if(!state||same){
        // Nothing to write - true only if nothing landed while the provider was asked.
        const latest=await this.db.prepare(LATEST).bind(order.id).first<{sequence:number}>();
        if((latest?.sequence??0)!==(previous?.sequence??0))continue;
        return written>0?"applied":replay?"duplicate":state?"unchanged":"unpaid";
      }
      try {
        // Corrections continue the committed lineage, including on a replay.
        const providerEventId=round===0?input.providerEventId:`${input.providerEventId}#${round+1}`;
        await this.db.batch(await this.writes(order,previous,booked,state,payment,{...input,providerEventId}));
        written++;
      } catch(error) {
        if(conflict(error))continue;
        throw error;
      }
      // Written: the provider is read again before answering.
    }
    throw new Error("Payment reconciliation did not settle; the event should be delivered again");
  }

  /** What the ledger already says about the order, per category, in each category's own direction. */
  private async booked(orderId:string):Promise<Record<Category,number>> {
    const rows=(await this.db.prepare(`SELECT category, SUM(CASE direction WHEN 'credit' THEN amount_minor ELSE -amount_minor END) AS net
      FROM commercial_ledger_entries WHERE order_id=? GROUP BY category`).bind(orderId).all<{category:string;net:number}>()).results;
    const booked={gross_support:0,eligible_rank_credit:0,refund:0,chargeback:0};
    for(const row of rows)if(row.category in NATURAL){
      const category=row.category as Category;
      booked[category]=NATURAL[category]==="credit"?Number(row.net):-Number(row.net);
    }
    return booked;
  }

  private async writes(order:ReconcileOrder,previous:(PaymentState&{sequence:number;occurredAt:number})|null,booked:Record<Category,number>,
    state:PaymentState,payment:ProviderPayment,input:{providerEventId:string;observedAt:number;now:number}):Promise<Statement[]> {
    const db=this.db;
    const {refund,chargeback,eligible,supportState,targets}=consequences(order,state,payment);
    // The first state happened when the payment succeeded; later ones when the
    // provider said so - never earlier than the state before them.
    const occurredAt=previous?Math.max(previous.occurredAt,input.observedAt):(payment.paidAt??input.observedAt);
    const event:PaymentEvent={id:this.newId(),providerEventId:input.providerEventId,orderId:order.id,sequence:(previous?.sequence??0)+1,
      kind:state.kind,confirmedMinor:state.confirmedMinor,reversedMinor:state.reversedMinor,occurredAt,recordedAt:input.now,
      payloadHash:await sha256(JSON.stringify([order.id,payment.checkoutId,state.kind,state.confirmedMinor,state.reversedMinor,refund,chargeback]))};
    if(eligibleSupport(order,event)!==eligible)throw new Error("Inconsistent eligible support");
    const supportId=`support:${order.id}`;
    const universe=`(SELECT u.id FROM ranking_universes u JOIN participants p ON p.type=u.participant_type
      WHERE p.id=? AND u.campaign_id=? AND u.mode=? AND u.currency=?)`;
    const statements:Statement[]=[
      // Plain INSERT: the order's next sequence and the event's own id are the race's arbiters.
      db.prepare(`INSERT INTO payment_events (id, provider_event_id, order_id, sequence, kind, confirmed_minor, reversed_minor, occurred_at, recorded_at, payload_hash, lost_minor)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(event.id,event.providerEventId,event.orderId,event.sequence,event.kind,
        event.confirmedMinor,event.reversedMinor,event.occurredAt,event.recordedAt,event.payloadHash,lostMinor(payment)),
      db.prepare("INSERT INTO audit_events (id, actor_id, action, target_id, details_json, created_at) VALUES (?, NULL, 'payment.state', ?, ?, ?)")
        .bind(`payment:${event.id}`,order.id,JSON.stringify({providerEventId:event.providerEventId,sequence:event.sequence,kind:event.kind,
          confirmedMinor:event.confirmedMinor,reversedMinor:event.reversedMinor,refundMinor:refund,chargebackMinor:chargeback}),input.now),
      // The company supports its own place: source "self", paid by the member who accepted the terms.
      db.prepare(`INSERT OR IGNORE INTO support_records (id, universe_id, recipient_participant_id, supporter_account_id, supporter_participant_id,
        source, order_id, gross_minor, currency, state, created_at, updated_at)
        SELECT ?, ${universe}, ?, ?, NULL, 'self', ?, ?, ?, ?, ?, ?`)
        .bind(supportId,order.participantId,order.campaignId,order.mode,order.currency,order.participantId,order.payerAccountId,order.id,
          state.confirmedMinor,order.currency,supportState,input.now,input.now),
      db.prepare("UPDATE support_records SET state=?, gross_minor=?, updated_at=? WHERE id=?")
        .bind(supportState,state.confirmedMinor,input.now,supportId),
      // The session that was paid, recorded on an order that had lost it.
      db.prepare("UPDATE payment_orders SET provider_checkout_id=? WHERE id=? AND provider_checkout_id IS NULL")
        .bind(payment.checkoutId,order.id),
    ];
    // The ledger moves by the difference between what it says and what is now
    // true, so it always adds up to the provider's state.
    for(const category of Object.keys(NATURAL) as Category[]){
      const delta=targets[category]-booked[category];
      if(delta===0)continue;
      const direction=delta>0?NATURAL[category]:NATURAL[category]==="credit"?"debit":"credit";
      statements.push(db.prepare(`INSERT INTO commercial_ledger_entries (id, idempotency_key, support_id, order_id, payment_event_id, participant_id,
        category, direction, amount_minor, currency, effective_at, created_at, metadata_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}')`)
        .bind(this.newId(),`${category}:${event.id}`,supportId,order.id,event.id,order.participantId,category,direction,Math.abs(delta),
          order.currency,event.occurredAt,input.now));
    }
    const participantEvent=(kind:string,key:string,payload:object)=>db.prepare(`INSERT OR IGNORE INTO participant_events
      (id, participant_id, universe_id, kind, deduplication_key, payload_json, occurred_at, created_at) VALUES (?, ?, ${universe}, ?, ?, ?, ?, ?)`)
      .bind(this.newId(),order.participantId,order.participantId,order.campaignId,order.mode,order.currency,kind,key,JSON.stringify(payload),event.occurredAt,input.now);
    if(!previous||previous.confirmedMinor===0)
      statements.push(participantEvent("support_confirmed",`support_confirmed:${order.id}`,{orderId:order.id,amountMinor:state.confirmedMinor}));
    if(state.reversedMinor>(previous?.reversedMinor??0))
      statements.push(participantEvent("support_reversed",`support_reversed:${event.id}`,{orderId:order.id,kind:state.kind,reversedMinor:state.reversedMinor}));
    // The company's founding place (founder's rule, 2026-10-05). It is given
    // when money is received for the entry and not all of it has been taken
    // back for good, and removed when it has - refunded in full, or a dispute
    // lost - as if the company never joined: the places after it move up, and
    // the company may enter again. An open dispute leaves the place until it is
    // decided. The Founding Ten are the first entries in confirmation order, up
    // to the pricing's badge limit. The payment and its refund stay in the
    // ledger, as accounts must; nothing public shows them.
    const lost=payment.disputes.filter(d=>d.status==="lost").reduce((sum,d)=>sum+d.amountMinor,0);
    const standing=state.confirmedMinor>0&&Math.min(state.confirmedMinor,refund+lost)<state.confirmedMinor;
    const limit=pricingSchema.parse(JSON.parse(order.pricingConfig)).foundingBadgeLimit;
    const reflag=()=>db.prepare(`UPDATE founding_entries SET founding_ten=CASE WHEN (SELECT COUNT(*) FROM founding_entries earlier
      WHERE earlier.campaign_id=founding_entries.campaign_id AND earlier.mode=founding_entries.mode AND earlier.ordinal<founding_entries.ordinal)<?
      THEN 1 ELSE 0 END WHERE campaign_id=? AND mode=?`).bind(limit,order.campaignId,order.mode);
    if(order.kind==="entry"&&order.companyId&&!standing)statements.push(
      db.prepare(`INSERT INTO audit_events (id, actor_id, action, target_id, details_json, created_at)
        SELECT ?, NULL, 'founding.removed', f.company_id, json_object('orderId', f.order_id, 'ordinal', f.ordinal, 'foundingTen', f.founding_ten,
          'paymentEventId', ?), ? FROM founding_entries f WHERE f.company_id=? AND f.campaign_id=? AND f.mode=? AND f.order_id=?`)
        .bind(`founding-removed:${event.id}`,event.id,input.now,order.companyId,order.campaignId,order.mode,order.id),
      db.prepare("DELETE FROM founding_entries WHERE company_id=? AND campaign_id=? AND mode=? AND order_id=?")
        .bind(order.companyId,order.campaignId,order.mode,order.id),
      reflag());
    if(order.kind==="entry"&&order.companyId&&standing){
      // One founding place per company; the first live paid order holds it. A
      // second order of the same company that is paid, or reinstated after a
      // full refund, while another order holds the place does not take another:
      // the guard below skips silently, so the skip is audited (once per event).
      statements.push(db.prepare(`INSERT INTO founding_entries (company_id, campaign_id, mode, ordinal, confirmed_at, order_id, founding_ten)
        SELECT ?, ?, ?, next, ?, ?, (SELECT COUNT(*) FROM founding_entries WHERE campaign_id=? AND mode=?) < ?
        FROM (SELECT COALESCE(MAX(ordinal), 0) + 1 AS next FROM founding_entries WHERE campaign_id=? AND mode=?)
        WHERE NOT EXISTS (SELECT 1 FROM founding_entries WHERE company_id=? AND campaign_id=? AND mode=?)`)
        .bind(order.companyId,order.campaignId,order.mode,event.occurredAt,order.id,order.campaignId,order.mode,limit,order.campaignId,order.mode,
          order.companyId,order.campaignId,order.mode),
      db.prepare(`INSERT OR IGNORE INTO audit_events (id, actor_id, action, target_id, details_json, created_at)
        SELECT ?, NULL, 'founding.reinstate_skipped', f.company_id, json_object('orderId', ?, 'heldByOrderId', f.order_id, 'paymentEventId', ?), ?
        FROM founding_entries f WHERE f.company_id=? AND f.campaign_id=? AND f.mode=? AND f.order_id<>?`)
        .bind(`founding-reinstate-skipped:${event.id}`,order.id,event.id,input.now,order.companyId,order.campaignId,order.mode,order.id),
      db.prepare(`INSERT OR IGNORE INTO participant_events (id, participant_id, universe_id, kind, deduplication_key, payload_json, occurred_at, created_at)
        SELECT ?, ?, ${universe}, 'founder_joined', ?, json_object('orderId', f.order_id, 'ordinal', f.ordinal, 'foundingTen', f.founding_ten), ?, ?
        FROM founding_entries f WHERE f.company_id=? AND f.campaign_id=? AND f.mode=? AND f.order_id=?`)
        .bind(this.newId(),order.participantId,order.participantId,order.campaignId,order.mode,order.currency,
          `founder_joined:${order.id}`,event.occurredAt,input.now,
          order.companyId,order.campaignId,order.mode,order.id));
    }
    return statements;
  }
}

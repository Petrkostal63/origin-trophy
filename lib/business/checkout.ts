import type { Database } from "../preseason/repository.ts";
import { launchPricing, pricingSchema, quoteEntry, type Pricing } from "../preseason/rules.ts";
import { BusinessPaymentStepService, COMPANY_MAY_START_PAYMENT, companyMayStartPaymentBindings } from "./payment-step.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "./payment-terms.ts";

/**
 * P0.5 checkout, test mode: a member of an approved company chooses an amount -
 * at least its entry tier's minimum - accepts the payment terms, and is sent to
 * the payment provider's checkout.
 *
 * What it creates: one entry payment order naming the quoted pricing version
 * and tier, the amount and the support it would give; the terms acceptance; an
 * audit row - all three in one batch whose first statement carries the guards -
 * and then a provider checkout session for that order. What it never creates: a
 * payment event, a support record, a ledger entry, a Founding Ten entry or rank
 * credit. Those come only from verified provider state (P0.5 reconciliation);
 * coming back from the checkout grants nothing.
 *
 * Tier capacity: an unpaid entry order holds its tier's place until it expires,
 * so ten companies paying at once cannot all be sold the Founding Ten price
 * when one of them is the eleventh. The holds are counted inside the statement
 * that creates the order, so two checkouts cannot both take the last place. A
 * quoted price is never raised silently: when the tier filled between the quote
 * and the click, the checkout is refused with the new quote to show.
 *
 * Who may pay is decided inside that statement too: `COMPANY_MAY_START_PAYMENT`
 * (an Owner or Admin with the company's work-email standing, on an approved,
 * verified, live Business), so a demotion or a withdrawn approval landing
 * between the read and the write leaves nothing written.
 */
export const CHECKOUT_CAMPAIGN="preseason";
/**
 * Which money a deployment handles: Stripe's test environment or real
 * payments. Every order, support record, Founding Ten entry and ranking
 * universe carries one, and the two never meet: a live key opens only live
 * orders and a test key only test ones (lib/preseason/stripe-test.ts).
 *
 * The services take it as a constructor argument. Production code builds them
 * only through lib/business/checkout-runtime.ts, which reads it from the
 * deployment; the "test" default exists for the test suites, and a forgotten
 * argument fails closed - a live provider refuses a test order.
 */
export type CheckoutMode="test"|"live";

/**
 * The deployment's money, from its CHECKOUT_MODE variable: Stripe's test
 * environment where the descriptor says "test" (the preview), real payments
 * everywhere else. Reads - quotes, the board, caps - follow it whether or not
 * a checkout can open; opening one also needs the provider's credentials
 * (lib/business/checkout-runtime.ts).
 */
export const deploymentModeOf=(vars:{CHECKOUT_MODE?:string}):CheckoutMode=>vars.CHECKOUT_MODE==="test"?"test":"live";

/**
 * The secret a NEW checkout may open with on this deployment, or null. Test
 * money needs only the test key. Real money needs three things at once: the
 * descriptor saying "live" in so many words, final payment terms, and the
 * live key - a missing one opens nothing. Pure, so the rule is tested as
 * written; lib/business/checkout-runtime.ts feeds it the deployment.
 */
export function checkoutSecretFor(mode:CheckoutMode,vars:{CHECKOUT_MODE?:string},termsFinal:boolean,
  secrets:{test:string|null;live:string|null}):string|null {
  if(mode==="test")return secrets.test;
  return vars.CHECKOUT_MODE==="live"&&termsFinal?secrets.live:null;
}

/** The order id generator production uses; tests pass their own. */
export const newOrderId=()=>crypto.randomUUID();
/** How long an entry checkout holds its place: the provider's shortest session, plus a margin. */
export const CHECKOUT_HOLD_MS=35*60*1000;
/** The provider's largest single euro amount. Whether support is capped at all is a founder decision. */
export const CHECKOUT_MAX_MINOR=99_999_999;
/** The provider's shortest Checkout Session (30 minutes), and a minute's margin. */
export const CHECKOUT_MIN_SESSION_MS=31*60*1000;
/**
 * After a checkout with a session stops holding its place, how long its
 * company still may not start another: a payment completed just before the
 * session closed is confirmed by the provider's event, which can arrive late.
 * Until it does, or this passes, a second entry would be a second charge.
 */
export const CHECKOUT_SETTLE_MS=60*60*1000;
/**
 * Checkout ATTEMPTS one company may start in a day that did not end in
 * confirmed money, entry and top-up together: the two share one limit (the
 * safer default - a top-up never widens what a company may open). The limit
 * counts attempts, not money (founder decision 2026-10-05, issue #6): a
 * successful payment never counts toward it. Each entry checkout also holds a
 * place others cannot take while open.
 */
export const CHECKOUT_DAILY_LIMIT=3;
export const DAY_MS=24*60*60*1000;
/** The order kinds that count toward CHECKOUT_DAILY_LIMIT. */
export const DAILY_LIMITED_KINDS="('entry','topup')";
/**
 * "Successful", precisely: the order has a payment_events row with
 * confirmed_minor>0, i.e. the provider confirmed money was received. The state
 * is cumulative and never deleted, so a paid order that was later refunded or
 * lost to a dispute is still successful. An order is an UNPAID ATTEMPT - the
 * only kind that counts toward CHECKOUT_DAILY_LIMIT - while it has no such row:
 * open, expired, closed or failed without confirmed money. Evaluated inside
 * the order-creating statements, so a payment confirmed between the read and
 * the write is honoured and two racing starts cannot both slip past the limit.
 */
export const UNPAID_ATTEMPT=(alias:string)=>`NOT EXISTS (SELECT 1 FROM payment_events paid_pe
  WHERE paid_pe.order_id=${alias}.id AND paid_pe.confirmed_minor>0)`;
/** Unpaid checkout attempts (entry or top-up) this company started in the last day: the number CHECKOUT_DAILY_LIMIT bounds. */
export async function unpaidAttemptsToday(db:Database,companyId:string,now:number,mode:CheckoutMode="test"):Promise<number> {
  const row=await db.prepare(`SELECT COUNT(*) AS n FROM payment_orders recent WHERE recent.company_id=? AND recent.campaign_id=?
    AND recent.mode=? AND recent.kind IN ${DAILY_LIMITED_KINDS} AND recent.created_at>? AND ${UNPAID_ATTEMPT("recent")}`)
    .bind(companyId,CHECKOUT_CAMPAIGN,mode,now-DAY_MS).first<{n:number}>();
  return Number(row?.n??0);
}

export type CheckoutOrder={id:string;companyId:string;amountMinor:number;currency:"EUR";
  pricingVersionId:string;pricingTierId:string;kind:"entry"|"topup";expiresAt:number;mode:CheckoutMode};
/** Creates (or, for the same order, returns again) the provider's checkout session. */
/**
 * A payment provider bound to one mode. An order of the other mode is never
 * handed to it: openCheckoutSession refuses the mismatch before any work, and
 * the provider itself checks Stripe's answer (lib/preseason/stripe-test.ts).
 */
export type CheckoutProvider={mode:CheckoutMode;create(order:CheckoutOrder):Promise<{id:string;url:string}>};

export type EntryQuote=
  |{status:"quotable";pricingVersionId:string;pricingTierId:string;minimumMinor:number;currency:"EUR";
    /** No pricing is stored yet: this is the launch pricing, stored by the first order that uses it. */
    launchPricing:boolean;
    /** The tier's last place, or null for the open-ended tier. */
    tierCapacity:number|null;
    /** Founding Ten places not yet taken by a confirmed payment. */
    foundingPlacesOpen:number;
    /** This company's unpaid checkout still holding its place, to resume rather than duplicate. */
    pending:{orderId:string;amountMinor:number;expiresAt:number}|null}
  |{status:"entered"|"pricing_missing"|"campaign_closed"}
  /** This company lost a bank dispute; an operator must approve its re-entry (audited) before it may check out again. */
  |{status:"reentry_needs_approval"}
  /** A checkout of this company's ended unconfirmed; a payment made just before may still be confirmed until `until`. */
  |{status:"settling";until:number};

export type QuoteResult=
  |{status:"ok";value:EntryQuote;roleMayPay:boolean}
  |{status:"rejected";reason:"forbidden"|"invalid_request"};

export type CheckoutRefusal="forbidden"|"invalid_request"|"terms_required"|"terms_version_stale"
  |"amount_below_minimum"|"amount_too_large"|"entered"|"pricing_missing"|"campaign_closed"
  |"quote_changed"|"provider_unavailable"|"too_many_attempts"|"payment_settling"
  |"reentry_needs_approval";

export type CheckoutResult=
  |{status:"created"|"resumed";orderId:string;url:string}
  |{status:"rejected";reason:CheckoutRefusal;quote?:EntryQuote};

const CONFIRMED_ENTRIES="(SELECT COUNT(*) FROM founding_entries WHERE campaign_id=? AND mode=?)";
/**
 * An entry order that no longer holds a place or blocks its company, because
 * nothing it could still give is outstanding. Two cases, and nothing else:
 *
 * - an unpaid checkout the provider has closed (an expired session), with no
 *   payment state recorded at all: nothing was received and nothing can be;
 * - an order whose latest payment state shows all of what was received taken
 *   back (refunded in full, or the rest lost to a dispute) and no dispute
 *   still open: the support record says "reversed" exactly then, in the same
 *   batch as the state. A partial refund, an open dispute (it keeps the
 *   place until decided) or any money still counted never releases it.
 *
 * It still counts toward the daily checkout limit. This is the one place that
 * decides release. A lost dispute releases its order too; what it adds is not a
 * hold but a block on its company: `UNAPPROVED_LOST_DISPUTE`, below.
 */
export const releasedOrder=(alias:string)=>`((${alias}.provider_closed_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM payment_events closed_pe WHERE closed_pe.order_id=${alias}.id))
  OR (EXISTS (SELECT 1 FROM payment_events back_pe WHERE back_pe.order_id=${alias}.id
      AND back_pe.sequence=(SELECT MAX(last_pe.sequence) FROM payment_events last_pe WHERE last_pe.order_id=${alias}.id)
      AND back_pe.confirmed_minor>0 AND back_pe.reversed_minor>=back_pe.confirmed_minor)
    AND EXISTS (SELECT 1 FROM support_records back_sr WHERE back_sr.order_id=${alias}.id AND back_sr.state='reversed')))`;

/**
 * What the bank has taken back from this order in disputes LOST, as of its
 * latest payment state (payment_events.lost_minor, written by the reconciler in
 * the same batch as the state). Stored per state rather than inferred from the
 * support record, so it stays known while a second dispute is still open, after
 * a later refund, and falls to 0 only if the dispute is reversed (won).
 */
export const lostMinorOf=(alias:string)=>`COALESCE((SELECT lost_pe.lost_minor FROM payment_events lost_pe WHERE lost_pe.order_id=${alias}.id
    ORDER BY lost_pe.sequence DESC LIMIT 1),0)`;

/**
 * An entry or top-up order that has lost money to a bank dispute (founder decision,
 * 2026-10-05: disputes are accepted, not contested). Independent of whether
 * another dispute on the order is open, and of refunds. A dispute that was won
 * (reinstated) takes it back to 0 and clears it.
 */
export const lostDisputeOrder=(alias:string)=>`(${lostMinorOf(alias)}>0)`;

/**
 * True when the company has lost dispute money that no operator has approved
 * re-entry for. An approval covers the lost amount recorded when it was given,
 * so a further loss on the same order, or on a later order, blocks again.
 * Bindings, in order: company, campaign, mode.
 */
export const UNAPPROVED_LOST_DISPUTE=`EXISTS (SELECT 1 FROM payment_orders lost WHERE lost.company_id=? AND lost.campaign_id=?
    AND lost.mode=? AND lost.kind IN ('entry','topup') AND ${lostDisputeOrder("lost")}
    AND NOT EXISTS (SELECT 1 FROM company_reentry_approvals ap WHERE ap.dispute_order_id=lost.id
      AND ap.company_id=lost.company_id AND ap.lost_minor>=${lostMinorOf("lost")}))`;

/**
 * True while any dispute is open on any of the company's payments (entry or
 * top-up) - founder decision 2026-10-05, issue #6: no top-up while one is.
 * Read from the support record, which the reconciler sets to 'disputed' exactly
 * while a dispute is open and moves off it when the dispute is decided, in the
 * same batch as the payment state. Bindings, in order: company, campaign, mode.
 */
export const OPEN_DISPUTE=`EXISTS (SELECT 1 FROM payment_orders dpo JOIN support_records dsr ON dsr.order_id=dpo.id
    WHERE dpo.company_id=? AND dpo.campaign_id=? AND dpo.mode=? AND dsr.state='disputed')`;

const HELD_ENTRIES=`(SELECT COUNT(*) FROM payment_orders po WHERE po.campaign_id=? AND po.mode=?
  AND po.kind='entry' AND po.expires_at>? AND NOT ${releasedOrder("po")}
  AND NOT EXISTS (SELECT 1 FROM founding_entries fe WHERE fe.order_id=po.id))`;

/**
 * The order, created only when every guard holds at the instant it is written:
 * the member may pay for this approved company, the pricing version is the
 * active one, the company has no confirmed entry, no unpaid entry still
 * holding a place and no ended checkout whose payment may still be confirmed,
 * it started fewer than CHECKOUT_DAILY_LIMIT unpaid checkout attempts (entry or top-up; a
 * checkout that ended in confirmed money never counts) in the last day,
 * it has no lost bank dispute still awaiting an operator's approval to re-enter,
 * and - for a bounded tier - the places confirmed or held are still fewer than
 * the tier's last one.
 */
const INSERT_ORDER=`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,
  amount_minor,support_minor,currency,pricing_version_id,pricing_tier_id,provider_checkout_id,created_at,expires_at)
  SELECT ?,bp.participant_id,bp.company_id,?,?,'entry',?,?,'EUR',?,?,NULL,?,?
  FROM business_participants bp
  WHERE bp.company_id=?
    AND ${COMPANY_MAY_START_PAYMENT}
    AND EXISTS (SELECT 1 FROM pricing_versions WHERE id=? AND campaign_id=? AND active=1)
    AND NOT EXISTS (SELECT 1 FROM founding_entries WHERE company_id=? AND campaign_id=? AND mode=?)
    AND NOT EXISTS (SELECT 1 FROM payment_orders held WHERE held.company_id=? AND held.campaign_id=?
      AND held.mode=? AND held.kind='entry' AND held.expires_at>? AND NOT ${releasedOrder("held")}
      AND NOT EXISTS (SELECT 1 FROM founding_entries fe WHERE fe.order_id=held.id))
    AND NOT EXISTS (SELECT 1 FROM payment_orders settling WHERE settling.company_id=? AND settling.campaign_id=?
      AND settling.mode=? AND settling.kind='entry' AND settling.provider_checkout_id IS NOT NULL AND settling.provider_closed_at IS NULL
      AND settling.expires_at>?
      AND NOT EXISTS (SELECT 1 FROM payment_events pe WHERE pe.order_id=settling.id))
    AND (SELECT COUNT(*) FROM payment_orders recent WHERE recent.company_id=? AND recent.campaign_id=?
      AND recent.mode=? AND recent.kind IN ${DAILY_LIMITED_KINDS} AND recent.created_at>? AND ${UNPAID_ATTEMPT("recent")})<?
    AND NOT ${UNAPPROVED_LOST_DISPUTE}
    AND (? IS NULL OR ${CONFIRMED_ENTRIES}+${HELD_ENTRIES}<?)`;

const identifierLike=(value:unknown):value is string=>
  typeof value==="string"&&value.length>0&&value.length<=100&&/^[A-Za-z0-9_-]+$/.test(value);

export class BusinessCheckoutService {
  readonly #db:Database;
  readonly #newId:()=>string;
  readonly #mode:CheckoutMode;

  constructor(db:Database,newId:()=>string=()=>crypto.randomUUID(),mode:CheckoutMode="test") {
    this.#db=db; this.#newId=newId; this.#mode=mode;
  }

  /**
   * The entry price this member's company would pay now, read through the same
   * gate as the payment step: a member of an approved company may see it, a
   * Viewer included; anybody else is refused uniformly.
   */
  async quote(accountId:string,companyId:unknown,now:number):Promise<QuoteResult> {
    const readiness=await new BusinessPaymentStepService(this.#db).readiness(accountId,companyId,false,this.#mode);
    if(readiness.status!=="ok")return readiness;
    if(!readiness.value.unlocked)return {status:"rejected",reason:"forbidden"};
    return {status:"ok",value:await this.#entryQuote(companyId as string,now),roleMayPay:readiness.value.roleMayPay};
  }

  async #entryQuote(companyId:string,now:number):Promise<EntryQuote> {
    // The active pricing version; or, while none has been stored, MASTER_PLAN
    // 2.4's launch pricing - the same pricing the site already shows then
    // (lib/preseason/runtime.ts) - which the first order stores before it.
    const row=await this.#db.prepare(`SELECT id,config_json AS config FROM pricing_versions
      WHERE campaign_id=? AND active=1`).bind(CHECKOUT_CAMPAIGN).first<{id:string;config:string}>();
    let pricing:Pricing;
    if(row){
      try { pricing=pricingSchema.parse(JSON.parse(row.config)); } catch { return {status:"pricing_missing"}; }
    } else pricing=launchPricing;
    const versionId=row?.id??launchPricing.id;
    const entered=await this.#db.prepare(`SELECT 1 AS found FROM founding_entries
      WHERE company_id=? AND campaign_id=? AND mode=?`).bind(companyId,CHECKOUT_CAMPAIGN,this.#mode).first();
    if(entered)return {status:"entered"};
    // A lost bank dispute blocks every new checkout until an operator approves
    // this company's re-entry. A refund on request, a won or an open dispute does not.
    const blocked=await this.#db.prepare(`SELECT ${UNAPPROVED_LOST_DISPUTE} AS blocked`)
      .bind(companyId,CHECKOUT_CAMPAIGN,this.#mode).first<{blocked:number}>();
    if(blocked?.blocked)return {status:"reentry_needs_approval"};
    // A checkout that ended with a session open and no payment recorded: its
    // payment may still be confirmed, so nothing new starts until it settles.
    const settling=await this.#db.prepare(`SELECT MAX(expires_at) AS expiresAt FROM payment_orders po
      WHERE po.company_id=? AND po.campaign_id=? AND po.mode=? AND po.kind='entry' AND po.provider_checkout_id IS NOT NULL
      AND po.provider_closed_at IS NULL
      AND po.expires_at<=? AND po.expires_at>?
      AND NOT EXISTS (SELECT 1 FROM payment_events pe WHERE pe.order_id=po.id)`)
      .bind(companyId,CHECKOUT_CAMPAIGN,this.#mode,now,now-CHECKOUT_SETTLE_MS).first<{expiresAt:number|null}>();
    if(settling?.expiresAt)return {status:"settling",until:settling.expiresAt+CHECKOUT_SETTLE_MS};
    const pending=await this.#db.prepare(`SELECT id AS orderId,amount_minor AS amountMinor,expires_at AS expiresAt,
      pricing_tier_id AS tierId FROM payment_orders po WHERE po.company_id=? AND po.campaign_id=? AND po.mode=?
      AND po.kind='entry' AND po.expires_at>? AND NOT ${releasedOrder("po")}
      AND NOT EXISTS (SELECT 1 FROM founding_entries fe WHERE fe.order_id=po.id)
      ORDER BY po.created_at DESC LIMIT 1`).bind(companyId,CHECKOUT_CAMPAIGN,this.#mode,now)
      .first<{orderId:string;amountMinor:number;expiresAt:number;tierId:string}>();
    const counts=await this.#db.prepare(`SELECT ${CONFIRMED_ENTRIES} AS confirmed,${HELD_ENTRIES} AS held`)
      .bind(CHECKOUT_CAMPAIGN,this.#mode,CHECKOUT_CAMPAIGN,this.#mode,now)
      .first<{confirmed:number;held:number}>();
    const confirmed=counts?.confirmed??0;
    // The company's own unpaid checkout is not a place ahead of it.
    const ahead=confirmed+(counts?.held??0)-(pending?1:0);
    let quote;
    try { quote=quoteEntry(pricing,ahead,now); } catch { return {status:"campaign_closed"}; }
    // A checkout still holding its place keeps the tier it was quoted.
    const tierId=pending?.tierId??quote.pricingTierId;
    const tier=pricing.tiers.find(candidate=>candidate.id===tierId)??pricing.tiers.find(candidate=>candidate.id===quote.pricingTierId)!;
    return {status:"quotable",pricingVersionId:versionId,launchPricing:!row,pricingTierId:tier.id,minimumMinor:tier.minimumMinor,
      currency:"EUR",tierCapacity:tier.throughOrdinal,foundingPlacesOpen:Math.max(0,pricing.foundingBadgeLimit-confirmed),
      pending:pending?{orderId:pending.orderId,amountMinor:pending.amountMinor,expiresAt:pending.expiresAt}:null};
  }

  /**
   * Starts - or resumes - the company's entry checkout.
   *
   * The terms must be accepted, literally, in their current version; the amount
   * must be a whole number of cents from the tier's minimum up to the provider's
   * limit. An unpaid checkout still holding its place is resumed, not repeated:
   * the provider returns the same session for the same order.
   */
  async start(accountId:string,input:{companyId:unknown;amountMinor:unknown;termsAccepted:unknown;termsVersion:unknown},
    now:number,provider:CheckoutProvider):Promise<CheckoutResult> {
    if(!identifierLike(input.companyId))return {status:"rejected",reason:"invalid_request"};
    if(input.termsAccepted!==true)return {status:"rejected",reason:"terms_required"};
    if(input.termsVersion!==BUSINESS_PAYMENT_TERMS_VERSION)return {status:"rejected",reason:"terms_version_stale"};
    const companyId=input.companyId;
    const read=await this.quote(accountId,companyId,now);
    if(read.status!=="ok")return {status:"rejected",reason:read.reason};
    // A Viewer may read the price; only an Owner or Admin may pay, or resume a payment.
    if(!read.roleMayPay)return {status:"rejected",reason:"forbidden"};
    const quote=read.value;
    if(quote.status==="settling")return {status:"rejected",reason:"payment_settling",quote};
    if(quote.status!=="quotable")return {status:"rejected",reason:quote.status};
    if(quote.pending){
      const order=await this.#order(quote.pending.orderId);
      if(!order)return {status:"rejected",reason:"forbidden"};
      return this.#session(accountId,order,provider,"resumed",now);
    }
    const amount=input.amountMinor;
    if(typeof amount!=="number"||!Number.isSafeInteger(amount)||amount<=0)return {status:"rejected",reason:"invalid_request"};
    if(amount<quote.minimumMinor)return {status:"rejected",reason:"amount_below_minimum",quote};
    if(amount>CHECKOUT_MAX_MINOR)return {status:"rejected",reason:"amount_too_large",quote};
    if(await unpaidAttemptsToday(this.#db,companyId,now,this.#mode)>=CHECKOUT_DAILY_LIMIT)return {status:"rejected",reason:"too_many_attempts"};

    const order:CheckoutOrder={id:this.#newId(),companyId,amountMinor:amount,currency:"EUR",
      pricingVersionId:quote.pricingVersionId,pricingTierId:quote.pricingTierId,kind:"entry",expiresAt:now+CHECKOUT_HOLD_MS,
      mode:this.#mode};
    const orderExists="EXISTS (SELECT 1 FROM payment_orders WHERE id=?)";
    await this.#db.batch([
      // Stores the launch pricing only while no pricing is active, and never
      // replaces a stored version; the order below then names a real row.
      ...(quote.launchPricing?[this.#db.prepare(`INSERT OR IGNORE INTO pricing_versions(id,campaign_id,config_json,active,created_at)
        SELECT ?,?,?,1,? WHERE NOT EXISTS (SELECT 1 FROM pricing_versions WHERE campaign_id=? AND active=1)`)
        .bind(launchPricing.id,CHECKOUT_CAMPAIGN,JSON.stringify(launchPricing),now,CHECKOUT_CAMPAIGN),
      // Storing a price is a money-configuration change, so it is audited -
      // once, by the batch that stored it. Another version may be activated
      // only after this one is deactivated (one active version per campaign).
      this.#db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'pricing.launch_stored',?,?,? WHERE EXISTS (SELECT 1 FROM pricing_versions WHERE id=? AND created_at=?)`)
        .bind(`pricing:${launchPricing.id}`,accountId,launchPricing.id,JSON.stringify({campaignId:CHECKOUT_CAMPAIGN,orderId:order.id}),now,
          launchPricing.id,now)]:[]),
      this.#db.prepare(INSERT_ORDER).bind(
        order.id,CHECKOUT_CAMPAIGN,this.#mode,amount,amount,order.pricingVersionId,order.pricingTierId,now,order.expiresAt,
        companyId,
        ...companyMayStartPaymentBindings(accountId,companyId),
        order.pricingVersionId,CHECKOUT_CAMPAIGN,
        companyId,CHECKOUT_CAMPAIGN,this.#mode,
        companyId,CHECKOUT_CAMPAIGN,this.#mode,now,
        companyId,CHECKOUT_CAMPAIGN,this.#mode,now-CHECKOUT_SETTLE_MS,
        companyId,CHECKOUT_CAMPAIGN,this.#mode,now-DAY_MS,CHECKOUT_DAILY_LIMIT,
        companyId,CHECKOUT_CAMPAIGN,this.#mode,
        quote.tierCapacity,CHECKOUT_CAMPAIGN,this.#mode,CHECKOUT_CAMPAIGN,this.#mode,now,quote.tierCapacity),
      this.#db.prepare(`INSERT INTO payment_terms_acceptances(order_id,account_id,company_id,terms_version,accepted_at)
        SELECT ?,?,?,?,? WHERE ${orderExists}`)
        .bind(order.id,accountId,companyId,BUSINESS_PAYMENT_TERMS_VERSION,now,order.id),
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'payment.checkout_started',?,?,? WHERE ${orderExists}`)
        .bind(this.#newId(),accountId,companyId,JSON.stringify({orderId:order.id,amountMinor:amount,currency:"EUR",
          pricingVersionId:order.pricingVersionId,pricingTierId:order.pricingTierId,mode:this.#mode,
          termsVersion:BUSINESS_PAYMENT_TERMS_VERSION}),now,order.id),
    ]);
    if(!await this.#order(order.id)){
      // Refused inside the batch: something changed between the read and the
      // write. A fresh quote says what; only a refusal of the member reads as
      // forbidden.
      const again=await this.quote(accountId,companyId,now);
      if(again.status!=="ok")return {status:"rejected",reason:again.reason};
      if(!again.roleMayPay)return {status:"rejected",reason:"forbidden"};
      const fresh=again.value;
      if(fresh.status==="settling")return {status:"rejected",reason:"payment_settling",quote:fresh};
      if(fresh.status!=="quotable")return {status:"rejected",reason:fresh.status};
      // Another tab or member started this company's checkout first: continue that one.
      if(fresh.pending){
        const pending=await this.#order(fresh.pending.orderId);
        if(pending)return this.#session(accountId,pending,provider,"resumed",now);
      }
      if(await unpaidAttemptsToday(this.#db,companyId,now,this.#mode)>=CHECKOUT_DAILY_LIMIT)return {status:"rejected",reason:"too_many_attempts"};
      return {status:"rejected",reason:"quote_changed",quote:fresh};
    }
    return this.#session(accountId,order,provider,"created",now);
  }

  #order(orderId:string):Promise<CheckoutOrder|null> { return loadCheckoutOrder(this.#db,orderId,"entry",this.#mode); }

  async #session(accountId:string,order:CheckoutOrder,provider:CheckoutProvider,status:"created"|"resumed",now:number):Promise<CheckoutResult> {
    const result=await openCheckoutSession(this.#db,order,provider,status,now,accountId);
    if(result.status==="rejected"){
      if(result.reason==="dispute_open")throw new Error("Unexpected entry checkout refusal");
      return {status:"rejected",reason:result.reason};
    }
    return result;
  }
}

/** One order of this kind in this mode, or null. Shared by entry and top-up checkouts. */
export async function loadCheckoutOrder(db:Database,orderId:string,kind:"entry"|"topup",
  mode:CheckoutMode="test"):Promise<CheckoutOrder|null> {
  const row=await db.prepare(`SELECT id,company_id AS companyId,amount_minor AS amountMinor,currency,
    pricing_version_id AS pricingVersionId,pricing_tier_id AS pricingTierId,kind,expires_at AS expiresAt,mode
    FROM payment_orders WHERE id=? AND kind=? AND mode=?`).bind(orderId,kind,mode)
    .first<CheckoutOrder>();
  return row&&row.currency==="EUR"?row:null;
}

  /**
   * Asks the provider for the order's checkout session and records its id once.
   * A provider failure leaves the order to expire and its place to free; trying
   * again resumes the same order.
   */
type CheckoutSessionRefusal="forbidden"|"provider_unavailable"|"reentry_needs_approval"|"dispute_open";
export type CheckoutSessionResult=
  |Extract<CheckoutResult,{status:"created"|"resumed"}>
  |{status:"rejected";reason:CheckoutSessionRefusal};

/** The winning session writes share caller, expiry and dispute guards for both order kinds. */
export async function openCheckoutSession(db:Database,order:CheckoutOrder,provider:CheckoutProvider,status:"created"|"resumed",now:number,
  accountId?:string):Promise<CheckoutSessionResult> {
  // Both kinds name the current authenticated caller, not the original payer.
  const entry=order.kind==="entry";
  if(!accountId)return {status:"rejected",reason:"forbidden"};
  // A test order never reaches a live provider, nor a live order a test one.
  if(provider.mode!==order.mode)return {status:"rejected",reason:"provider_unavailable"};
  // SQLite evaluates both now calls together at execution, after queue delays.
  // Neither an expired database hold nor a later caller clock may win.
  const kindAuthority=entry?`NOT ${releasedOrder("payment_orders")}`:`provider_closed_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM payment_events paid WHERE paid.order_id=payment_orders.id)
    AND EXISTS (SELECT 1 FROM founding_entries WHERE company_id=? AND campaign_id=? AND mode=?)
    AND NOT ${OPEN_DISPUTE}`;
  const authority=`id=? AND company_id=? AND campaign_id=? AND mode=? AND kind=? AND currency='EUR'
    AND expires_at>? AND expires_at>(CAST(strftime('%s','now') AS INTEGER)*1000
      + CAST(substr(strftime('%f','now'),4,3) AS INTEGER))
    AND ${COMPANY_MAY_START_PAYMENT} AND NOT ${UNAPPROVED_LOST_DISPUTE}
    AND ${kindAuthority}`;
  const companyBindings=[order.companyId,CHECKOUT_CAMPAIGN,order.mode];
  const authorityBindings=()=>[order.id,...companyBindings,order.kind,now,
    ...companyMayStartPaymentBindings(accountId!,order.companyId),
    ...companyBindings,...(entry?[]:[...companyBindings,...companyBindings])];
  // Preserve the company-wide refusal only for a caller with current standing.
  const refused=async():Promise<CheckoutSessionResult>=>{
    const row=await db.prepare(`SELECT CASE WHEN NOT ${COMPANY_MAY_START_PAYMENT} THEN 'forbidden'
      WHEN ${UNAPPROVED_LOST_DISPUTE} THEN 'reentry_needs_approval'
      ${entry?"":`WHEN ${OPEN_DISPUTE} THEN 'dispute_open'`} ELSE 'forbidden' END AS reason`)
      .bind(...companyMayStartPaymentBindings(accountId!,order.companyId),
        ...companyBindings,...(entry?[]:companyBindings)).first<{reason:CheckoutSessionRefusal}>();
    return {status:"rejected",reason:row?.reason??"forbidden"};
  };
  // This winning mutation also makes mutationDatabase revalidate the original
  // session, even when an existing provider session needs no changed values.
  const authorize=()=>db.prepare(`UPDATE payment_orders SET expires_at=expires_at WHERE ${authority}
    RETURNING provider_checkout_id AS checkout,expires_at AS expiresAt`)
    .bind(...authorityBindings()).first<{checkout:string|null;expiresAt:number}>();
  const before=await authorize();
  if(!before)return refused();
  let target={...order,expiresAt:before.expiresAt};
  // A late first session extends its hold only while the caller still has
  // authority. Compare the old expiry so competing resumes reload one winner.
  if(!before?.checkout&&target.expiresAt-now<CHECKOUT_MIN_SESSION_MS){
    const expiresAt=now+CHECKOUT_HOLD_MS;
    await db.prepare(`UPDATE payment_orders SET expires_at=? WHERE ${authority}
      AND provider_checkout_id IS NULL AND expires_at=?`)
      .bind(expiresAt,...authorityBindings(),target.expiresAt).all();
  }
  // Last authority/session checkpoint before external work; reload the winning
  // hold. A later revocation also refuses persistence and URL return.
  const permitted=await authorize();
  if(!permitted)return refused();
  target={...order,expiresAt:permitted.expiresAt};
  let session:{id:string;url:string};
  try { session=await provider.create(target); }
  catch(error) {
    // The provider's own error code, for operators: never the request or a secret.
    const {type,code,statusCode}=(error??{}) as {type?:unknown;code?:unknown;statusCode?:unknown};
    console.error("checkout_provider_failed",JSON.stringify({type,code,statusCode}));
    return {status:"rejected",reason:"provider_unavailable"};
  }
  // The same winning write rechecks authority/session and returns the canonical
  // session, even on replay. No unguarded read can authorize URL return.
  const stored=await db.prepare(`UPDATE payment_orders SET provider_checkout_id=COALESCE(provider_checkout_id,?)
    WHERE ${authority} RETURNING provider_checkout_id AS checkout`)
    .bind(session.id,...authorityBindings()).first<{checkout:string|null}>();
  if(!stored)return refused();
  // One order, one provider session: anything else is refused rather than followed.
  if(stored?.checkout!==session.id)return {status:"rejected",reason:"provider_unavailable"};
  return {status,orderId:order.id,url:session.url};
}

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
/** Test payments only: live credentials and live events are refused (lib/preseason/stripe-test.ts). */
export const CHECKOUT_MODE="test";
/** How long an entry checkout holds its place: the provider's shortest session, plus a margin. */
export const CHECKOUT_HOLD_MS=35*60*1000;
/** The provider's largest single euro amount. Whether support is capped at all is a founder decision. */
export const CHECKOUT_MAX_MINOR=99_999_999;

export type CheckoutOrder={id:string;companyId:string;amountMinor:number;currency:"EUR";
  pricingVersionId:string;pricingTierId:string;kind:"entry";expiresAt:number};
/** Creates (or, for the same order, returns again) the provider's checkout session. */
export type CheckoutProvider={create(order:CheckoutOrder):Promise<{id:string;url:string}>};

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
  |{status:"entered"|"pricing_missing"|"campaign_closed"};

export type QuoteResult=
  |{status:"ok";value:EntryQuote;roleMayPay:boolean}
  |{status:"rejected";reason:"forbidden"|"invalid_request"};

export type CheckoutRefusal="forbidden"|"invalid_request"|"terms_required"|"terms_version_stale"
  |"amount_below_minimum"|"amount_too_large"|"entered"|"pricing_missing"|"campaign_closed"
  |"quote_changed"|"provider_unavailable";

export type CheckoutResult=
  |{status:"created"|"resumed";orderId:string;url:string}
  |{status:"rejected";reason:CheckoutRefusal;quote?:EntryQuote};

const CONFIRMED_ENTRIES="(SELECT COUNT(*) FROM founding_entries WHERE campaign_id=? AND mode=?)";
const HELD_ENTRIES=`(SELECT COUNT(*) FROM payment_orders po WHERE po.campaign_id=? AND po.mode=?
  AND po.kind='entry' AND po.expires_at>?
  AND NOT EXISTS (SELECT 1 FROM founding_entries fe WHERE fe.order_id=po.id))`;

/**
 * The order, created only when every guard holds at the instant it is written:
 * the member may pay for this approved company, the pricing version is the
 * active one, the company has no confirmed entry and no unpaid entry still
 * holding a place, and - for a bounded tier - the places confirmed or held are
 * still fewer than the tier's last one.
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
      AND held.mode=? AND held.kind='entry' AND held.expires_at>?
      AND NOT EXISTS (SELECT 1 FROM founding_entries fe WHERE fe.order_id=held.id))
    AND (? IS NULL OR ${CONFIRMED_ENTRIES}+${HELD_ENTRIES}<?)`;

const identifierLike=(value:unknown):value is string=>
  typeof value==="string"&&value.length>0&&value.length<=100&&/^[A-Za-z0-9_-]+$/.test(value);

export class BusinessCheckoutService {
  readonly #db:Database;
  readonly #newId:()=>string;

  constructor(db:Database,newId:()=>string=()=>crypto.randomUUID()) { this.#db=db; this.#newId=newId; }

  /**
   * The entry price this member's company would pay now, read through the same
   * gate as the payment step: a member of an approved company may see it, a
   * Viewer included; anybody else is refused uniformly.
   */
  async quote(accountId:string,companyId:unknown,now:number):Promise<QuoteResult> {
    const readiness=await new BusinessPaymentStepService(this.#db).readiness(accountId,companyId);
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
      WHERE company_id=? AND campaign_id=? AND mode=?`).bind(companyId,CHECKOUT_CAMPAIGN,CHECKOUT_MODE).first();
    if(entered)return {status:"entered"};
    const pending=await this.#db.prepare(`SELECT id AS orderId,amount_minor AS amountMinor,expires_at AS expiresAt,
      pricing_tier_id AS tierId FROM payment_orders po WHERE po.company_id=? AND po.campaign_id=? AND po.mode=?
      AND po.kind='entry' AND po.expires_at>?
      AND NOT EXISTS (SELECT 1 FROM founding_entries fe WHERE fe.order_id=po.id)
      ORDER BY po.created_at DESC LIMIT 1`).bind(companyId,CHECKOUT_CAMPAIGN,CHECKOUT_MODE,now)
      .first<{orderId:string;amountMinor:number;expiresAt:number;tierId:string}>();
    const counts=await this.#db.prepare(`SELECT ${CONFIRMED_ENTRIES} AS confirmed,${HELD_ENTRIES} AS held`)
      .bind(CHECKOUT_CAMPAIGN,CHECKOUT_MODE,CHECKOUT_CAMPAIGN,CHECKOUT_MODE,now)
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
    if(quote.status!=="quotable")return {status:"rejected",reason:quote.status};
    if(quote.pending){
      const order=await this.#order(quote.pending.orderId);
      if(!order)return {status:"rejected",reason:"forbidden"};
      return this.#session(order,provider,"resumed");
    }
    const amount=input.amountMinor;
    if(typeof amount!=="number"||!Number.isSafeInteger(amount)||amount<=0)return {status:"rejected",reason:"invalid_request"};
    if(amount<quote.minimumMinor)return {status:"rejected",reason:"amount_below_minimum",quote};
    if(amount>CHECKOUT_MAX_MINOR)return {status:"rejected",reason:"amount_too_large",quote};

    const order:CheckoutOrder={id:this.#newId(),companyId,amountMinor:amount,currency:"EUR",
      pricingVersionId:quote.pricingVersionId,pricingTierId:quote.pricingTierId,kind:"entry",expiresAt:now+CHECKOUT_HOLD_MS};
    const orderExists="EXISTS (SELECT 1 FROM payment_orders WHERE id=?)";
    await this.#db.batch([
      // Stores the launch pricing only while no pricing is active, and never
      // replaces a stored version; the order below then names a real row.
      ...(quote.launchPricing?[this.#db.prepare(`INSERT OR IGNORE INTO pricing_versions(id,campaign_id,config_json,active,created_at)
        SELECT ?,?,?,1,? WHERE NOT EXISTS (SELECT 1 FROM pricing_versions WHERE campaign_id=? AND active=1)`)
        .bind(launchPricing.id,CHECKOUT_CAMPAIGN,JSON.stringify(launchPricing),now,CHECKOUT_CAMPAIGN)]:[]),
      this.#db.prepare(INSERT_ORDER).bind(
        order.id,CHECKOUT_CAMPAIGN,CHECKOUT_MODE,amount,amount,order.pricingVersionId,order.pricingTierId,now,order.expiresAt,
        companyId,
        ...companyMayStartPaymentBindings(accountId,companyId),
        order.pricingVersionId,CHECKOUT_CAMPAIGN,
        companyId,CHECKOUT_CAMPAIGN,CHECKOUT_MODE,
        companyId,CHECKOUT_CAMPAIGN,CHECKOUT_MODE,now,
        quote.tierCapacity,CHECKOUT_CAMPAIGN,CHECKOUT_MODE,CHECKOUT_CAMPAIGN,CHECKOUT_MODE,now,quote.tierCapacity),
      this.#db.prepare(`INSERT INTO payment_terms_acceptances(order_id,account_id,company_id,terms_version,accepted_at)
        SELECT ?,?,?,?,? WHERE ${orderExists}`)
        .bind(order.id,accountId,companyId,BUSINESS_PAYMENT_TERMS_VERSION,now,order.id),
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'payment.checkout_started',?,?,? WHERE ${orderExists}`)
        .bind(this.#newId(),accountId,companyId,JSON.stringify({orderId:order.id,amountMinor:amount,currency:"EUR",
          pricingVersionId:order.pricingVersionId,pricingTierId:order.pricingTierId,mode:CHECKOUT_MODE,
          termsVersion:BUSINESS_PAYMENT_TERMS_VERSION}),now,order.id),
    ]);
    if(!await this.#order(order.id)){
      // Refused inside the batch: the tier filled, or the member's standing or
      // the company's approval changed underneath. A new quote says which.
      const again=await this.quote(accountId,companyId,now);
      if(again.status==="ok"&&again.value.status==="quotable"&&!again.value.pending
        &&again.value.pricingTierId!==quote.pricingTierId)
        return {status:"rejected",reason:"quote_changed",quote:again.value};
      return {status:"rejected",reason:"forbidden"};
    }
    return this.#session(order,provider,"created");
  }

  async #order(orderId:string):Promise<CheckoutOrder|null> {
    const row=await this.#db.prepare(`SELECT id,company_id AS companyId,amount_minor AS amountMinor,currency,
      pricing_version_id AS pricingVersionId,pricing_tier_id AS pricingTierId,kind,expires_at AS expiresAt
      FROM payment_orders WHERE id=? AND kind='entry' AND mode=?`).bind(orderId,CHECKOUT_MODE)
      .first<CheckoutOrder>();
    return row&&row.currency==="EUR"?row:null;
  }

  /**
   * Asks the provider for the order's checkout session and records its id once.
   * A provider failure leaves the order to expire and its place to free; trying
   * again resumes the same order.
   */
  async #session(order:CheckoutOrder,provider:CheckoutProvider,status:"created"|"resumed"):Promise<CheckoutResult> {
    let session:{id:string;url:string};
    try { session=await provider.create(order); }
    catch { return {status:"rejected",reason:"provider_unavailable"}; }
    await this.#db.prepare(`UPDATE payment_orders SET provider_checkout_id=?
      WHERE id=? AND provider_checkout_id IS NULL`).bind(session.id,order.id).all();
    const stored=await this.#db.prepare("SELECT provider_checkout_id AS checkout FROM payment_orders WHERE id=?")
      .bind(order.id).first<{checkout:string|null}>();
    // One order, one provider session: anything else is refused rather than followed.
    if(stored?.checkout!==session.id)return {status:"rejected",reason:"provider_unavailable"};
    return {status,orderId:order.id,url:session.url};
  }
}

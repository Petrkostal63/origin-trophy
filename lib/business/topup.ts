import type { Database } from "../preseason/repository.ts";
import { PreseasonRepository } from "../preseason/repository.ts";
import { businessTopupMinimumMinor, pricingSchema, provisionalRankEffect, type ProvisionalRankEffect } from "../preseason/rules.ts";
import { BusinessPaymentStepService, COMPANY_MAY_START_PAYMENT, companyMayStartPaymentBindings } from "./payment-step.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "./payment-terms.ts";
import { TOPUP_UNDER_CAP, topupCapStanding, topupUnderCapBindings } from "./topup-cap.ts";
import {
  CHECKOUT_CAMPAIGN, CHECKOUT_DAILY_LIMIT, CHECKOUT_HOLD_MS, CHECKOUT_MAX_MINOR, CHECKOUT_SETTLE_MS, type CheckoutMode,
  DAILY_LIMITED_KINDS, DAY_MS, UNPAID_ATTEMPT, UNAPPROVED_LOST_DISPUTE, OPEN_DISPUTE, loadCheckoutOrder, openCheckoutSession, unpaidAttemptsToday,
  type CheckoutOrder, type CheckoutProvider, type CheckoutResult,
} from "./checkout.ts";

/**
 * P0.5 top-up, test mode: a company that already holds its entry adds more
 * promotional support.
 *
 * It is the entry checkout's sibling and shares its machinery: the same
 * authority (`COMPANY_MAY_START_PAYMENT`, decided inside the one guarded
 * statement that writes the order), the same payment terms accepted per order,
 * the same provider session, the same hold, settling window and
 * CHECKOUT_DAILY_LIMIT - entry and top-up checkouts share that one daily limit
 * (the safer default; whether top-ups deserve their own is a founder decision).
 *
 * What a top-up order never does: it takes no tier place, and it can never
 * create or remove the company's Founding place - reconciliation gives and
 * takes that place only for `kind='entry'` orders. It creates no payment event,
 * support record, ledger entry or rank credit either: only verified provider
 * state does, through the same PaymentReconciler, ledger and refund/chargeback
 * logic as an entry. A refund or lost dispute on a top-up therefore takes back
 * only that top-up's credit.
 *
 * The amount floor is the business top-up minimum, EUR 10.00 (founder-approved
 * 2026-10-05, issue #6; `BUSINESS_TOPUP_MINIMUM_MINOR`), or the active pricing
 * version's `minimumTopupMinor` if that is higher - EUR 1.00 is for individuals
 * only. `topupsEnabled=false` turns top-ups off. The Sponsored Founding Board
 * lists only companies with a live founding entry, so the provisional position
 * is shown only for a company that is listable by that rule.
 */
export const TOPUP_TIER_ID="topup";
export { OPEN_DISPUTE } from "./checkout.ts";

export type TopupQuote=
  |{status:"quotable";pricingVersionId:string;minimumMinor:number;maximumMinor:number;currency:"EUR";
    /** The company's place on the TEST board today, before any top-up. */
    standing:{currentSupportMinor:number;currentRank:number|null;boardSize:number;listable:boolean};
    /** This company's unpaid top-up still holding its hold, to resume rather than duplicate. */
    pending:{orderId:string;amountMinor:number;expiresAt:number}|null;
    /** The daily top-up cap now in force for this company (3, or an operator exception's) and how many new top-ups it may still start today. */
    dailyCap:number;dailyLeft:number}
  |{status:"no_entry"|"pricing_missing"|"campaign_closed"|"topups_disabled"}
  /** A dispute is open on one of this company's payments; no top-up starts until it is decided. */
  |{status:"dispute_open"}
  /** Any entry or top-up lost dispute requires a company-wide operator approval. */
  |{status:"reentry_needs_approval"}
  /** The company already holds its cap of top-ups for the last 24 hours (see topup-cap.ts); a new one starts only when one ages out or an operator grants an exception. */
  |{status:"topup_daily_cap";cap:number;used:number}
  /** A top-up checkout ended unconfirmed; a payment made just before may still be confirmed until `until`. */
  |{status:"settling";until:number};

export type TopupQuoteResult=
  |{status:"ok";value:TopupQuote;roleMayPay:boolean}
  |{status:"rejected";reason:"forbidden"|"invalid_request"};

export type TopupRefusal="forbidden"|"invalid_request"|"terms_required"|"terms_version_stale"|"amount_below_minimum"
  |"amount_too_large"|"no_entry"|"pricing_missing"|"campaign_closed"|"topups_disabled"|"quote_changed"
  |"provider_unavailable"|"too_many_attempts"|"payment_settling"|"dispute_open"|"topup_daily_cap"|"reentry_needs_approval";

export type TopupPreviewResult=
  |{status:"ok";effect:ProvisionalRankEffect;quote:Extract<TopupQuote,{status:"quotable"}>}
  |{status:"rejected";reason:TopupRefusal;quote?:TopupQuote};

/** `amountMinor` is the amount of the order the checkout is for, so the browser can say which amount it is paying. */
export type TopupResult=
  |(Extract<CheckoutResult,{status:"created"|"resumed"}>&{amountMinor:number})
  |{status:"rejected";reason:TopupRefusal;quote?:TopupQuote};

/** An unpaid top-up whose session is still open and unpaid: it holds its company's one open top-up. */
const OPEN_TOPUP=(alias:string)=>`${alias}.kind='topup' AND ${alias}.expires_at>? AND ${alias}.provider_closed_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM payment_events ope WHERE ope.order_id=${alias}.id)`;

/**
 * The order, created only when every guard holds at the instant it is written:
 * the member may pay for this approved company, the pricing version is the
 * active one, the company holds a founding entry, it has no other open unpaid
 * top-up and no ended top-up checkout whose payment may still be confirmed, and
 * it started fewer than CHECKOUT_DAILY_LIMIT unpaid checkout attempts (entry or
 * top-up; one that ended in confirmed money never counts) today, and no dispute
 * is open on any of its payments, and it holds fewer top-ups than its daily cap
 * (TOPUP_UNDER_CAP: confirmed or still-in-flight top-up orders in the last 24
 * hours against max(3, an active operator exception's cap); see topup-cap.ts).
 *
 * Bindings, in order: id, campaign, mode, amount, support, pricing version,
 * tier, created_at, expires_at | company | the payment authority
 * (companyMayStartPaymentBindings) | pricing version, campaign | company,
 * campaign, mode (founding entry) | company, campaign, mode, now (open top-up) |
 * company, campaign, mode, now-settle, now (settling top-up) | company,
 * campaign, mode, now-day, daily limit (unpaid attempts) | topupUnderCapBindings:
 * company, campaign, mode, company (execution-time top-up
 * cap) | company, campaign, mode (open dispute) | company, campaign, mode (lost dispute).
 */
const INSERT_TOPUP=`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,
  amount_minor,support_minor,currency,pricing_version_id,pricing_tier_id,provider_checkout_id,created_at,expires_at)
  SELECT ?,bp.participant_id,bp.company_id,?,?,'topup',?,?,'EUR',?,?,NULL,?,?
  FROM business_participants bp
  WHERE bp.company_id=?
    AND ${COMPANY_MAY_START_PAYMENT}
    AND EXISTS (SELECT 1 FROM pricing_versions WHERE id=? AND campaign_id=? AND active=1)
    AND EXISTS (SELECT 1 FROM founding_entries WHERE company_id=? AND campaign_id=? AND mode=?)
    AND NOT EXISTS (SELECT 1 FROM payment_orders held WHERE held.company_id=? AND held.campaign_id=? AND held.mode=?
      AND ${OPEN_TOPUP("held")})
    AND NOT EXISTS (SELECT 1 FROM payment_orders settling WHERE settling.company_id=? AND settling.campaign_id=?
      AND settling.mode=? AND settling.kind='topup' AND settling.provider_checkout_id IS NOT NULL AND settling.provider_closed_at IS NULL
      AND settling.expires_at>? AND settling.expires_at<=?
      AND NOT EXISTS (SELECT 1 FROM payment_events pe WHERE pe.order_id=settling.id))
    AND (SELECT COUNT(*) FROM payment_orders recent WHERE recent.company_id=? AND recent.campaign_id=?
      AND recent.mode=? AND recent.kind IN ${DAILY_LIMITED_KINDS} AND recent.created_at>? AND ${UNPAID_ATTEMPT("recent")})<?
    AND ${TOPUP_UNDER_CAP}
    AND NOT ${OPEN_DISPUTE}
    AND NOT ${UNAPPROVED_LOST_DISPUTE}`;

const identifierLike=(value:unknown):value is string=>
  typeof value==="string"&&value.length>0&&value.length<=100&&/^[A-Za-z0-9_-]+$/.test(value);

export class BusinessTopupService {
  readonly #db:Database;
  readonly #newId:()=>string;
  readonly #mode:CheckoutMode;

  constructor(db:Database,newId:()=>string=()=>crypto.randomUUID(),mode:CheckoutMode="test") {
    this.#db=db; this.#newId=newId; this.#mode=mode;
  }

  /**
   * The top-up terms this member's company has now, read through the same gate
   * as the payment step: a member of an approved company may see them, a Viewer
   * included; anybody else is refused uniformly.
   */
  async quote(accountId:string,companyId:unknown,now:number):Promise<TopupQuoteResult> {
    const readiness=await new BusinessPaymentStepService(this.#db).readiness(accountId,companyId,false,this.#mode);
    if(readiness.status!=="ok")return readiness;
    if(!readiness.value.unlocked)return {status:"rejected",reason:"forbidden"};
    return {status:"ok",value:await this.#quote(companyId as string,now),roleMayPay:readiness.value.roleMayPay};
  }

  async #board() {
    return new PreseasonRepository(this.#db).board({campaignId:CHECKOUT_CAMPAIGN,mode:this.#mode,currency:"EUR"});
  }

  /** The board's own rule: verified, ranking-eligible and holding a live founding entry. */
  async #listable(companyId:string):Promise<boolean> {
    const row=await this.#db.prepare(`SELECT verification,ranking_eligible AS eligible,
      EXISTS (SELECT 1 FROM founding_entries fe WHERE fe.company_id=companies.id AND fe.campaign_id=? AND fe.mode=?) AS entered
      FROM companies WHERE id=?`).bind(CHECKOUT_CAMPAIGN,this.#mode,companyId).first<{verification:string;eligible:number;entered:number}>();
    return row?.verification==="verified"&&Number(row.eligible)===1&&Number(row.entered)===1;
  }

  async #quote(companyId:string,now:number):Promise<TopupQuote> {
    const row=await this.#db.prepare(`SELECT id,config_json AS config FROM pricing_versions
      WHERE campaign_id=? AND active=1`).bind(CHECKOUT_CAMPAIGN).first<{id:string;config:string}>();
    // Unlike the entry, a top-up never stores pricing: the company's own entry did.
    if(!row)return {status:"pricing_missing"};
    let pricing;
    try { pricing=pricingSchema.parse(JSON.parse(row.config)); } catch { return {status:"pricing_missing"}; }
    const blocked=await this.#db.prepare(`SELECT ${UNAPPROVED_LOST_DISPUTE} AS blocked`)
      .bind(companyId,CHECKOUT_CAMPAIGN,this.#mode).first<{blocked:number}>();
    if(blocked?.blocked)return {status:"reentry_needs_approval"};
    const entered=await this.#db.prepare("SELECT 1 AS found FROM founding_entries WHERE company_id=? AND campaign_id=? AND mode=?")
      .bind(companyId,CHECKOUT_CAMPAIGN,this.#mode).first();
    if(!entered)return {status:"no_entry"};
    if(!pricing.topupsEnabled)return {status:"topups_disabled"};
    if(now<pricing.startsAt||(pricing.endsAt!==null&&now>=pricing.endsAt))return {status:"campaign_closed"};
    const disputed=await this.#db.prepare(`SELECT ${OPEN_DISPUTE} AS open`)
      .bind(companyId,CHECKOUT_CAMPAIGN,this.#mode).first<{open:number}>();
    if(disputed?.open)return {status:"dispute_open"};
    const settling=await this.#db.prepare(`SELECT MAX(expires_at) AS expiresAt FROM payment_orders po
      WHERE po.company_id=? AND po.campaign_id=? AND po.mode=? AND po.kind='topup' AND po.provider_checkout_id IS NOT NULL
      AND po.provider_closed_at IS NULL AND po.expires_at<=? AND po.expires_at>?
      AND NOT EXISTS (SELECT 1 FROM payment_events pe WHERE pe.order_id=po.id)`)
      .bind(companyId,CHECKOUT_CAMPAIGN,this.#mode,now,now-CHECKOUT_SETTLE_MS).first<{expiresAt:number|null}>();
    if(settling?.expiresAt)return {status:"settling",until:settling.expiresAt+CHECKOUT_SETTLE_MS};
    const pending=await this.#db.prepare(`SELECT id AS orderId,amount_minor AS amountMinor,expires_at AS expiresAt
      FROM payment_orders po WHERE po.company_id=? AND po.campaign_id=? AND po.mode=? AND ${OPEN_TOPUP("po")}
      ORDER BY po.created_at DESC LIMIT 1`).bind(companyId,CHECKOUT_CAMPAIGN,this.#mode,now)
      .first<{orderId:string;amountMinor:number;expiresAt:number}>();
    // A new top-up needs room under the daily cap; an open one is resumed whatever the count (it is already in it).
    const standing=await topupCapStanding(this.#db,companyId,now,this.#mode);
    const dailyLeft=Math.max(0,standing.cap-standing.used);
    if(dailyLeft===0&&!pending)return {status:"topup_daily_cap",cap:standing.cap,used:standing.used};
    const listable=await this.#listable(companyId);
    const effect=provisionalRankEffect(await this.#board(),companyId,businessTopupMinimumMinor(pricing),now,listable);
    return {status:"quotable",pricingVersionId:row.id,minimumMinor:businessTopupMinimumMinor(pricing),maximumMinor:CHECKOUT_MAX_MINOR,currency:"EUR",
      standing:{currentSupportMinor:effect.currentSupportMinor,currentRank:effect.currentRank,boardSize:effect.boardSize,listable},
      pending:pending??null,dailyCap:standing.cap,dailyLeft};
  }

  /**
   * Current support, the proposed top-up and its PROVISIONAL rank effect, all
   * computed here from persisted state - the browser sends only an amount.
   * Readable by any member of the approved company, a Viewer included; it
   * writes nothing.
   */
  async preview(accountId:string,input:{companyId:unknown;amountMinor:unknown},now:number):Promise<TopupPreviewResult> {
    if(!identifierLike(input.companyId))return {status:"rejected",reason:"invalid_request"};
    const read=await this.quote(accountId,input.companyId,now);
    if(read.status!=="ok")return {status:"rejected",reason:read.reason};
    const quote=read.value;
    if(quote.status==="settling")return {status:"rejected",reason:"payment_settling",quote};
    if(quote.status==="topup_daily_cap")return {status:"rejected",reason:"topup_daily_cap",quote};
    if(quote.status!=="quotable")return {status:"rejected",reason:quote.status};
    const amount=input.amountMinor;
    if(typeof amount!=="number"||!Number.isSafeInteger(amount)||amount<=0)return {status:"rejected",reason:"invalid_request"};
    if(amount<quote.minimumMinor)return {status:"rejected",reason:"amount_below_minimum",quote};
    if(amount>quote.maximumMinor)return {status:"rejected",reason:"amount_too_large",quote};
    const effect=provisionalRankEffect(await this.#board(),input.companyId,amount,now,quote.standing.listable);
    return {status:"ok",effect,quote};
  }

  /**
   * Starts - or resumes - the company's top-up checkout. The terms must be
   * accepted, literally, in their current version; the amount must be a whole
   * number of cents from the pricing's top-up minimum up to the provider's
   * limit. An open unpaid top-up is resumed, not repeated.
   */
  async start(accountId:string,input:{companyId:unknown;amountMinor:unknown;termsAccepted:unknown;termsVersion:unknown},
    now:number,provider:CheckoutProvider):Promise<TopupResult> {
    if(!identifierLike(input.companyId))return {status:"rejected",reason:"invalid_request"};
    if(input.termsAccepted!==true)return {status:"rejected",reason:"terms_required"};
    if(input.termsVersion!==BUSINESS_PAYMENT_TERMS_VERSION)return {status:"rejected",reason:"terms_version_stale"};
    const companyId=input.companyId;
    const read=await this.quote(accountId,companyId,now);
    if(read.status!=="ok")return {status:"rejected",reason:read.reason};
    // A Viewer may read the terms; only an Owner or Admin may pay, or resume a payment.
    if(!read.roleMayPay)return {status:"rejected",reason:"forbidden"};
    const quote=read.value;
    if(quote.status==="settling")return {status:"rejected",reason:"payment_settling",quote};
    if(quote.status==="topup_daily_cap")return {status:"rejected",reason:"topup_daily_cap",quote};
    if(quote.status!=="quotable")return {status:"rejected",reason:quote.status};
    const amount=input.amountMinor;
    if(typeof amount!=="number"||!Number.isSafeInteger(amount)||amount<=0)return {status:"rejected",reason:"invalid_request"};
    if(quote.pending){
      // The open top-up is for ITS amount. A different amount is never silently
      // swapped for it: refuse with the pending quote and let the person resume it knowingly.
      if(quote.pending.amountMinor!==amount)return {status:"rejected",reason:"quote_changed",quote};
      const order=await loadCheckoutOrder(this.#db,quote.pending.orderId,"topup",this.#mode);
      if(!order)return {status:"rejected",reason:"forbidden"};
      return this.#session(accountId,order,provider,"resumed",now);
    }
    if(amount<quote.minimumMinor)return {status:"rejected",reason:"amount_below_minimum",quote};
    if(amount>quote.maximumMinor)return {status:"rejected",reason:"amount_too_large",quote};
    if(await unpaidAttemptsToday(this.#db,companyId,now,this.#mode)>=CHECKOUT_DAILY_LIMIT)return {status:"rejected",reason:"too_many_attempts"};

    const order:CheckoutOrder={id:this.#newId(),companyId,amountMinor:amount,currency:"EUR",
      pricingVersionId:quote.pricingVersionId,pricingTierId:TOPUP_TIER_ID,kind:"topup",expiresAt:now+CHECKOUT_HOLD_MS,
      mode:this.#mode};
    const orderExists="EXISTS (SELECT 1 FROM payment_orders WHERE id=?)";
    await this.#db.batch([
      this.#db.prepare(INSERT_TOPUP).bind(
        order.id,CHECKOUT_CAMPAIGN,this.#mode,amount,amount,order.pricingVersionId,order.pricingTierId,now,order.expiresAt,
        companyId,
        ...companyMayStartPaymentBindings(accountId,companyId),
        order.pricingVersionId,CHECKOUT_CAMPAIGN,
        companyId,CHECKOUT_CAMPAIGN,this.#mode,
        companyId,CHECKOUT_CAMPAIGN,this.#mode,now,
        companyId,CHECKOUT_CAMPAIGN,this.#mode,now-CHECKOUT_SETTLE_MS,now,
        companyId,CHECKOUT_CAMPAIGN,this.#mode,now-DAY_MS,CHECKOUT_DAILY_LIMIT,
        ...topupUnderCapBindings(companyId,this.#mode),
        companyId,CHECKOUT_CAMPAIGN,this.#mode,
        companyId,CHECKOUT_CAMPAIGN,this.#mode),
      this.#db.prepare(`INSERT INTO payment_terms_acceptances(order_id,account_id,company_id,terms_version,accepted_at)
        SELECT ?,?,?,?,? WHERE ${orderExists}`)
        .bind(order.id,accountId,companyId,BUSINESS_PAYMENT_TERMS_VERSION,now,order.id),
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'payment.topup_started',?,?,? WHERE ${orderExists}`)
        .bind(this.#newId(),accountId,companyId,JSON.stringify({orderId:order.id,kind:"topup",amountMinor:amount,currency:"EUR",
          pricingVersionId:order.pricingVersionId,mode:this.#mode,termsVersion:BUSINESS_PAYMENT_TERMS_VERSION}),now,order.id),
    ]);
    if(!await loadCheckoutOrder(this.#db,order.id,"topup",this.#mode)){
      // Refused inside the batch: something changed between the read and the
      // write. A fresh quote says what; only a refusal of the member reads as forbidden.
      const again=await this.quote(accountId,companyId,now);
      if(again.status!=="ok")return {status:"rejected",reason:again.reason};
      if(!again.roleMayPay)return {status:"rejected",reason:"forbidden"};
      const fresh=again.value;
      if(fresh.status==="quotable"&&!fresh.pending){
        // Explain execution-time cap refusal even if the original request's
        // snapshot still showed an exception that expired while the batch waited.
        const standing=await topupCapStanding(this.#db,companyId,undefined,this.#mode);
        if(standing.used>=standing.cap)return {status:"rejected",reason:"topup_daily_cap",
          quote:{status:"topup_daily_cap",...standing}};
      }
      if(fresh.status==="settling")return {status:"rejected",reason:"payment_settling",quote:fresh};
      if(fresh.status==="topup_daily_cap")return {status:"rejected",reason:"topup_daily_cap",quote:fresh};
      if(fresh.status!=="quotable")return {status:"rejected",reason:fresh.status};
      // Another tab or member started this company's top-up first: continue that one.
      // ...but only for the same amount; a different one is refused with that quote.
      if(fresh.pending){
        if(fresh.pending.amountMinor!==amount)return {status:"rejected",reason:"quote_changed",quote:fresh};
        const pending=await loadCheckoutOrder(this.#db,fresh.pending.orderId,"topup",this.#mode);
        if(pending)return this.#session(accountId,pending,provider,"resumed",now);
      }
      if(await unpaidAttemptsToday(this.#db,companyId,now,this.#mode)>=CHECKOUT_DAILY_LIMIT)return {status:"rejected",reason:"too_many_attempts"};
      return {status:"rejected",reason:"quote_changed",quote:fresh};
    }
    return this.#session(accountId,order,provider,"created",now);
  }

  async #session(accountId:string,order:CheckoutOrder,provider:CheckoutProvider,status:"created"|"resumed",now:number):Promise<TopupResult> {
    const result=await openCheckoutSession(this.#db,order,provider,status,now,accountId);
    if(result.status==="rejected")return result;
    return {...result,amountMinor:order.amountMinor};
  }
}

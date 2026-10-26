import type { Database } from "../preseason/repository.ts";
import { CHECKOUT_DAILY_LIMIT, CHECKOUT_HOLD_MS, CHECKOUT_MAX_MINOR, DAY_MS, UNPAID_ATTEMPT, type CheckoutMode } from "../business/checkout.ts";
import { PEOPLE_BOARD } from "./board.ts";
import { PERSON_PAYMENT_TERMS_VERSION } from "./payment-terms.ts";

/**
 * People checkout (P0.3P; founder decision 2026-10-26: from EUR 10). An adult
 * whose People entry a reviewer approved, under an active reservation, pays
 * for sponsored visibility of that entry. Each payment is its own order in the
 * People launch campaign (migration 0047); there are no tiers or founding
 * places, so every order is a top-up of the person's own support.
 *
 * Like company checkout it creates only the order, the terms acceptance and an
 * audit row, all guarded inside the statement that writes the order; support,
 * ledger and board change only from verified provider state
 * (lib/preseason/reconcile.ts, which is participant-based and needs no
 * company). Refused at the write: anyone whose entry is not approved and
 * public-ready, a dispute open or lost on their payments, more than
 * CHECKOUT_DAILY_LIMIT unpaid attempts in a day, an inactive pricing (the
 * only campaign gate: People pricing has no end date). An unpaid checkout
 * still open is resumed rather than repeated. A payment confirmed after the
 * entry was withdrawn still reconciles (the money is real) but never ranks;
 * the operator overview lists it as a refund owed (review of #184).
 */
export const PERSON_PRICING_ID="people-eur-v1";
export const PERSON_TIER_ID="people-standard";
export const PERSON_MINIMUM_MINOR=1000;
const CAMPAIGN=PEOPLE_BOARD.campaignId;

export type PersonCheckoutOrder={id:string;companyId:null;amountMinor:number;currency:"EUR";pricingVersionId:string;
  pricingTierId:string;kind:"topup";expiresAt:number;mode:CheckoutMode;person:true};
export type PersonCheckoutProvider={mode:CheckoutMode;create(order:PersonCheckoutOrder):Promise<{id:string;url:string}>};
export type PersonCheckoutRefusal="invalid_request"|"terms_required"|"terms_version_stale"|"not_eligible"|"amount_below_minimum"
  |"amount_too_large"|"too_many_attempts"|"dispute_open"|"pricing_missing"|"provider_unavailable";
export type PersonCheckoutResult=|{status:"created"|"resumed";orderId:string;url:string}|{status:"rejected";reason:PersonCheckoutRefusal};

/** The person's participant id: one per account, fixed, never shown publicly. */
export const personParticipantId=(accountId:string)=>`person-${accountId}`;

/** An approved entry under an active reservation, on an enabled, verified account. Binding: account. */
const ELIGIBLE=`EXISTS (SELECT 1 FROM person_profiles pp
  JOIN person_name_reservations r ON r.id=pp.reservation_id AND r.account_id=pp.account_id AND r.released_at IS NULL
  JOIN accounts a ON a.id=pp.account_id AND a.disabled_at IS NULL AND a.email_verified_at IS NOT NULL
  WHERE pp.account_id=? AND pp.state='approved')`;
/** A dispute open, or money lost to one, on any of the participant's orders. Binding: participant. */
const DISPUTED=`EXISTS (SELECT 1 FROM payment_orders d LEFT JOIN support_records ds ON ds.order_id=d.id
  WHERE d.participant_id=? AND (ds.state='disputed' OR COALESCE((SELECT lp.lost_minor FROM payment_events lp WHERE lp.order_id=d.id
    ORDER BY lp.sequence DESC LIMIT 1),0)>0))`;
/** An unpaid, unclosed checkout still open. Bindings: participant, mode, now. */
const OPEN_ORDER=`SELECT id,amount_minor AS amountMinor,expires_at AS expiresAt FROM payment_orders o
  WHERE o.participant_id=? AND o.campaign_id='${CAMPAIGN}' AND o.mode=? AND o.expires_at>? AND o.provider_closed_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM payment_events pe WHERE pe.order_id=o.id) ORDER BY o.created_at DESC LIMIT 1`;

export class PersonCheckoutService {
  readonly #db:Database; readonly #newId:()=>string; readonly #mode:CheckoutMode;
  constructor(db:Database,newId:()=>string=()=>crypto.randomUUID(),mode:CheckoutMode="test") { this.#db=db;this.#newId=newId;this.#mode=mode; }

  async eligible(accountId:string):Promise<boolean> {
    return Boolean(await this.#db.prepare(`SELECT 1 AS ok WHERE ${ELIGIBLE}`).bind(accountId).first());
  }

  async start(accountId:string,input:{amountMinor:unknown;termsAccepted:unknown;termsVersion:unknown},now:number,
    provider:PersonCheckoutProvider):Promise<PersonCheckoutResult> {
    if(input.termsAccepted!==true)return {status:"rejected",reason:"terms_required"};
    if(input.termsVersion!==PERSON_PAYMENT_TERMS_VERSION)return {status:"rejected",reason:"terms_version_stale"};
    if(provider.mode!==this.#mode)return {status:"rejected",reason:"provider_unavailable"};
    if(!await this.eligible(accountId))return {status:"rejected",reason:"not_eligible"};
    const participant=personParticipantId(accountId);
    if(await this.#db.prepare(`SELECT 1 AS d WHERE ${DISPUTED}`).bind(participant).first())return {status:"rejected",reason:"dispute_open"};
    const open=await this.#db.prepare(OPEN_ORDER).bind(participant,this.#mode,now).first<{id:string;amountMinor:number;expiresAt:number}>();
    if(open)return this.#session(accountId,{id:open.id,companyId:null,amountMinor:Number(open.amountMinor),currency:"EUR",
      pricingVersionId:PERSON_PRICING_ID,pricingTierId:PERSON_TIER_ID,kind:"topup",expiresAt:Number(open.expiresAt),mode:this.#mode,person:true},
      provider,"resumed",now);
    const amount=input.amountMinor;
    if(typeof amount!=="number"||!Number.isSafeInteger(amount)||amount<=0)return {status:"rejected",reason:"invalid_request"};
    if(amount<PERSON_MINIMUM_MINOR)return {status:"rejected",reason:"amount_below_minimum"};
    if(amount>CHECKOUT_MAX_MINOR)return {status:"rejected",reason:"amount_too_large"};
    const order:PersonCheckoutOrder={id:this.#newId(),companyId:null,amountMinor:amount,currency:"EUR",pricingVersionId:PERSON_PRICING_ID,
      pricingTierId:PERSON_TIER_ID,kind:"topup",expiresAt:now+CHECKOUT_HOLD_MS,mode:this.#mode,person:true};
    const exists="EXISTS (SELECT 1 FROM payment_orders WHERE id=?)";
    await this.#db.batch([
      // The person's participant, published and ranking-eligible: the board still lists it only behind every gate.
      this.#db.prepare(`INSERT OR IGNORE INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,
          verification_state,moderation_state,ranking_eligible,created_at,updated_at)
        SELECT ?, 'person', ?, r.display_name, pp.country, pp.category, 'active', 'published', 'verified', 'clear', 1, ?, ?
        FROM person_profiles pp JOIN person_name_reservations r ON r.id=pp.reservation_id WHERE pp.account_id=? AND ${ELIGIBLE}`)
        .bind(participant,participant,now,now,accountId,accountId),
      this.#db.prepare(`INSERT OR IGNORE INTO person_participants(participant_id,owner_account_id,representation_state)
        SELECT ?, ?, 'self_verified' WHERE EXISTS (SELECT 1 FROM participants WHERE id=? AND type='person')`)
        .bind(participant,accountId,participant),
      this.#db.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,
          pricing_version_id,pricing_tier_id,provider_checkout_id,created_at,expires_at)
        SELECT ?, ?, NULL, ?, ?, 'topup', ?, ?, 'EUR', ?, ?, NULL, ?, ?
        WHERE ${ELIGIBLE}
          AND EXISTS (SELECT 1 FROM person_participants pp WHERE pp.participant_id=? AND pp.owner_account_id=?)
          AND EXISTS (SELECT 1 FROM pricing_versions WHERE id=? AND campaign_id=? AND active=1)
          AND NOT ${DISPUTED}
          AND NOT EXISTS (${OPEN_ORDER})
          AND (SELECT COUNT(*) FROM payment_orders recent WHERE recent.participant_id=? AND recent.campaign_id=? AND recent.mode=?
            AND recent.created_at>? AND ${UNPAID_ATTEMPT("recent")})<?`)
        .bind(order.id,participant,CAMPAIGN,this.#mode,amount,amount,PERSON_PRICING_ID,PERSON_TIER_ID,now,order.expiresAt,
          accountId,participant,accountId,PERSON_PRICING_ID,CAMPAIGN,participant,participant,this.#mode,now,
          participant,CAMPAIGN,this.#mode,now-DAY_MS,CHECKOUT_DAILY_LIMIT),
      this.#db.prepare(`INSERT INTO person_payment_terms_acceptances(order_id,account_id,terms_version,accepted_at) SELECT ?,?,?,? WHERE ${exists}`)
        .bind(order.id,accountId,PERSON_PAYMENT_TERMS_VERSION,now,order.id),
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'person_payment.checkout_started',?,?,? WHERE ${exists}`)
        .bind(this.#newId(),accountId,participant,JSON.stringify({orderId:order.id,amountMinor:amount,currency:"EUR",mode:this.#mode,
          termsVersion:PERSON_PAYMENT_TERMS_VERSION}),now,order.id),
    ]);
    if(!await this.#db.prepare("SELECT 1 AS ok FROM payment_orders WHERE id=?").bind(order.id).first()) {
      // Refused inside the batch: say why, from a fresh read.
      if(!await this.eligible(accountId))return {status:"rejected",reason:"not_eligible"};
      if(await this.#db.prepare(`SELECT 1 AS d WHERE ${DISPUTED}`).bind(participant).first())return {status:"rejected",reason:"dispute_open"};
      if(!await this.#db.prepare("SELECT 1 AS ok FROM pricing_versions WHERE id=? AND campaign_id=? AND active=1").bind(PERSON_PRICING_ID,CAMPAIGN).first())
        return {status:"rejected",reason:"pricing_missing"};
      const again=await this.#db.prepare(OPEN_ORDER).bind(participant,this.#mode,now).first<{id:string;amountMinor:number;expiresAt:number}>();
      if(again)return this.#session(accountId,{...order,id:again.id,amountMinor:Number(again.amountMinor),expiresAt:Number(again.expiresAt)},provider,"resumed",now);
      return {status:"rejected",reason:"too_many_attempts"};
    }
    return this.#session(accountId,order,provider,"created",now);
  }

  /** Opens (or reopens) the provider session; the order must still be open and the person still eligible. */
  async #session(accountId:string,order:PersonCheckoutOrder,provider:PersonCheckoutProvider,status:"created"|"resumed",now:number):Promise<PersonCheckoutResult> {
    const participant=personParticipantId(accountId);
    const authority=`id=? AND participant_id=? AND campaign_id='${CAMPAIGN}' AND mode=? AND kind='topup' AND expires_at>?
      AND provider_closed_at IS NULL AND NOT EXISTS (SELECT 1 FROM payment_events pe WHERE pe.order_id=payment_orders.id) AND ${ELIGIBLE}`;
    const bindings=[order.id,participant,order.mode,now,accountId];
    const authorized=await this.#db.prepare(`UPDATE payment_orders SET expires_at=expires_at WHERE ${authority} RETURNING id`)
      .bind(...bindings).first<{id:string}>();
    if(!authorized)return {status:"rejected",reason:"not_eligible"};
    let session:{id:string;url:string};
    try { session=await provider.create(order); }
    catch(error) {
      const {type,code,statusCode}=(error??{}) as {type?:unknown;code?:unknown;statusCode?:unknown};
      console.error("person_checkout_provider_failed",JSON.stringify({type,code,statusCode}));
      return {status:"rejected",reason:"provider_unavailable"};
    }
    const stored=await this.#db.prepare(`UPDATE payment_orders SET provider_checkout_id=COALESCE(provider_checkout_id,?) WHERE ${authority}
      RETURNING provider_checkout_id AS checkout`).bind(session.id,...bindings).first<{checkout:string|null}>();
    if(!stored||stored.checkout!==session.id)return {status:"rejected",reason:"provider_unavailable"};
    return {status,orderId:order.id,url:session.url};
  }
}

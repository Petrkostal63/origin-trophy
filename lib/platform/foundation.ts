import { z } from "zod";
import type { Database } from "../preseason/repository.ts";

const identifier=z.string().min(1).max(200);
const currency=z.string().regex(/^[A-Z]{3}$/);
const minorUnits=z.number().int().safe().positive();
export const participantType=z.enum(["business","person"]);
export const ledgerCategory=z.enum([
  "gross_support","eligible_rank_credit","reward_liability","platform_revenue","processor_fee",
  "reserve","refund","chargeback","advertising_revenue","games_revenue",
]);
export const ledgerDirection=z.enum(["credit","debit"]);

export type LedgerEntryInput={
  id:string;idempotencyKey:string;supportId?:string;orderId?:string;paymentEventId?:string;
  participantId?:string;category:z.infer<typeof ledgerCategory>;direction:z.infer<typeof ledgerDirection>;
  amountMinor:number;currency:string;effectiveAt:number;createdAt:number;metadata?:Record<string,unknown>;
};

const supportInput=z.object({
  id:identifier,universeId:identifier,recipientParticipantId:identifier,
  supporterAccountId:identifier.optional(),supporterParticipantId:identifier.optional(),
  source:z.enum(["self","third_party","operator_migration"]),orderId:identifier.optional(),
  grossMinor:minorUnits,currency,createdAt:z.number().int().safe().nonnegative(),
});

const ledgerInput=z.object({
  id:identifier,idempotencyKey:identifier,supportId:identifier.optional(),orderId:identifier.optional(),
  paymentEventId:identifier.optional(),participantId:identifier.optional(),category:ledgerCategory,
  direction:ledgerDirection,amountMinor:minorUnits,currency,
  effectiveAt:z.number().int().safe().nonnegative(),createdAt:z.number().int().safe().nonnegative(),
  metadata:z.record(z.string(),z.unknown()).default({}),
});

type StoredLedger={
  id:string;idempotencyKey:string;supportId:string|null;orderId:string|null;paymentEventId:string|null;
  participantId:string|null;category:string;direction:string;amountMinor:number;currency:string;
  effectiveAt:number;metadataJson:string;
};

const ledgerSelect=`SELECT id,idempotency_key AS idempotencyKey,support_id AS supportId,
  order_id AS orderId,payment_event_id AS paymentEventId,participant_id AS participantId,
  category,direction,amount_minor AS amountMinor,currency,effective_at AS effectiveAt,
  metadata_json AS metadataJson FROM commercial_ledger_entries`;

export class PlatformFoundationRepository {
  private readonly db:Database;
  constructor(db:Database) {this.db=db;}

  async featureFlag(key:string) {
    identifier.parse(key);
    const row=await this.db.prepare("SELECT enabled,config_json AS configJson FROM feature_flags WHERE key=?").bind(key)
      .first<{enabled:number|boolean;configJson:string}>();
    if(!row)return {enabled:false,config:{}};
    return {enabled:Boolean(row.enabled),config:JSON.parse(row.configJson) as Record<string,unknown>};
  }

  async participantUniverse(key:string) {
    identifier.parse(key);
    return this.db.prepare("SELECT id,key,participant_type AS participantType,campaign_id AS campaignId,mode,currency,state,tie_break_rule AS tieBreakRule FROM ranking_universes WHERE key=?")
      .bind(key).first<{id:string;key:string;participantType:"business"|"person";campaignId:string;mode:"test"|"live";currency:string;state:string;tieBreakRule:"earliest_attainment"}>();
  }

  async createSupport(input:z.input<typeof supportInput>) {
    const value=supportInput.parse(input);
    const scope=await this.db.prepare(`SELECT p.type AS participantType,u.participant_type AS universeType,u.currency,
      u.campaign_id AS campaignId,u.mode FROM participants p CROSS JOIN ranking_universes u WHERE p.id=? AND u.id=?`)
      .bind(value.recipientParticipantId,value.universeId)
      .first<{participantType:string;universeType:string;currency:string;campaignId:string;mode:string}>();
    if(!scope||scope.participantType!==scope.universeType)throw new Error("Participant does not belong to ranking universe");
    if(scope.currency!==value.currency)throw new Error("Support currency does not match ranking universe");
    if(value.source==="self"&&value.supporterParticipantId&&value.supporterParticipantId!==value.recipientParticipantId)
      throw new Error("Self support cannot name a different participant");
    // Ordinary support must be backed by canonical payment evidence. Only the
    // controlled operator_migration source may exist without an order, and that
    // source is the sole case the ledger ceiling will honour without evidence.
    if(!value.orderId&&value.source!=="operator_migration")
      throw new Error("Support requires payment order evidence");
    // Support that claims a payment order must agree with that order's immutable
    // evidence. Otherwise a caller could mint ranking support of any size, in any
    // universe, against an unrelated or advertising-only payment.
    if(value.orderId) {
      const order=await this.db.prepare(`SELECT participant_id AS participantId,campaign_id AS campaignId,mode,kind,
        support_minor AS supportMinor,currency FROM payment_orders WHERE id=?`).bind(value.orderId)
        .first<{participantId:string;campaignId:string;mode:string;kind:string;supportMinor:number;currency:string}>();
      if(!order)throw new Error("Support order evidence not found");
      if(order.kind!=="entry"&&order.kind!=="topup")throw new Error("Only entry or topup orders can create ranking support");
      if(order.participantId!==value.recipientParticipantId)throw new Error("Support order credits a different participant");
      if(order.currency!==value.currency)throw new Error("Support order currency does not match support");
      if(order.supportMinor!==value.grossMinor)throw new Error("Support amount does not match order support evidence");
      if(order.campaignId!==scope.campaignId||order.mode!==scope.mode)
        throw new Error("Support order scope does not match ranking universe");
    }
    await this.db.batch([
      this.db.prepare("INSERT INTO support_records(id,universe_id,recipient_participant_id,supporter_account_id,supporter_participant_id,source,order_id,gross_minor,currency,state,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,'pending',?,?)")
        .bind(value.id,value.universeId,value.recipientParticipantId,value.supporterAccountId??null,value.supporterParticipantId??null,
          value.source,value.orderId??null,value.grossMinor,value.currency,value.createdAt,value.createdAt),
      this.db.prepare("INSERT INTO participant_events(id,participant_id,universe_id,kind,deduplication_key,payload_json,occurred_at,created_at) VALUES (?,?,?,'support_created',?,?,?,?)")
        .bind(`event:${value.id}`,value.recipientParticipantId,value.universeId,`support-created:${value.id}`,JSON.stringify({supportId:value.id,source:value.source}),value.createdAt,value.createdAt),
    ]);
    return {id:value.id,state:"pending" as const};
  }

  // gross_minor is immutable historical gross support and is never reduced by a
  // refund, so it is not the ceiling. The ceiling is the currently eligible,
  // non-reversed payment evidence, using the same allocation policy the public
  // board already applies in preseason/rules.ts eligibleSupport(): a reversal
  // reduces eligible support first. Reading the highest-sequence event means a
  // stale redelivery cannot resurrect credit, and a later provider-confirmed
  // reinstatement raises the ceiling again on its own.
  //
  // Support with no order carries no payment evidence, so its own gross may
  // stand as the ceiling ONLY for the controlled operator_migration source.
  // An ordinary self or third_party record with no order gets a zero ceiling:
  // caller-supplied gross is not payment evidence and must never mint rank
  // credit. createSupport already refuses to write such a record, but the guard
  // does not assume it was the write path, so the rule is enforced here too.
  private static readonly ceilingSql=`CASE
    WHEN s.order_id IS NOT NULL THEN COALESCE((
      SELECT MAX(0,MIN(o.support_minor,e.confirmed_minor)-e.reversed_minor)
      FROM payment_orders o JOIN payment_events e ON e.order_id=o.id
      WHERE o.id=s.order_id AND e.sequence=(SELECT MAX(e2.sequence) FROM payment_events e2 WHERE e2.order_id=o.id)
    ),0)
    WHEN s.source='operator_migration' THEN s.gross_minor
    ELSE 0 END`;

  private static readonly netSql=`COALESCE((SELECT SUM(CASE l.direction WHEN 'credit' THEN l.amount_minor ELSE -l.amount_minor END)
    FROM commercial_ledger_entries l
    WHERE l.support_id=s.id AND l.category='eligible_rank_credit' AND l.idempotency_key<>?),0)`;

  // The bound is evaluated inside the INSERT rather than read first and written
  // after, so two racing credits cannot both observe a stale sum and both commit.
  //
  // A credit must land within the ceiling. A debit only has to stay at or above
  // zero: when a refund drops the ceiling below the credit already granted, the
  // correcting debits must remain possible, and refusing them would strand the
  // stale credit the refund is supposed to remove.
  private rankCreditGuard() {
    return `EXISTS (SELECT 1 FROM (
      SELECT s.state AS state,p.ranking_eligible AS eligible,
        ${PlatformFoundationRepository.netSql} AS net,
        ${PlatformFoundationRepository.ceilingSql} AS ceiling
      FROM support_records s JOIN participants p ON p.id=s.recipient_participant_id
      WHERE s.id=? AND s.recipient_participant_id=? AND s.currency=?) v
      WHERE ((?='credit' AND v.state='confirmed' AND v.eligible=1)
          OR (?='debit' AND v.state IN ('confirmed','partially_reversed','reversed','disputed')))
        AND (v.net + (CASE ? WHEN 'credit' THEN ? ELSE -? END)) >= 0
        AND (?='debit' OR (v.net + ?) <= v.ceiling))`;
  }

  // Reconstructs why a guarded insert was refused. Only runs on the failure
  // path, so it cannot widen the race the guard closes.
  private async rankCreditRefusal(value:z.infer<typeof ledgerInput>) {
    const support=await this.db.prepare(`SELECT s.state,s.currency,s.recipient_participant_id AS participantId,
      COALESCE(p.ranking_eligible,0) AS rankingEligible,
      ${PlatformFoundationRepository.netSql} AS netMinor,
      ${PlatformFoundationRepository.ceilingSql} AS ceilingMinor
      FROM support_records s LEFT JOIN participants p ON p.id=s.recipient_participant_id WHERE s.id=?`)
      .bind(value.idempotencyKey,value.supportId??"")
      .first<{state:string;currency:string;participantId:string;rankingEligible:number;netMinor:number;ceilingMinor:number}>();
    if(!support||support.participantId!==value.participantId||support.currency!==value.currency)
      return new Error("Rank credit requires matching confirmed support");
    if(value.direction==="credit") {
      if(support.state!=="confirmed")return new Error("Rank credit requires matching confirmed support");
      if(!support.rankingEligible)return new Error("Rank credit requires a ranking-eligible participant");
    }
    const net=support.netMinor+(value.direction==="credit"?value.amountMinor:-value.amountMinor);
    if(net<0)return new Error("Rank credit removal would drive net credit below zero");
    if(value.direction==="credit"&&net>support.ceilingMinor)
      return new Error("Rank credit would exceed confirmed eligible support");
    return new Error("Rank credit refused by eligibility invariant");
  }

  async appendLedger(input:LedgerEntryInput) {
    const value=ledgerInput.parse(input);
    const columns="id,idempotency_key,support_id,order_id,payment_event_id,participant_id,category,direction,amount_minor,currency,effective_at,created_at,metadata_json";
    const row=[value.id,value.idempotencyKey,value.supportId??null,value.orderId??null,value.paymentEventId??null,
      value.participantId??null,value.category,value.direction,value.amountMinor,value.currency,value.effectiveAt,
      value.createdAt,JSON.stringify(value.metadata)];
    if(value.category==="eligible_rank_credit") {
      if(!value.supportId||!value.participantId)throw new Error("Rank credit requires support and recipient participant");
      await this.db.prepare(`INSERT OR IGNORE INTO commercial_ledger_entries(${columns}) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ${this.rankCreditGuard()}`)
        .bind(...row,value.idempotencyKey,value.supportId,value.participantId,value.currency,
          value.direction,value.direction,value.direction,value.amountMinor,value.amountMinor,
          value.direction,value.amountMinor).all();
    } else if(value.category==="reward_liability") {
      await this.db.prepare(`INSERT OR IGNORE INTO commercial_ledger_entries(${columns}) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?
        WHERE EXISTS (SELECT 1 FROM reward_policy_versions rp JOIN support_records s ON s.universe_id=rp.universe_id WHERE s.id=? AND rp.active=1)`)
        .bind(...row,value.supportId??"").all();
    } else {
      await this.db.prepare(`INSERT OR IGNORE INTO commercial_ledger_entries(${columns}) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(...row).all();
    }
    const stored=await this.db.prepare(ledgerSelect+" WHERE idempotency_key=?").bind(value.idempotencyKey).first<StoredLedger>();
    if(!stored) {
      if(value.category==="eligible_rank_credit")throw await this.rankCreditRefusal(value);
      if(value.category==="reward_liability")throw new Error("No active reward policy");
    }
    const fingerprint=JSON.stringify([value.supportId??null,value.orderId??null,value.paymentEventId??null,value.participantId??null,
      value.category,value.direction,value.amountMinor,value.currency,value.effectiveAt,JSON.stringify(value.metadata)]);
    const storedFingerprint=stored&&JSON.stringify([stored.supportId,stored.orderId,stored.paymentEventId,stored.participantId,
      stored.category,stored.direction,stored.amountMinor,stored.currency,stored.effectiveAt,stored.metadataJson]);
    if(!stored||storedFingerprint!==fingerprint)throw new Error("Conflicting ledger replay; operator reconciliation required");
    return stored;
  }

  async audit(input:{id:string;actorId?:string;action:string;targetId:string;details?:Record<string,unknown>;createdAt:number}) {
    const id=identifier.parse(input.id),action=identifier.parse(input.action),targetId=identifier.parse(input.targetId);
    const detailsJson=JSON.stringify(input.details??{});
    await this.db.prepare("INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,?,?,?,?)")
      .bind(id,input.actorId??null,action,targetId,detailsJson,input.createdAt).all();
    const stored=await this.db.prepare("SELECT actor_id AS actorId,action,target_id AS targetId,details_json AS detailsJson,created_at AS createdAt FROM audit_events WHERE id=?")
      .bind(id).first<{actorId:string|null;action:string;targetId:string;detailsJson:string;createdAt:number}>();
    if(!stored||stored.actorId!==(input.actorId??null)||stored.action!==action||stored.targetId!==targetId||stored.detailsJson!==detailsJson||stored.createdAt!==input.createdAt)
      throw new Error("Conflicting audit replay; operator reconciliation required");
  }
}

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
    const scope=await this.db.prepare("SELECT p.type AS participantType,u.participant_type AS universeType,u.currency FROM participants p CROSS JOIN ranking_universes u WHERE p.id=? AND u.id=?")
      .bind(value.recipientParticipantId,value.universeId).first<{participantType:string;universeType:string;currency:string}>();
    if(!scope||scope.participantType!==scope.universeType)throw new Error("Participant does not belong to ranking universe");
    if(scope.currency!==value.currency)throw new Error("Support currency does not match ranking universe");
    if(value.source==="self"&&value.supporterParticipantId&&value.supporterParticipantId!==value.recipientParticipantId)
      throw new Error("Self support cannot name a different participant");
    await this.db.batch([
      this.db.prepare("INSERT INTO support_records(id,universe_id,recipient_participant_id,supporter_account_id,supporter_participant_id,source,order_id,gross_minor,currency,state,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,'pending',?,?)")
        .bind(value.id,value.universeId,value.recipientParticipantId,value.supporterAccountId??null,value.supporterParticipantId??null,
          value.source,value.orderId??null,value.grossMinor,value.currency,value.createdAt,value.createdAt),
      this.db.prepare("INSERT INTO participant_events(id,participant_id,universe_id,kind,deduplication_key,payload_json,occurred_at,created_at) VALUES (?,?,?,'support_created',?,?,?,?)")
        .bind(`event:${value.id}`,value.recipientParticipantId,value.universeId,`support-created:${value.id}`,JSON.stringify({supportId:value.id,source:value.source}),value.createdAt,value.createdAt),
    ]);
    return {id:value.id,state:"pending" as const};
  }

  async appendLedger(input:LedgerEntryInput) {
    const value=ledgerInput.parse(input);
    if(value.category==="eligible_rank_credit") {
      if(!value.supportId||!value.participantId)throw new Error("Rank credit requires support and recipient participant");
      const support=await this.db.prepare("SELECT state,currency,recipient_participant_id AS participantId FROM support_records WHERE id=?")
        .bind(value.supportId).first<{state:string;currency:string;participantId:string}>();
      if(!support||support.state!=="confirmed"||support.currency!==value.currency||support.participantId!==value.participantId)
        throw new Error("Rank credit requires matching confirmed support");
    }
    if(value.category==="reward_liability") {
      const active=await this.db.prepare("SELECT 1 FROM reward_policy_versions rp JOIN support_records s ON s.universe_id=rp.universe_id WHERE s.id=? AND rp.active=1")
        .bind(value.supportId??"").first();
      if(!active)throw new Error("No active reward policy");
    }
    await this.db.prepare("INSERT OR IGNORE INTO commercial_ledger_entries(id,idempotency_key,support_id,order_id,payment_event_id,participant_id,category,direction,amount_minor,currency,effective_at,created_at,metadata_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(value.id,value.idempotencyKey,value.supportId??null,value.orderId??null,value.paymentEventId??null,
        value.participantId??null,value.category,value.direction,value.amountMinor,value.currency,value.effectiveAt,value.createdAt,JSON.stringify(value.metadata)).all();
    const stored=await this.db.prepare(ledgerSelect+" WHERE idempotency_key=?").bind(value.idempotencyKey).first<StoredLedger>();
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

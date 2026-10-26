import { calculateBoard, validateEvent, type Company, type Order, type PaymentEvent, type Pricing, pricingSchema } from "./rules.ts";

export interface Statement {
  bind(...values:unknown[]):Statement;
  all<T>():Promise<{results:T[]}>;
  first<T>():Promise<T|null>;
}
export interface Database {
  prepare(sql:string):Statement;
  batch<T>(statements:Statement[]):Promise<Array<{results:T[]}>>;
}
const orderSelect = "SELECT id, company_id AS companyId, campaign_id AS campaignId, mode, kind, amount_minor AS amountMinor, support_minor AS supportMinor, currency FROM payment_orders";
const eventSelect = "SELECT id, provider_event_id AS providerEventId, order_id AS orderId, sequence, kind, confirmed_minor AS confirmedMinor, reversed_minor AS reversedMinor, occurred_at AS occurredAt, recorded_at AS recordedAt, payload_hash AS payloadHash FROM payment_events";
const companySelect = "SELECT id, slug, name, country, sector, summary, website, verification, ranking_eligible AS rankingEligible FROM companies";

export class PreseasonRepository {
  private readonly db:Database;
  constructor(db:Database) { this.db=db; }
  async board(scope:{campaignId:string;mode:"test"|"live";currency:string}) {
    const result=await this.db.batch<Company|Order|PaymentEvent|{companyId:string}>([
      this.db.prepare(companySelect),
      this.db.prepare(orderSelect+" WHERE campaign_id = ? AND mode = ? AND currency = ?").bind(scope.campaignId,scope.mode,scope.currency),
      this.db.prepare(eventSelect+" WHERE order_id IN (SELECT id FROM payment_orders WHERE campaign_id = ? AND mode = ? AND currency = ?)").bind(scope.campaignId,scope.mode,scope.currency),
      // Who holds a live founding entry: the board lists nobody else.
      this.db.prepare("SELECT company_id AS companyId FROM founding_entries WHERE campaign_id = ? AND mode = ?").bind(scope.campaignId,scope.mode),
    ]);
    const live=new Set((result[3].results as unknown as {companyId:string}[]).map(row=>row.companyId));
    return calculateBoard(result[0].results as Company[],result[1].results as Order[],result[2].results as PaymentEvent[],scope,live);
  }
  /**
   * How many Founding Ten badges a campaign has given: confirmed founding
   * entries flagged founding_ten, and nothing else - not pending orders, not
   * later entries. What the homepage's "places open" counts down from.
   */
  /** The entry ordinals confirmed in a campaign: what each price tier counts its taken places from. */
  async entryOrdinals(scope:{campaignId:string;mode:"test"|"live"}):Promise<number[]> {
    const rows=await this.db.prepare("SELECT ordinal FROM founding_entries WHERE campaign_id = ? AND mode = ?")
      .bind(scope.campaignId,scope.mode).all<{ordinal:number}>();
    return rows.results.map(row=>Number(row.ordinal));
  }
  async foundingTenTaken(scope:{campaignId:string;mode:"test"|"live"}):Promise<number> {
    const row=await this.db.prepare("SELECT COUNT(*) AS taken FROM founding_entries WHERE campaign_id = ? AND mode = ? AND founding_ten = 1")
      .bind(scope.campaignId,scope.mode).first<{taken:number}>();
    return Number(row?.taken??0);
  }
  /**
   * Who holds each Founding Ten seat, in seat order: the companies of the
   * confirmed founding entries flagged founding_ten. The page shows a name only
   * for a holder that is also on the public board (lib/rankings/view.ts), so a
   * refunded entry never names anyone.
   */
  async foundingTenHolders(scope:{campaignId:string;mode:"test"|"live"}):Promise<{ordinal:number;companyId:string}[]> {
    const rows=await this.db.prepare("SELECT ordinal, company_id AS companyId FROM founding_entries WHERE campaign_id = ? AND mode = ? AND founding_ten = 1 ORDER BY ordinal")
      .bind(scope.campaignId,scope.mode).all<{ordinal:number;companyId:string}>();
    return rows.results.map(row=>({ordinal:Number(row.ordinal),companyId:row.companyId}));
  }
  /**
   * Companies with a confirmed founding entry in a campaign, whatever tier they
   * entered in: the real count the launch milestones are measured against.
   */
  async confirmedEntryCount(scope:{campaignId:string;mode:"test"|"live"}):Promise<number> {
    const row=await this.db.prepare("SELECT COUNT(*) AS n FROM founding_entries WHERE campaign_id = ? AND mode = ?")
      .bind(scope.campaignId,scope.mode).first<{n:number}>();
    return Number(row?.n??0);
  }
  /** When the Nth company's entry was confirmed (1-based), or null while fewer than N have been. */
  async nthEntryConfirmedAt(scope:{campaignId:string;mode:"test"|"live"},n:number):Promise<number|null> {
    if(!Number.isSafeInteger(n)||n<1)return null;
    const row=await this.db.prepare(`SELECT confirmed_at AS at FROM founding_entries WHERE campaign_id = ? AND mode = ?
      ORDER BY ordinal LIMIT 1 OFFSET ?`).bind(scope.campaignId,scope.mode,n-1).first<{at:number}>();
    return row?Number(row.at):null;
  }
  async pricing(campaignId:string):Promise<Pricing|null> {
    const row=await this.db.prepare("SELECT config_json FROM pricing_versions WHERE campaign_id = ? AND active = 1").bind(campaignId).first<{config_json:string}>();
    return row?pricingSchema.parse(JSON.parse(row.config_json)):null;
  }
  // Internal service only. Call ONLY after provider signature verification and canonical
  // cumulative payment state retrieval. No public route accepts this normalized object.
  async appendVerifiedPaymentState(event:PaymentEvent) {
    const order=await this.db.prepare(orderSelect+" WHERE id = ?").bind(event.orderId).first<Order>();
    if(!order)throw new Error("Unknown order");
    validateEvent(order,event);
    await this.db.batch([
      this.db.prepare("INSERT OR IGNORE INTO payment_events (id, provider_event_id, order_id, sequence, kind, confirmed_minor, reversed_minor, occurred_at, recorded_at, payload_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(event.id,event.providerEventId,event.orderId,event.sequence,event.kind,event.confirmedMinor,event.reversedMinor,event.occurredAt,event.recordedAt,event.payloadHash),
      this.db.prepare("INSERT OR IGNORE INTO audit_events (id, actor_id, action, target_id, details_json, created_at) SELECT ?, NULL, 'payment.state', order_id, ?, ? FROM payment_events WHERE id = ? AND provider_event_id = ?")
        .bind("payment:"+event.id,JSON.stringify({providerEventId:event.providerEventId,sequence:event.sequence}),event.recordedAt,event.id,event.providerEventId),
    ]);
    const stored=await this.db.prepare(eventSelect+" WHERE provider_event_id = ?").bind(event.providerEventId).first<PaymentEvent>();
    if(!stored||stored.orderId!==event.orderId||stored.sequence!==event.sequence||stored.kind!==event.kind||
      stored.confirmedMinor!==event.confirmedMinor||stored.reversedMinor!==event.reversedMinor||
      stored.payloadHash!==event.payloadHash||stored.occurredAt!==event.occurredAt)
      throw new Error("Conflicting payment event; operator reconciliation required");
  }
}

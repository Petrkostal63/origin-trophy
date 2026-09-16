import {z} from "zod";
import type {Database} from "../preseason/repository.ts";

const id=z.string().regex(/^[A-Za-z0-9:_-]{1,200}$/);
const address=z.string().trim().email().max(254).transform(value=>value.toLowerCase());
const renderValue=z.union([z.string().max(4000),z.number().finite(),z.boolean(),z.null()]);
const renderData=z.record(z.string().regex(/^[a-z][A-Za-z0-9]{0,63}$/),renderValue).superRefine((value,context)=>{
  for(const key of Object.keys(value))if(/token|secret|password/i.test(key))
    context.addIssue({code:"custom",message:"Sensitive values do not belong in email outbox"});
});
const enqueueSchema=z.object({
  id,deduplicationKey:id,kind:id,templateKey:id,templateVersion:z.number().int().positive(),
  recipientAccountId:id.optional(),recipientEmail:address,relatedType:id.optional(),relatedId:id.optional(),
  renderData:renderData.default({}),createdAt:z.number().int().safe().nonnegative(),
}).strict();

export type EmailIntent=z.input<typeof enqueueSchema>;
export type ClaimedEmail={
  id:string;deduplicationKey:string;kind:string;templateKey:string;templateVersion:number;
  recipientAccountId:string|null;recipientEmail:string;relatedType:string|null;relatedId:string|null;
  payloadJson:string;retryCount:number;
};
type DeliveryEvent={id:string;provider:"resend";providerEventId:string;providerMessageId:string;
  kind:"delivered"|"bounced"|"complained";occurredAt:number;receivedAt:number;payloadHash:string};

export class EmailOutboxRepository {
  private readonly db:Database;
  constructor(db:Database){this.db=db;}

  async enqueue(input:EmailIntent) {
    const value=enqueueSchema.parse(input),payloadJson=JSON.stringify(value.renderData);
    const suppressed=await this.db.prepare("SELECT 1 FROM email_suppressions WHERE email=?").bind(value.recipientEmail).first();
    const state=suppressed?"suppressed":"pending";
    await this.db.prepare("INSERT OR IGNORE INTO outbox(id,deduplication_key,kind,template_key,template_version,recipient_account_id,recipient_email,related_type,related_id,payload_json,state,next_attempt_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(value.id,value.deduplicationKey,value.kind,value.templateKey,value.templateVersion,value.recipientAccountId??null,
        value.recipientEmail,value.relatedType??null,value.relatedId??null,payloadJson,state,value.createdAt,value.createdAt,value.createdAt).all();
    const stored=await this.db.prepare("SELECT id,kind,template_key AS templateKey,template_version AS templateVersion,recipient_account_id AS recipientAccountId,recipient_email AS recipientEmail,related_type AS relatedType,related_id AS relatedId,payload_json AS payloadJson,state,created_at AS createdAt FROM outbox WHERE deduplication_key=?")
      .bind(value.deduplicationKey).first<{id:string;kind:string;templateKey:string;templateVersion:number;recipientAccountId:string|null;recipientEmail:string;relatedType:string|null;relatedId:string|null;payloadJson:string;state:string;createdAt:number}>();
    const expected=JSON.stringify([value.kind,value.templateKey,value.templateVersion,value.recipientAccountId??null,value.recipientEmail,value.relatedType??null,value.relatedId??null,payloadJson,value.createdAt]);
    const actual=stored&&JSON.stringify([stored.kind,stored.templateKey,stored.templateVersion,stored.recipientAccountId,stored.recipientEmail,stored.relatedType,stored.relatedId,stored.payloadJson,stored.createdAt]);
    if(!stored||actual!==expected)throw new Error("Conflicting email intent replay");
    return {id:stored.id,state:stored.state};
  }

  async claim(idValue:string,leaseToken:string,now:number,leaseMilliseconds=60_000):Promise<ClaimedEmail|null> {
    id.parse(idValue);id.parse(leaseToken);
    if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(leaseMilliseconds)||leaseMilliseconds<1_000||leaseMilliseconds>300_000)
      throw new Error("Invalid email lease");
    return this.db.prepare(`UPDATE outbox SET state='leased',lease_token=?,leased_until=?,updated_at=? WHERE id=?
      AND ((state IN ('pending','retry') AND next_attempt_at<=?) OR (state='leased' AND leased_until<?)) RETURNING
      id,deduplication_key AS deduplicationKey,kind,template_key AS templateKey,template_version AS templateVersion,
      recipient_account_id AS recipientAccountId,recipient_email AS recipientEmail,related_type AS relatedType,
      related_id AS relatedId,payload_json AS payloadJson,retry_count AS retryCount`)
      .bind(leaseToken,now+leaseMilliseconds,now,idValue,now,now).first<ClaimedEmail>();
  }

  async markAccepted(idValue:string,leaseToken:string,provider:"resend",providerMessageId:string,now:number) {
    id.parse(providerMessageId);
    const row=await this.db.prepare("UPDATE outbox SET state='accepted',provider=?,provider_message_id=?,lease_token=NULL,leased_until=NULL,last_error_category=NULL,updated_at=? WHERE id=? AND state='leased' AND lease_token=? RETURNING id")
      .bind(provider,providerMessageId,now,idValue,leaseToken).first();
    if(!row)throw new Error("Email lease lost");
  }

  async markCaptured(idValue:string,leaseToken:string,now:number) {
    const row=await this.db.prepare("UPDATE outbox SET state='captured',lease_token=NULL,leased_until=NULL,updated_at=? WHERE id=? AND state='leased' AND lease_token=? RETURNING id")
      .bind(now,idValue,leaseToken).first();
    if(!row)throw new Error("Email lease lost");
  }

  async markFailure(idValue:string,leaseToken:string,category:"retryable"|"rejected"|"unknown"|"configuration",now:number) {
    const current=await this.db.prepare("SELECT retry_count AS retryCount FROM outbox WHERE id=? AND state='leased' AND lease_token=?")
      .bind(idValue,leaseToken).first<{retryCount:number}>();
    if(!current)throw new Error("Email lease lost");
    const retry=category==="retryable"||category==="unknown",nextCount=current.retryCount+1;
    const state=retry&&nextCount<6?"retry":"failed";
    const delay=state==="retry"?Math.min(21_600_000,30_000*2**current.retryCount):0;
    const row=await this.db.prepare("UPDATE outbox SET state=?,retry_count=?,next_attempt_at=?,lease_token=NULL,leased_until=NULL,last_error_category=?,updated_at=? WHERE id=? AND state='leased' AND lease_token=? RETURNING id")
      .bind(state,nextCount,now+delay,category,now,idValue,leaseToken).first();
    if(!row)throw new Error("Email lease lost");
    return {state,nextAttemptAt:now+delay,retryCount:nextCount};
  }

  // Call only after provider signature verification. Raw webhook payloads are not stored.
  async recordVerifiedDelivery(event:DeliveryEvent) {
    const value=z.object({id,provider:z.literal("resend"),providerEventId:id,providerMessageId:id,
      kind:z.enum(["delivered","bounced","complained"]),occurredAt:z.number().int().safe().nonnegative(),
      receivedAt:z.number().int().safe().nonnegative(),payloadHash:z.string().regex(/^[a-f0-9]{32,128}$/)}).parse(event);
    await this.db.batch([
      this.db.prepare("INSERT OR IGNORE INTO email_delivery_events(id,provider,provider_event_id,provider_message_id,kind,occurred_at,received_at,payload_hash) VALUES (?,?,?,?,?,?,?,?)")
        .bind(value.id,value.provider,value.providerEventId,value.providerMessageId,value.kind,value.occurredAt,value.receivedAt,value.payloadHash),
      this.db.prepare(`UPDATE outbox SET state=CASE
        WHEN ?='complained' THEN 'complained' WHEN ?='bounced' THEN 'bounced'
        WHEN state IN ('accepted','delivered') THEN 'delivered' ELSE state END,updated_at=?
        WHERE provider=? AND provider_message_id=? AND EXISTS (
          SELECT 1 FROM email_delivery_events WHERE provider=? AND provider_event_id=? AND provider_message_id=? AND kind=? AND payload_hash=?
        )`).bind(value.kind,value.kind,value.receivedAt,value.provider,value.providerMessageId,value.provider,value.providerEventId,value.providerMessageId,value.kind,value.payloadHash),
      this.db.prepare(`INSERT OR IGNORE INTO email_suppressions(email,reason,provider,provider_event_id,created_at)
        SELECT recipient_email,?,?,?,? FROM outbox WHERE provider=? AND provider_message_id=? AND ? IN ('bounced','complained')
        AND EXISTS (SELECT 1 FROM email_delivery_events WHERE provider=? AND provider_event_id=? AND provider_message_id=? AND kind=? AND payload_hash=?)`)
        .bind(value.kind,value.provider,value.providerEventId,value.receivedAt,value.provider,value.providerMessageId,value.kind,
          value.provider,value.providerEventId,value.providerMessageId,value.kind,value.payloadHash),
    ]);
    const stored=await this.db.prepare("SELECT provider_message_id AS providerMessageId,kind,occurred_at AS occurredAt,payload_hash AS payloadHash FROM email_delivery_events WHERE provider=? AND provider_event_id=?")
      .bind(value.provider,value.providerEventId).first<{providerMessageId:string;kind:string;occurredAt:number;payloadHash:string}>();
    if(!stored||stored.providerMessageId!==value.providerMessageId||stored.kind!==value.kind||stored.occurredAt!==value.occurredAt||stored.payloadHash!==value.payloadHash)
      throw new Error("Conflicting delivery event replay");
  }
}

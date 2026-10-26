import type { Database } from "../preseason/repository.ts";

/**
 * What the mail provider later reports about mail it accepted (P0.4 slice 4),
 * recorded once per event and applied to the outbox row it is about.
 *
 * - Every event is kept once, under the provider's own event id. A retried or
 *   replayed delivery of the same event changes nothing, and two deliveries
 *   racing each other are settled by the primary key.
 * - The outbox row's `delivery_status` only ever moves forward (see
 *   DELIVERY_STATUS_RANK). Events arrive out of order, and a late "sent" must
 *   not overwrite "delivered".
 * - A **permanent** bounce or a provider suppression puts the recipient on the
 *   suppression list, and transactional mail to that address stops
 *   (`AccountService.cancelSuppressedAuthMail`). A transient or undetermined
 *   bounce never does: see `bounceClass`. A complaint is recorded too, for the
 *   marketing path, but it does not block account or security mail.
 * - Nothing about the person is taken from the event: the recipient comes from
 *   our own outbox row, and only the bounce classification is kept.
 */

/** The reported statuses, in the order they can happen; a row never moves backwards. */
export const DELIVERY_STATUS_RANK:Readonly<Record<DeliveryStatus,number>>=Object.freeze({
  sent:1,delivery_delayed:2,delivered:3,failed:4,bounced:5,suppressed:5,complained:6,
});
export type DeliveryStatus="sent"|"delivery_delayed"|"delivered"|"failed"|"bounced"|"suppressed"|"complained";
export type SuppressionReason="bounced"|"suppressed"|"complained";

/** The suppression reasons that stop transactional (account and security) mail. */
export const TRANSACTIONAL_SUPPRESSION_REASONS:readonly SuppressionReason[]=Object.freeze(["bounced","suppressed"]);

/** A provider event, reduced to what this code reads. */
export type DeliveryEvent={
  type:string;
  occurredAt:number|null;
  providerMessageId:string|null;
  bounce:{type:string|null;subType:string|null}|null;
};

/**
 * What Resend says about a bounce. Its three documented types, and what this
 * code does with each:
 *
 * - **Permanent** - a hard bounce. The mail will never be delivered to that
 *   address, so the row is `bounced` and the address is suppressed.
 * - **Transient** - a soft bounce (a full mailbox, a message too large, a
 *   temporary refusal). It may work later, so the row is `delivery_delayed`
 *   and **nothing is suppressed**.
 * - **Undetermined** - the mail bounced, but the bounce carried too little
 *   information for the provider to say why. The row records the failure and
 *   **nothing is suppressed**: a permanent suppression on a guess would cut a
 *   real member off from their own password reset.
 *
 * Anything else - a missing type, a value this build has not seen - is read as
 * Undetermined, for the same reason. Only the exact word "Permanent" suppresses
 * an address, and the comparison ignores case and surrounding space, because
 * the provider writes the classification capitalised in webhook payloads and
 * lower case in its API.
 */
export type BounceClass="permanent"|"transient"|"undetermined";

export function bounceClass(bounce:DeliveryEvent["bounce"]):BounceClass {
  const type=typeof bounce?.type==="string"?bounce.type.trim().toLowerCase():"";
  return type==="permanent"?"permanent":type==="transient"?"transient":"undetermined";
}

/** What a bounce of each class does to the row it is about. */
const BOUNCE_STATUS:Readonly<Record<BounceClass,DeliveryStatus>>=Object.freeze({
  permanent:"bounced",transient:"delivery_delayed",undetermined:"failed",
});

/**
 * The status an event reports, or null for one that says nothing about
 * delivery (opened, clicked, received, scheduled, anything new).
 */
export function statusFor(event:DeliveryEvent):DeliveryStatus|null {
  switch(event.type) {
    case "email.sent": return "sent";
    case "email.delivery_delayed": return "delivery_delayed";
    case "email.delivered": return "delivered";
    case "email.failed": return "failed";
    case "email.bounced": return BOUNCE_STATUS[bounceClass(event.bounce)];
    case "email.suppressed": return "suppressed";
    case "email.complained": return "complained";
    default: return null;
  }
}

/**
 * Why an event puts the recipient on the suppression list, if it does. Derived
 * from the status, so only a permanent bounce, a provider suppression or a
 * complaint can ever suppress; a transient or undetermined bounce cannot.
 */
export function suppressionFor(event:DeliveryEvent):SuppressionReason|null {
  const status=statusFor(event);
  return status==="bounced"||status==="suppressed"||status==="complained"?status:null;
}

/** The SQL for a status's rank, from DELIVERY_STATUS_RANK, so the order lives in one place. */
const RANK_SQL=`CASE delivery_status ${Object.entries(DELIVERY_STATUS_RANK)
  .map(([status,rank])=>`WHEN '${status}' THEN ${rank}`).join(" ")} ELSE 0 END`;

/** `matched`: the event is about a message in our outbox. */
export type RecordOutcome={status:"recorded";matched:boolean}|{status:"duplicate"};

/**
 * The outboxes whose rows carry a provider message id: account mail, since
 * slice 5 application mail, and the launch waitlist confirmation. Fixed names, never input.
 */
export const MAIL_OUTBOXES=Object.freeze(["auth_mail_outbox","application_mail_outbox","waitlist_mail_outbox","payment_mail_outbox","ranking_mail_outbox","listing_notice_outbox","moderation_notice_outbox","weekly_recap_outbox"] as const);

async function known(db:Database,eventId:string):Promise<boolean> {
  return Boolean(await db.prepare("SELECT 1 AS found FROM mail_webhook_events WHERE id=?").bind(eventId).first());
}

/**
 * Records one verified provider event and applies it, in one transaction: the
 * event row, the outbox row's status (forward only), and the suppression. A
 * second delivery of the same event id is a no-op.
 */
export async function recordDeliveryEvent(db:Database,eventId:string,event:DeliveryEvent,now:number):
  Promise<RecordOutcome> {
  if(await known(db,eventId))return {status:"duplicate"};
  let row:{id:string;email:string;table:typeof MAIL_OUTBOXES[number]}|null=null;
  if(event.providerMessageId!==null)
    for(const table of MAIL_OUTBOXES) {
      const found=await db.prepare(`SELECT id,recipient_email AS email FROM ${table} WHERE provider_message_id=?`)
        .bind(event.providerMessageId).first<{id:string;email:string}>();
      if(found) { row={...found,table}; break; }
    }
  const status=statusFor(event);
  const reason=suppressionFor(event);
  const details=event.bounce?JSON.stringify({type:event.bounce.type,subType:event.bounce.subType}):null;
  const statements=[
    db.prepare(`INSERT INTO mail_webhook_events(id,provider,event_type,provider_message_id,outbox_id,occurred_at,
      received_at,details_json) VALUES (?,'resend',?,?,?,?,?,?)`)
      .bind(eventId,event.type,event.providerMessageId,row?.id??null,event.occurredAt,now,details),
  ];
  if(row&&status)
    statements.push(db.prepare(`UPDATE ${row.table} SET delivery_status=?,delivery_status_at=?,updated_at=?
      WHERE id=? AND (delivery_status IS NULL OR ${RANK_SQL}<?)`)
      .bind(status,event.occurredAt??now,now,row.id,DELIVERY_STATUS_RANK[status]));
  if(row&&reason)
    // A complaint on file is upgraded by a later bounce or suppression, which
    // is what stops transactional mail; nothing downgrades an entry.
    statements.push(db.prepare(`INSERT INTO mail_suppressions(email,reason,source_event_id,created_at)
      VALUES (?,?,?,?) ON CONFLICT(email) DO UPDATE SET reason=excluded.reason,
      source_event_id=excluded.source_event_id
      WHERE mail_suppressions.reason='complained' AND excluded.reason IN ('bounced','suppressed')`)
      .bind(row.email.trim().toLowerCase(),reason,eventId,now));
  try { await db.batch(statements); }
  catch(error) {
    // Two deliveries of one event racing: the primary key decided, and the
    // whole losing batch rolled back. Anything else is a real failure.
    if(await known(db,eventId))return {status:"duplicate"};
    throw error;
  }
  return {status:"recorded",matched:row!==null};
}

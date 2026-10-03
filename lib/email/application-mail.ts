import { PermanentMailRejection } from "../auth/accounts.ts";
import type { Database } from "../preseason/repository.ts";
import { mailAppUrl, type MailEnvironment } from "./config.ts";
import { deliverPreparedTransactional, prepareProviderRequest, ensureDeliveryEnabled, MailDeliveryError, type TransactionalMessage } from "./delivery.ts";
import { renderMail } from "./templates.ts";
import { renderMail as renderLegacyMail } from "./legacy-v1/templates.ts";
import { MailRequestError, type MailRequestStore } from "./provider-requests.ts";

/**
 * Mail about a Business application (P0.4 slice 5): received, changes
 * requested, approved and rejected.
 *
 * The master plan's pipeline is "committed business event -> persisted email
 * outbox -> versioned template -> provider". The committed event here is the
 * `application.transition` audit row that every application transition
 * already writes in the same transaction as the state change: on submission
 * and resubmission (submission.ts), on a change request (review.ts), and on
 * acceptance or rejection (CompanyWorkflow.transition). The mail is projected
 * from those rows, so the reviewed services that own the transitions are not
 * touched at all:
 *
 * - a transition that did not commit has no audit row, and so no mail;
 * - the audit row's id is unique in `application_mail_outbox`, so projecting
 *   again, or two projectors at once, never mails twice;
 * - what the mail says (company name, the reviewer's notes) is fixed on the row
 *   when it is projected, so a retry sends the same bytes under the same
 *   idempotency key;
 * - a transition older than MAX_APPLICATION_MAIL_AGE_MS is not mailed. News
 *   that late is not news, and the first deployment does not mail history.
 *
 * Picking an application up for review (`under_review`) sends nothing. The
 * recipient is the applicant's own account address. A disabled account, or an
 * address the provider reported as a hard bounce or suppressed, gets nothing.
 */

export type ApplicationMailPurpose=
  |"application_received"|"application_changes_requested"|"application_approved"|"application_rejected";

/** Which transition sends which mail. */
export const APPLICATION_MAIL_FOR:Readonly<Record<string,ApplicationMailPurpose>>=Object.freeze({
  submitted:"application_received",
  changes_requested:"application_changes_requested",
  accepted:"application_approved",
  rejected:"application_rejected",
});

/** Transitions older than this are not mailed. */
export const MAX_APPLICATION_MAIL_AGE_MS=24*60*60*1000;

/** Where every application mail leads: the applicant's own application page. */
export const APPLICATION_MAIL_PATH="/join/business";

/**
 * Audit ids as the reviewed services write them: a random UUID, or
 * `application-submitted:<application id>` for a first submission. Anything
 * else is not projected, and every accepted id stays within the characters and
 * length a provider idempotency key allows.
 */
const EVENT_ID=/^[A-Za-z0-9:_-]{1,100}$/;
const STATES_THAT_MAIL=Object.keys(APPLICATION_MAIL_FOR).map(state=>`'${state}'`).join(",");

/**
 * Turns committed application transitions into outbox rows. Returns how many
 * were queued, and how many were recorded as cancelled because the account is
 * disabled (recorded, so they are not looked at again).
 */
export async function projectApplicationMail(db:Database,now:number,limit=50):
  Promise<{projected:number;cancelled:number}> {
  const rows=await db.prepare(`SELECT e.id AS eventId,e.target_id AS applicationId,e.created_at AS eventAt,
      json_extract(e.details_json,'$.to') AS toState,json_extract(e.details_json,'$.notes') AS notes,
      app.company_id AS companyId,app.applicant_id AS accountId,c.name AS companyName,
      a.email AS email,a.disabled_at AS disabledAt
    FROM audit_events e
    JOIN applications app ON app.id=e.target_id
    JOIN companies c ON c.id=app.company_id
    JOIN accounts a ON a.id=app.applicant_id
    WHERE e.action='application.transition' AND e.created_at>=?
      AND json_extract(e.details_json,'$.to') IN (${STATES_THAT_MAIL})
      AND NOT EXISTS (SELECT 1 FROM application_mail_outbox o WHERE o.event_id=e.id)
    ORDER BY e.created_at,e.id LIMIT ?`)
    .bind(now-MAX_APPLICATION_MAIL_AGE_MS,Math.min(Math.max(limit,1),200))
    .all<{eventId:string;applicationId:string;eventAt:number;toState:string;notes:unknown;companyId:string;
      accountId:string;companyName:string;email:string;disabledAt:number|null}>();
  let projected=0,cancelled=0;
  for(const row of rows.results) {
    const purpose=APPLICATION_MAIL_FOR[row.toState];
    if(!purpose||!EVENT_ID.test(row.eventId))continue;
    // Only a change request carries the reviewer's words to the applicant;
    // the notes on an acceptance or rejection are the reviewer's own record.
    const notes=purpose==="application_changes_requested"&&typeof row.notes==="string"?row.notes:null;
    const state=row.disabledAt===null?"pending":"cancelled";
    const inserted=await db.prepare(`INSERT OR IGNORE INTO application_mail_outbox(id,event_id,application_id,
        company_id,account_id,purpose,recipient_email,company_name,notes,delivery_key,state,attempts,event_at,
        created_at,updated_at,locale)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,0,?,?,?,(SELECT preferred_locale FROM accounts WHERE id=?)) RETURNING id`)
      .bind(`application-mail:${row.eventId}`,row.eventId,row.applicationId,row.companyId,row.accountId,purpose,
        row.email,row.companyName,notes,`application_mail:${row.eventId}`,state,row.eventAt,now,now,row.accountId)
      .all<{id:string}>();
    if(inserted.results.length===1) { if(state==="pending")projected++; else cancelled++; }
  }
  return {projected,cancelled};
}

/** The provider side of one application mail. Same contract as `AuthMailSender`. */
export interface ApplicationMailSender {
  send(message:{purpose:ApplicationMailPurpose;deliveryKey:string;email:string;companyName:string;
    notes:string|null;locale?:string}):Promise<{providerMessageId:string;templateVersion?:string}>;
}

export type ApplicationDrainResult={delivered:number;failed:number;cancelled:number;parked:number};

/**
 * Sends what is pending and due, with the same rules as account mail: a
 * permanent refusal parks the row at once; anything else is retried under the
 * same key after the next delay in `retryDelaysMs`; a row that has used
 * `maxAttempts` is parked. A disabled account or a suppressed address is
 * cancelled first.
 */
export async function deliverPendingApplicationMail(db:Database,now:number,sender:ApplicationMailSender,
  options:{limit?:number;retryDelaysMs?:readonly number[];maxAttempts?:number}={}):Promise<ApplicationDrainResult> {
  const delays=options.retryDelaysMs??[];
  if(delays.some(delay=>!Number.isSafeInteger(delay)||delay<0))
    throw new Error("retryDelaysMs must hold non-negative whole milliseconds");
  const maxAttempts=options.maxAttempts??8;
  if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1)throw new Error("maxAttempts must be a positive integer");
  const parked=(await db.prepare(`UPDATE application_mail_outbox SET state='failed',updated_at=?
    WHERE state='pending' AND attempts>=? RETURNING id`).bind(now,maxAttempts).all<{id:string}>()).results.length;
  const suppressed=(await db.prepare(`UPDATE application_mail_outbox SET state='cancelled',
      delivery_status='suppressed',delivery_status_at=?,updated_at=?
    WHERE state='pending' AND lower(recipient_email) IN
      (SELECT email FROM mail_suppressions WHERE reason IN ('bounced','suppressed')) RETURNING id`)
    .bind(now,now).all<{id:string}>()).results.length;
  const disabled=(await db.prepare(`UPDATE application_mail_outbox SET state='cancelled',updated_at=?
    WHERE state='pending' AND account_id IN (SELECT id FROM accounts WHERE disabled_at IS NOT NULL) RETURNING id`)
    .bind(now).all<{id:string}>()).results.length;
  const delay=delays.length===1?"?":
    `CASE ${delays.slice(0,-1).map((_,i)=>`WHEN attempts<=${i+1} THEN ?`).join(" ")} ELSE ? END`;
  const backoff=delays.length===0?"":` AND (last_error_at IS NULL OR last_error_at<=?-(${delay}))`;
  const rows=await db.prepare(`SELECT id,purpose,delivery_key AS deliveryKey,recipient_email AS email,
      company_name AS companyName,notes,locale
    FROM application_mail_outbox WHERE state='pending'${backoff} ORDER BY created_at LIMIT ?`)
    .bind(...(delays.length===0?[]:[now,...delays]),Math.min(Math.max(options.limit??25,1),100))
    .all<{id:string;purpose:ApplicationMailPurpose;deliveryKey:string;email:string;companyName:string;
      notes:string|null;locale:string}>();
  let delivered=0,failed=0;
  for(const row of rows.results) {
    try {
      const accepted=await sender.send({purpose:row.purpose,deliveryKey:row.deliveryKey,email:row.email,
        companyName:row.companyName,notes:row.notes,locale:row.locale});
      await db.prepare(`UPDATE application_mail_outbox SET state='delivered',delivered_at=?,provider_message_id=?,
        template_version=?,updated_at=? WHERE id=? AND state='pending'`)
        .bind(now,accepted.providerMessageId,accepted.templateVersion??null,now,row.id).all();
      delivered++;
    } catch(error) {
      failed++;
      const terminal=error instanceof PermanentMailRejection;
      await db.prepare(`UPDATE application_mail_outbox SET attempts=attempts+1,last_error_at=?,updated_at=?${
        terminal?",state='failed'":""} WHERE id=? AND state='pending'`).bind(now,now,row.id).all();
    }
  }
  return {delivered,failed,cancelled:suppressed+disabled,parked};
}

export type ApplicationMailSenderOptions={
  /** Legacy v1 only: retain the original sending configuration.
   * Current messages use their per-message locale, defaulting to English. */
  locale?:string;
  requests?:MailRequestStore;
  transport?:typeof fetch;
  capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>;
};

/**
 * Renders and hands over one application mail. Rendered from the row alone,
 * never the clock, so a retry repeats the first request byte for byte; the
 * outbox delivery key is the provider idempotency key; a refusal of the
 * message itself is permanent.
 */
export function createApplicationMailSender(env:MailEnvironment,options:ApplicationMailSenderOptions={}):
  ApplicationMailSender {
  return {
    async send({purpose,deliveryKey,email,companyName,notes,locale}) {
      try {
        let link:string;
        try { link=mailAppUrl(env,APPLICATION_MAIL_PATH); }
        catch { throw new MailDeliveryError("configuration"); }
        ensureDeliveryEnabled(env);
        if(!options.requests)throw new MailDeliveryError("configuration");
        const request=await options.requests.resolve(deliveryKey,purpose,email,version=>{
          const renderer=version==="v1"?renderLegacyMail:renderMail;
          // Legacy lineage owns its original global locale; new rows own their snapshot.
          const requestedLocale=version==="v1"?options.locale:(locale??"en");
          const rendered=purpose==="application_changes_requested"
            ?renderer(purpose,requestedLocale,{companyName,notes:notes??"",link})
            :renderer(purpose,requestedLocale,{companyName,link});
          return prepareProviderRequest(env,{to:email,subject:rendered.subject,text:rendered.text,
            html:rendered.html,idempotencyKey:deliveryKey},rendered.templateVersion);
        });
        const result=await deliverPreparedTransactional(env,deliveryKey,request,options.transport,options.capture);

        if(result.status==="accepted")
          return {providerMessageId:result.providerId,templateVersion:request.templateVersion};
        if(result.status==="captured")
          return {providerMessageId:`captured:${deliveryKey}`,templateVersion:request.templateVersion};
        throw new MailDeliveryError("configuration");
      } catch(error) {
        if((error instanceof MailDeliveryError||error instanceof MailRequestError)&&error.code==="rejected")throw new PermanentMailRejection();
        if(error instanceof MailRequestError)throw new MailDeliveryError(error.code);
        throw error;
      }
    },
  };
}

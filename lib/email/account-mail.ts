import { PermanentMailRejection } from "../auth/accounts.ts";
import type { Database } from "../preseason/repository.ts";
import { mailAppUrl, type MailEnvironment } from "./config.ts";
import { deliverTransactional, MailDeliveryError, type TransactionalMessage } from "./delivery.ts";
import { renderMail } from "./templates.ts";

export type AccountMailPurpose="account_welcome"|"security_password_changed";
export const ACCOUNT_MAIL_PATHS:Readonly<Record<AccountMailPurpose,string>>=Object.freeze({
  account_welcome:"/account",security_password_changed:"/forgot-password",
});
export const MAX_ACCOUNT_MAIL_AGE_MS=24*60*60*1000;

const EVENT_ID=/^[A-Za-z0-9:_-]{1,140}$/;

export async function projectAccountMail(db:Database,now:number,limit=100):
  Promise<{projected:number;cancelled:number}> {
  const rows=await db.prepare(`SELECT e.id AS eventId,e.action,e.created_at AS eventAt,
      a.id AS accountId,a.email,a.locale,a.disabled_at AS disabledAt
    FROM audit_events e
    JOIN accounts a ON a.id=e.target_id
    WHERE e.action IN ('account.email_verified','account.password_changed','account.password_reset_completed')
      AND e.created_at>=?
      AND NOT EXISTS (SELECT 1 FROM account_mail_outbox o WHERE o.event_id=e.id)
    ORDER BY e.created_at,e.id LIMIT ?`)
    .bind(now-MAX_ACCOUNT_MAIL_AGE_MS,Math.min(Math.max(limit,1),200))
    .all<{eventId:string;action:string;eventAt:number;accountId:string;email:string;locale:string;disabledAt:number|null}>();

  let projected=0,cancelled=0;
  for(const row of rows.results) {
    if(!EVENT_ID.test(row.eventId))continue;
    const purpose:AccountMailPurpose=row.action==="account.email_verified"
      ?"account_welcome":"security_password_changed";
    const state=row.disabledAt===null?"pending":"cancelled";
    const inserted=await db.prepare(`INSERT OR IGNORE INTO account_mail_outbox(
        id,event_id,account_id,purpose,recipient_email,locale,delivery_key,state,attempts,event_at,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,0,?,?,?) RETURNING id`)
      .bind(`account-mail:${row.eventId}`,row.eventId,row.accountId,purpose,row.email,row.locale,
        `account_mail:${row.eventId}`,state,row.eventAt,now,now)
      .all<{id:string}>();
    if(inserted.results.length===1) {
      if(state==="pending")projected++; else cancelled++;
    }
  }
  return {projected,cancelled};
}

export interface AccountMailSender {
  send(message:{purpose:AccountMailPurpose;deliveryKey:string;email:string;locale:string;eventAt:number}):
    Promise<{providerMessageId:string;templateVersion?:string}>;
}

export type AccountMailSenderOptions={
  transport?:typeof fetch;
  capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>;
};

export function createAccountMailSender(env:MailEnvironment,options:AccountMailSenderOptions={}):AccountMailSender {
  return {
    async send({purpose,deliveryKey,email,locale,eventAt}) {
      try {
        let link:string;
        try { link=mailAppUrl(env,ACCOUNT_MAIL_PATHS[purpose]); }
        catch { throw new MailDeliveryError("configuration"); }
        const rendered=purpose==="account_welcome"
          ?renderMail(purpose,locale,{link})
          :renderMail(purpose,locale,{changedAt:eventAt,resetLink:link});
        const result=await deliverTransactional(env,{to:email,subject:rendered.subject,text:rendered.text,
          html:rendered.html,idempotencyKey:deliveryKey},options.transport,options.capture);
        if(result.status==="accepted")
          return {providerMessageId:result.providerId,templateVersion:rendered.templateVersion};
        if(result.status==="captured")
          return {providerMessageId:`captured:${deliveryKey}`,templateVersion:rendered.templateVersion};
        throw new MailDeliveryError("configuration");
      } catch(error) {
        if(error instanceof MailDeliveryError&&error.code==="rejected")throw new PermanentMailRejection();
        throw error;
      }
    },
  };
}

export async function deliverPendingAccountMail(db:Database,now:number,sender:AccountMailSender,
  options:{limit?:number;retryDelaysMs?:readonly number[];maxAttempts?:number}={}):
  Promise<{delivered:number;failed:number;cancelled:number;parked:number}> {
  const delays=options.retryDelaysMs??[];
  if(delays.some(delay=>!Number.isSafeInteger(delay)||delay<0))
    throw new Error("retryDelaysMs must hold non-negative whole milliseconds");
  const maxAttempts=options.maxAttempts??8;
  if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1)throw new Error("maxAttempts must be a positive integer");

  const parked=(await db.prepare(`UPDATE account_mail_outbox SET state='failed',updated_at=?
    WHERE state='pending' AND attempts>=? RETURNING id`).bind(now,maxAttempts).all<{id:string}>()).results.length;
  const suppressed=(await db.prepare(`UPDATE account_mail_outbox SET state='cancelled',
      delivery_status='suppressed',delivery_status_at=?,updated_at=?
    WHERE state='pending' AND lower(recipient_email) IN
      (SELECT email FROM mail_suppressions WHERE reason IN ('bounced','suppressed')) RETURNING id`)
    .bind(now,now).all<{id:string}>()).results.length;
  const disabled=(await db.prepare(`UPDATE account_mail_outbox SET state='cancelled',updated_at=?
    WHERE state='pending' AND account_id IN (SELECT id FROM accounts WHERE disabled_at IS NOT NULL)
    RETURNING id`).bind(now).all<{id:string}>()).results.length;

  const delay=delays.length===1?"?":
    `CASE ${delays.slice(0,-1).map((_,i)=>`WHEN attempts<=${i+1} THEN ?`).join(" ")} ELSE ? END`;
  const backoff=delays.length===0?"":` AND (last_error_at IS NULL OR last_error_at<=?-(${delay}))`;
  const rows=await db.prepare(`SELECT id,purpose,delivery_key AS deliveryKey,recipient_email AS email,locale,
      event_at AS eventAt
    FROM account_mail_outbox WHERE state='pending'${backoff} ORDER BY created_at LIMIT ?`)
    .bind(...(delays.length===0?[]:[now,...delays]),Math.min(Math.max(options.limit??25,1),100))
    .all<{id:string;purpose:AccountMailPurpose;deliveryKey:string;email:string;locale:string;eventAt:number}>();

  let delivered=0,failed=0;
  for(const row of rows.results) {
    try {
      const accepted=await sender.send({purpose:row.purpose,deliveryKey:row.deliveryKey,email:row.email,locale:row.locale,eventAt:row.eventAt});
      await db.prepare(`UPDATE account_mail_outbox SET state='delivered',delivered_at=?,provider_message_id=?,
        template_version=?,updated_at=? WHERE id=? AND state='pending'`)
        .bind(now,accepted.providerMessageId,accepted.templateVersion??null,now,row.id).all();
      delivered++;
    } catch(error) {
      failed++;
      const terminal=error instanceof PermanentMailRejection;
      await db.prepare(`UPDATE account_mail_outbox SET attempts=attempts+1,last_error_at=?,updated_at=?${terminal?",state='failed'":""}
        WHERE id=? AND state='pending'`).bind(now,now,row.id).all();
    }
  }
  return {delivered,failed,cancelled:suppressed+disabled,parked};
}

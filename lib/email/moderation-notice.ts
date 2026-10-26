import { PermanentMailRejection } from "../auth/accounts.ts";
import type { Database } from "../preseason/repository.ts";
import { companyEmail, type MailEnvironment } from "./config.ts";
import { deliverPreparedTransactional, ensureDeliveryEnabled, MailDeliveryError, prepareProviderRequest, type TransactionalMessage } from "./delivery.ts";

/**
 * Statement of reasons (EU Digital Services Act, Art. 17). When a reviewer
 * hides a company profile, its owners and admins are told, by mail, that it
 * was hidden, the reason the reviewer recorded, and how to ask for
 * reconsideration. When it is shown again, they are told that too.
 *
 * The notice is projected from the `company.profile_hidden` and
 * `company.profile_restored` audit events that `ProfileService.setHidden`
 * writes in the same batch as the change. There is one row per (event,
 * member), so it is never sent twice. Recipients are current owners and admins
 * with a verified address; disabled accounts and suppressed addresses get
 * nothing. Events older than MAX_NOTICE_AGE_MS are not mailed. The text is in
 * English (founder decision 2026-10-26: new copy in English).
 */
export const MAX_NOTICE_AGE_MS=7*86_400_000;

export async function projectModerationNotices(db:Database,now:number):Promise<number> {
  const rows=(await db.prepare(`SELECT e.id AS eventId,e.target_id AS companyId,e.action,e.created_at AS at,
      json_extract(e.details_json,'$.reason') AS reason,c.name AS companyName,a.id AS accountId,a.email
    FROM audit_events e JOIN companies c ON c.id=e.target_id
    JOIN memberships m ON m.company_id=c.id AND m.role IN ('owner','admin')
    JOIN accounts a ON a.id=m.account_id AND a.email_verified_at IS NOT NULL AND a.disabled_at IS NULL
    WHERE e.action IN ('company.profile_hidden','company.profile_restored') AND e.created_at>=?
      AND NOT EXISTS (SELECT 1 FROM moderation_notice_outbox n WHERE n.event_id=e.id AND n.account_id=a.id)
    ORDER BY e.created_at,e.id LIMIT 100`).bind(now-MAX_NOTICE_AGE_MS)
    .all<{eventId:string;companyId:string;action:string;at:number;reason:string|null;companyName:string;accountId:string;email:string}>()).results;
  let projected=0;
  for(const row of rows) {
    const action=row.action==="company.profile_hidden"?"hidden":"restored";
    const inserted=await db.prepare(`INSERT OR IGNORE INTO moderation_notice_outbox(id,event_id,company_id,account_id,action,
        recipient_email,company_name,reason,state,attempts,event_at,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,'pending',0,?,?,?) RETURNING id`)
      .bind(`moderation-notice:${row.eventId}:${row.accountId}`,row.eventId,row.companyId,row.accountId,action,row.email,
        row.companyName,row.reason,row.at,now,now).all<{id:string}>();
    projected+=inserted.results.length;
  }
  return projected;
}

export type ModerationNoticeSend=(message:{key:string;email:string;companyName:string;action:"hidden"|"restored";reason:string|null})=>Promise<string>;

export async function deliverModerationNotices(db:Database,now:number,send:ModerationNoticeSend,maxAttempts=8):
  Promise<{delivered:number;failed:number;cancelled:number}> {
  const cancelled=(await db.prepare(`UPDATE moderation_notice_outbox SET state='cancelled',updated_at=?
    WHERE state='pending' AND (lower(recipient_email) IN (SELECT email FROM mail_suppressions WHERE reason IN ('bounced','suppressed'))
      OR account_id IN (SELECT id FROM accounts WHERE disabled_at IS NOT NULL)) RETURNING id`)
    .bind(now).all<{id:string}>()).results.length;
  await db.prepare("UPDATE moderation_notice_outbox SET state='failed',updated_at=? WHERE state='pending' AND attempts>=?")
    .bind(now,maxAttempts).all();
  const rows=(await db.prepare(`SELECT id,recipient_email AS email,company_name AS companyName,action,reason
    FROM moderation_notice_outbox WHERE state='pending' AND (last_error_at IS NULL OR last_error_at<=?)
    ORDER BY created_at LIMIT 20`).bind(now-10*60_000)
    .all<{id:string;email:string;companyName:string;action:"hidden"|"restored";reason:string|null}>()).results;
  let delivered=0,failed=0;
  for(const row of rows) {
    try {
      const id=await send({key:row.id,email:row.email,companyName:row.companyName,action:row.action,reason:row.reason});
      await db.prepare(`UPDATE moderation_notice_outbox SET state='delivered',delivered_at=?,provider_message_id=?,updated_at=?
        WHERE id=? AND state='pending'`).bind(now,id,now,row.id).all();
      delivered++;
    } catch(error) {
      failed++;
      await db.prepare(`UPDATE moderation_notice_outbox SET attempts=attempts+1,last_error_at=?,updated_at=?${
        error instanceof PermanentMailRejection?",state='failed'":""} WHERE id=? AND state='pending'`).bind(now,now,row.id).all();
    }
  }
  return {delivered,failed,cancelled};
}

export function moderationNoticeText(companyName:string,action:"hidden"|"restored",reason:string|null):{subject:string;text:string} {
  const name=companyName.replace(/[\r\n]+/g," ").slice(0,120);
  if(action==="restored")return {subject:`${name}: your Origin Trophy profile is visible again`,
    text:[`Hello,`,``,`The public profile of ${name} on Origin Trophy is visible again.`,``,`Origin Trophy`].join("\n")};
  return {subject:`${name}: your Origin Trophy profile was hidden`,
    text:[`Hello,`,``,`A reviewer hid the public profile of ${name} on Origin Trophy.`,``,
      `Reason: ${(reason??"not recorded").replace(/[\r\n]+/g," ")}`,``,
      `If you think this is wrong, reply to this e-mail or write to ${companyEmail.support} and a person will reconsider it. You may also use the other remedies the law gives you, including the courts.`,``,
      `Origin Trophy`].join("\n")};
}

const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));

export function moderationNoticeSender(env:MailEnvironment,capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>):ModerationNoticeSend {
  return async ({key,email,companyName,action,reason})=>{
    try {
      ensureDeliveryEnabled(env);
      const {subject,text}=moderationNoticeText(companyName,action,reason);
      const request=prepareProviderRequest(env,{to:email,subject,text,
        html:`<div style="font:15px/1.6 sans-serif;white-space:pre-wrap">${escapeHtml(text)}</div>`,idempotencyKey:key},"moderation_notice.v1");
      const result=await deliverPreparedTransactional(env,key,request,fetch,capture);
      if(result.status==="accepted")return result.providerId;
      if(result.status==="captured")return `captured:${key}`;
      throw new MailDeliveryError("configuration");
    } catch(error) {
      if(error instanceof MailDeliveryError&&error.code==="rejected")throw new PermanentMailRejection();
      throw error;
    }
  };
}

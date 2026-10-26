import { PermanentMailRejection } from "../auth/accounts.ts";
import type { Database } from "../preseason/repository.ts";
import { companyEmail, mailAppUrl, type MailEnvironment } from "./config.ts";
import { deliverPreparedTransactional, ensureDeliveryEnabled, MailDeliveryError, prepareProviderRequest, type TransactionalMessage } from "./delivery.ts";

/**
 * The listing notice (independent review of #158). An automatic approval on
 * the domain basis rests on a mailbox on the company's domain and the age of
 * its website. A premeditated impersonation of an ordinary foreign company can
 * pass that, and the duplicate check only helps once the real company is on
 * the board. So the company's own domain is told, once, that an application in
 * its name was approved and how to have the company removed.
 *
 * The recipient is `info@<domain>`, or `contact@<domain>` when the applicant's
 * own mailbox is `info@`, so the notice does not go back to the person it is
 * meant to check. It is sent in English: domain-basis approval only happens
 * for companies outside the Czech register. It is projected from the
 * automatic acceptance in `audit_events` and sent once per company. Rows older
 * than MAX_NOTICE_AGE_MS are not projected, and suppressed addresses are
 * cancelled.
 */
export const MAX_NOTICE_AGE_MS=7*86_400_000;
const DOMAIN=/^[a-z0-9.-]{1,253}$/;

export function noticeRecipient(domain:string,applicantEmail:string|null):string|null {
  const clean=domain.trim().toLowerCase();
  if(!DOMAIN.test(clean)||!clean.includes("."))return null;
  const local=applicantEmail?.split("@")[0]?.toLowerCase()??"";
  return `${local==="info"?"contact":"info"}@${clean}`;
}

export async function projectListingNotices(db:Database,now:number):Promise<number> {
  const rows=(await db.prepare(`SELECT a.id AS applicationId,c.id AS companyId,c.name AS companyName,c.domain,
      e.created_at AS at,(SELECT w.work_email FROM business_work_email_claims w WHERE w.company_id=c.id
        AND w.account_id=a.applicant_id) AS applicantEmail
    FROM audit_events e JOIN applications a ON a.id=e.target_id JOIN companies c ON c.id=a.company_id
    WHERE e.action='application.transition' AND e.actor_id IS NULL AND e.created_at>=?
      AND json_extract(e.details_json,'$.to')='accepted' AND json_extract(e.details_json,'$.auto')=1
      AND json_extract(e.details_json,'$.basis')='domain'
      AND NOT EXISTS (SELECT 1 FROM listing_notice_outbox n WHERE n.company_id=c.id)
    ORDER BY e.created_at LIMIT 50`).bind(now-MAX_NOTICE_AGE_MS)
    .all<{applicationId:string;companyId:string;companyName:string;domain:string;at:number;applicantEmail:string|null}>()).results;
  let projected=0;
  for(const row of rows) {
    const recipient=noticeRecipient(row.domain,row.applicantEmail);
    if(!recipient)continue;
    const inserted=await db.prepare(`INSERT OR IGNORE INTO listing_notice_outbox(id,company_id,application_id,recipient_email,
        company_name,domain,state,attempts,event_at,created_at,updated_at) VALUES (?,?,?,?,?,?,'pending',0,?,?,?) RETURNING id`)
      .bind(`listing-notice:${row.companyId}`,row.companyId,row.applicationId,recipient,row.companyName,row.domain,row.at,now,now)
      .all<{id:string}>();
    projected+=inserted.results.length;
  }
  return projected;
}

export type ListingNoticeSend=(message:{key:string;email:string;companyName:string;domain:string})=>Promise<string>;

export async function deliverListingNotices(db:Database,now:number,send:ListingNoticeSend,maxAttempts=8):
  Promise<{delivered:number;failed:number;cancelled:number}> {
  const cancelled=(await db.prepare(`UPDATE listing_notice_outbox SET state='cancelled',delivery_status='suppressed',
      delivery_status_at=?,updated_at=? WHERE state='pending' AND lower(recipient_email) IN
      (SELECT email FROM mail_suppressions WHERE reason IN ('bounced','suppressed')) RETURNING id`)
    .bind(now,now).all<{id:string}>()).results.length;
  // Review of #182, F6: an approval that a reviewer has since undone is not announced.
  const undone=(await db.prepare(`UPDATE listing_notice_outbox SET state='cancelled',updated_at=? WHERE state='pending'
    AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.id=listing_notice_outbox.application_id AND a.state='accepted')
    RETURNING id`).bind(now).all<{id:string}>()).results.length;
  await db.prepare("UPDATE listing_notice_outbox SET state='failed',updated_at=? WHERE state='pending' AND attempts>=?")
    .bind(now,maxAttempts).all();
  const rows=(await db.prepare(`SELECT id,recipient_email AS email,company_name AS companyName,domain FROM listing_notice_outbox
    WHERE state='pending' AND (last_error_at IS NULL OR last_error_at<=?) ORDER BY created_at LIMIT 20`)
    .bind(now-10*60_000).all<{id:string;email:string;companyName:string;domain:string}>()).results;
  let delivered=0,failed=0;
  for(const row of rows) {
    try {
      const id=await send({key:row.id,email:row.email,companyName:row.companyName,domain:row.domain});
      await db.prepare(`UPDATE listing_notice_outbox SET state='delivered',delivered_at=?,provider_message_id=?,updated_at=?
        WHERE id=? AND state='pending'`).bind(now,id,now,row.id).all();
      delivered++;
    } catch(error) {
      failed++;
      await db.prepare(`UPDATE listing_notice_outbox SET attempts=attempts+1,last_error_at=?,updated_at=?${
        error instanceof PermanentMailRejection?",state='failed'":""} WHERE id=? AND state='pending'`).bind(now,now,row.id).all();
    }
  }
  return {delivered,failed,cancelled:cancelled+undone};
}

/** The notice's words; plain and factual, with a way to have the listing removed. */
export function listingNoticeText(companyName:string,domain:string,link:string):{subject:string;text:string} {
  const name=companyName.replace(/[\r\n]+/g," ").slice(0,120);
  return {subject:`${name}: a company application on Origin Trophy was approved`,
    text:[`Hello,`,``,
      `Someone with a mailbox on ${domain} applied to take part in Origin Trophy, a sponsored board of companies, as ${name}. The application was approved automatically after we checked that mailbox and the age of the website on ${domain}. The company appears on the public board once it pays for an entry.`,
      ``,`How we verify companies: ${link}`,``,
      `If your company did not authorise this, reply to this e-mail or write to ${companyEmail.support} and we will review it and remove the company.`,
      ``,`If you did, there is nothing to do. We send this notice once.`,``,`Origin Trophy`].join("\n")};
}

const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));

export function listingNoticeSender(env:MailEnvironment,capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>):ListingNoticeSend {
  return async ({key,email,companyName,domain})=>{
    try {
      ensureDeliveryEnabled(env);
      const link=mailAppUrl(env,"/policies/verification");
      const {subject,text}=listingNoticeText(companyName,domain,link);
      const request=prepareProviderRequest(env,{to:email,subject,text,
        html:`<div style="font:15px/1.6 sans-serif;white-space:pre-wrap">${escapeHtml(text)}</div>`,idempotencyKey:key},"listing_notice.v1");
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

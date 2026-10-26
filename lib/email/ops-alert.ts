import type { Database } from "../preseason/repository.ts";
import { pendingRankEvents } from "../preseason/rank-events.ts";
import { MAIL_OUTBOXES } from "./delivery-events.ts";
import { companyEmail, type MailEnvironment } from "./config.ts";
import { deliverPreparedTransactional, prepareProviderRequest } from "./delivery.ts";

/**
 * The founder's daily operations alert. The operator overview shows the same
 * signals, but only to someone who opens it; this mails `office@` once per UTC
 * day, and only when something needs attention:
 *
 * - payment provider events that failed in the last 24 hours, or that are
 *   still unprocessed after 15 minutes;
 * - rank changes the live board owes but were never written;
 * - mail that failed in the last 24 hours;
 * - company applications waiting for a reviewer for more than 48 hours.
 *
 * One `ops_alerts` row per day records what was reported and whether it went
 * out. A failed send is retried on later runs, up to MAX_ALERT_ATTEMPTS.
 */
export type OpsHealth={paymentFailed:number;paymentStuck:number;rankingBehind:number;mailFailed:number;applicationsWaiting:number};
export const MAX_ALERT_ATTEMPTS=5;
const DAY=86_400_000;

export async function readOpsHealth(db:Database,now:number):Promise<OpsHealth> {
  const row=await db.prepare(`SELECT
      (SELECT COUNT(*) FROM webhook_inbox WHERE state='failed' AND received_at>?) AS paymentFailed,
      (SELECT COUNT(*) FROM webhook_inbox WHERE state='pending' AND received_at<?) AS paymentStuck,
      (${MAIL_OUTBOXES.map(table=>`(SELECT COUNT(*) FROM ${table} WHERE state='failed' AND created_at>?)`).join("+")}) AS mailFailed,
      (SELECT COUNT(*) FROM applications WHERE state IN ('submitted','under_review') AND updated_at<?) AS applicationsWaiting`)
    .bind(now-DAY,now-15*60_000,...MAIL_OUTBOXES.map(()=>now-DAY),now-2*DAY)
    .first<Record<string,number|null>>();
  const n=(key:string)=>Number(row?.[key]??0);
  const behind=(await pendingRankEvents(db,{campaignId:"preseason",mode:"live",currency:"EUR"}))?.events.length??0;
  return {paymentFailed:n("paymentFailed"),paymentStuck:n("paymentStuck"),rankingBehind:behind,
    mailFailed:n("mailFailed"),applicationsWaiting:n("applicationsWaiting")};
}

/** One line per signal that needs attention; empty when all is well. */
export function opsIssues(health:OpsHealth):string[] {
  const lines:string[]=[];
  if(health.paymentFailed)lines.push(`${health.paymentFailed} payment event(s) failed in the last 24 hours.`);
  if(health.paymentStuck)lines.push(`${health.paymentStuck} payment event(s) still unprocessed after 15 minutes.`);
  if(health.rankingBehind)lines.push(`${health.rankingBehind} rank change(s) owed by the live board were not recorded.`);
  if(health.mailFailed)lines.push(`${health.mailFailed} e-mail(s) failed in the last 24 hours.`);
  if(health.applicationsWaiting)lines.push(`${health.applicationsWaiting} company application(s) waiting for review for over 48 hours.`);
  return lines;
}

export type OpsAlertSend=(message:{key:string;subject:string;text:string})=>Promise<string>;
export type OpsAlertResult={status:"healthy"|"already_sent"|"sent"|"failed"|"gave_up"};

/** Payment and ranking problems are launch-critical: one that appears after the day's alert went out gets one follow-up that day. */
const URGENT=/payment event|rank change/;

export async function runOpsAlert(db:Database,now:number,send:OpsAlertSend):Promise<OpsAlertResult> {
  const today=new Date(now).toISOString().slice(0,10);
  const first=await db.prepare("SELECT state,summary FROM ops_alerts WHERE day=?").bind(today).first<{state:string;summary:string}>();
  if(first?.state==="sent") {
    // Review of #182, F2: the first summary is frozen, so look again for an
    // urgent signal it did not contain, and send it once as the day's follow-up.
    const followUp=`${today}-2`;
    const existingFollowUp=await db.prepare("SELECT 1 AS found FROM ops_alerts WHERE day=?").bind(followUp).first();
    if(!existingFollowUp) {
      const fresh=opsIssues(await readOpsHealth(db,now)).filter(line=>URGENT.test(line)&&!first.summary.includes(line));
      if(!fresh.length)return {status:"already_sent"};
    }
    return sendFor(db,now,send,followUp,existingFollowUp?null:"follow");
  }
  return sendFor(db,now,send,today,null);
}

async function sendFor(db:Database,now:number,send:OpsAlertSend,day:string,mode:"follow"|null):Promise<OpsAlertResult> {
  const existing=await db.prepare("SELECT state,attempts,summary FROM ops_alerts WHERE day=?").bind(day)
    .first<{state:string;attempts:number;summary:string}>();
  if(existing?.state==="sent")return {status:"already_sent"};
  if(existing&&existing.attempts>=MAX_ALERT_ATTEMPTS)return {status:"gave_up"};
  let summary=existing?.summary;
  if(!summary) {
    const all=opsIssues(await readOpsHealth(db,now));
    const issues=mode==="follow"?all.filter(line=>URGENT.test(line)):all;
    if(!issues.length)return {status:mode==="follow"?"already_sent":"healthy"};
    summary=issues.join("\n");
    await db.prepare(`INSERT OR IGNORE INTO ops_alerts(day,summary,state,attempts,created_at,updated_at)
      VALUES (?,?,'pending',0,?,?)`).bind(day,summary,now,now).all();
  }
  const text=`Origin Trophy needs attention (${day.slice(0,10)}${day.length>10?", follow-up":""}):\n\n${summary}\n\nDetails: /review/overview\n`;
  try {
    const id=await send({key:`ops-alert:${day}`,subject:`Origin Trophy: needs attention (${day.slice(0,10)}${day.length>10?", follow-up":""})`,text});
    await db.prepare("UPDATE ops_alerts SET state='sent',attempts=attempts+1,provider_message_id=?,updated_at=? WHERE day=?")
      .bind(id,now,day).all();
    return {status:"sent"};
  } catch {
    await db.prepare("UPDATE ops_alerts SET state='failed',attempts=attempts+1,updated_at=? WHERE day=?").bind(now,day).all();
    return {status:"failed"};
  }
}

const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));

/** The real sender: plain text to the founder's mailbox, under the day's idempotency key. */
export function opsAlertSender(env:MailEnvironment):OpsAlertSend {
  return async ({key,subject,text})=>{
    const request=prepareProviderRequest(env,{to:companyEmail.primary,subject,text,
      html:`<pre style="font:14px/1.5 sans-serif;white-space:pre-wrap">${escapeHtml(text)}</pre>`,idempotencyKey:key},"ops_alert.v1");
    const result=await deliverPreparedTransactional(env,key,request);
    if(result.status==="accepted")return result.providerId;
    throw new Error(`ops alert not sent: ${result.status}`);
  };
}

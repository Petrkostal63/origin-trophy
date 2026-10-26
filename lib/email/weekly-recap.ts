import { PermanentMailRejection } from "../auth/accounts.ts";
import type { Database } from "../preseason/repository.ts";
import { mailAppUrl, type MailEnvironment } from "./config.ts";
import { deliverPreparedTransactional, ensureDeliveryEnabled, MailDeliveryError, prepareProviderRequest, type TransactionalMessage } from "./delivery.ts";

/**
 * The weekly recap: once a week, each verified member of a company on the
 * live board is told where the company stands, where it stood a week before
 * and how many visits its profile sent to its own links. Every number comes
 * from a record - the rank from the `rank_changed` events
 * (lib/preseason/rank-events.ts), the visits from `outbound_clicks` - so a
 * refund that moved the company down shows here too. Nothing is estimated.
 *
 * It is projected on Monday from RECAP_HOUR_UTC, one row per (ISO week,
 * company, member), so a week is never mailed twice. A week with no move and
 * no visit is not mailed. Members who switched the `ranking` category off,
 * disabled accounts and suppressed addresses get nothing. In English, like
 * the other notices that are not translated; never an amount.
 */
export const RECAP_HOUR_UTC=5;
const WEEK_MS=7*86_400_000;

/** ISO week of a moment, as `YYYY-Wnn`. */
export function isoWeek(now:number):string {
  const date=new Date(now);
  const day=(date.getUTCDay()+6)%7;
  const thursday=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()-day+3);
  const year=new Date(thursday).getUTCFullYear();
  const week=Math.ceil(((thursday-Date.UTC(year,0,1))/86_400_000+1)/7);
  return `${year}-W${String(week).padStart(2,"0")}`;
}

export const recapDue=(now:number)=>{ const d=new Date(now); return d.getUTCDay()===1&&d.getUTCHours()>=RECAP_HOUR_UTC; };

export async function projectWeeklyRecaps(db:Database,now:number):Promise<number> {
  if(!recapDue(now))return 0;
  const week=isoWeek(now);
  const since=new Date(now-6*86_400_000).toISOString().slice(0,10);
  // Last recorded rank now and as of a week ago, per live business participant.
  const rows=(await db.prepare(`WITH ranks AS (SELECT bp.company_id AS companyId,
        (SELECT json_extract(e.payload_json,'$.to') FROM participant_events e WHERE e.participant_id=bp.participant_id
          AND e.universe_id=u.id AND e.kind='rank_changed' ORDER BY e.occurred_at DESC,e.rowid DESC LIMIT 1) AS rank,
        (SELECT json_extract(e.payload_json,'$.to') FROM participant_events e WHERE e.participant_id=bp.participant_id
          AND e.universe_id=u.id AND e.kind='rank_changed' AND e.occurred_at<=? ORDER BY e.occurred_at DESC,e.rowid DESC LIMIT 1) AS previousRank
      FROM business_participants bp JOIN ranking_universes u ON u.mode='live'
      WHERE EXISTS (SELECT 1 FROM participant_events e WHERE e.participant_id=bp.participant_id AND e.universe_id=u.id))
    SELECT r.companyId,c.name AS companyName,CAST(r.rank AS INTEGER) AS rank,CAST(r.previousRank AS INTEGER) AS previousRank,
      (SELECT COALESCE(SUM(o.clicks),0) FROM outbound_clicks o WHERE o.company_id=r.companyId AND o.day>=?) AS clicks,
      a.id AS accountId,a.email
    FROM ranks r JOIN companies c ON c.id=r.companyId
    JOIN memberships m ON m.company_id=c.id
    JOIN accounts a ON a.id=m.account_id AND a.email_verified_at IS NOT NULL AND a.disabled_at IS NULL
    WHERE r.rank IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM account_notification_preferences n WHERE n.account_id=a.id AND n.category='ranking' AND n.state='disabled')
      AND NOT EXISTS (SELECT 1 FROM weekly_recap_outbox w WHERE w.week=? AND w.company_id=c.id AND w.account_id=a.id)
    LIMIT 500`).bind(now-WEEK_MS,since,week)
    .all<{companyId:string;companyName:string;rank:number;previousRank:number|null;clicks:number;accountId:string;email:string}>()).results;
  let projected=0;
  for(const row of rows) {
    if(row.previousRank!==null&&Number(row.previousRank)===Number(row.rank)&&!Number(row.clicks))continue;
    const inserted=await db.prepare(`INSERT OR IGNORE INTO weekly_recap_outbox(id,week,company_id,account_id,recipient_email,
        company_name,rank,previous_rank,clicks,state,attempts,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,'pending',0,?,?) RETURNING id`)
      .bind(`weekly-recap:${week}:${row.companyId}:${row.accountId}`,week,row.companyId,row.accountId,row.email,row.companyName,
        Number(row.rank),row.previousRank===null?null:Number(row.previousRank),Number(row.clicks),now,now).all<{id:string}>();
    projected+=inserted.results.length;
  }
  return projected;
}

export type WeeklyRecapSend=(message:{key:string;email:string;companyName:string;rank:number;previousRank:number|null;clicks:number})=>Promise<string>;

export async function deliverWeeklyRecaps(db:Database,now:number,send:WeeklyRecapSend,maxAttempts=8):
  Promise<{delivered:number;failed:number;cancelled:number}> {
  const cancelled=(await db.prepare(`UPDATE weekly_recap_outbox SET state='cancelled',updated_at=? WHERE state='pending' AND (
      lower(recipient_email) IN (SELECT email FROM mail_suppressions WHERE reason IN ('bounced','suppressed'))
      OR account_id IN (SELECT id FROM accounts WHERE disabled_at IS NOT NULL)
      OR NOT EXISTS (SELECT 1 FROM memberships m WHERE m.company_id=weekly_recap_outbox.company_id AND m.account_id=weekly_recap_outbox.account_id)
      OR EXISTS (SELECT 1 FROM account_notification_preferences n WHERE n.account_id=weekly_recap_outbox.account_id
        AND n.category='ranking' AND n.state='disabled')
      OR created_at<?) RETURNING id`).bind(now,now-2*86_400_000).all<{id:string}>()).results.length;
  await db.prepare("UPDATE weekly_recap_outbox SET state='failed',updated_at=? WHERE state='pending' AND attempts>=?").bind(now,maxAttempts).all();
  const rows=(await db.prepare(`SELECT id,recipient_email AS email,company_name AS companyName,rank,previous_rank AS previousRank,clicks
    FROM weekly_recap_outbox WHERE state='pending' AND (last_error_at IS NULL OR last_error_at<=?) ORDER BY created_at LIMIT 25`)
    .bind(now-10*60_000).all<{id:string;email:string;companyName:string;rank:number;previousRank:number|null;clicks:number}>()).results;
  let delivered=0,failed=0;
  for(const row of rows) {
    try {
      const id=await send({key:row.id,email:row.email,companyName:row.companyName,rank:Number(row.rank),
        previousRank:row.previousRank===null?null:Number(row.previousRank),clicks:Number(row.clicks)});
      await db.prepare(`UPDATE weekly_recap_outbox SET state='delivered',delivered_at=?,provider_message_id=?,updated_at=?
        WHERE id=? AND state='pending'`).bind(now,id,now,row.id).all();
      delivered++;
    } catch(error) {
      failed++;
      await db.prepare(`UPDATE weekly_recap_outbox SET attempts=attempts+1,last_error_at=?,updated_at=?${
        error instanceof PermanentMailRejection?",state='failed'":""} WHERE id=? AND state='pending'`).bind(now,now,row.id).all();
    }
  }
  return {delivered,failed,cancelled};
}

/** The recap's words: the position, the week's move and the visits, plainly. */
export function weeklyRecapText(m:{companyName:string;rank:number;previousRank:number|null;clicks:number},link:string,settings:string):{subject:string;text:string} {
  const name=m.companyName.replace(/[\r\n]+/g," ").slice(0,120);
  const move=m.previousRank===null?"It joined the board this week."
    :m.previousRank===m.rank?"Unchanged from last week."
    :m.rank<m.previousRank?`Up from #${m.previousRank} last week.`:`Down from #${m.previousRank} last week.`;
  return {subject:`${name} this week: sponsored #${m.rank}`,
    text:[`Hello,`,``,`${name} is #${m.rank} on the Origin Trophy sponsored board. ${move}`,
      `Visits from its profile to its own links in the last 7 days: ${m.clicks}.`,``,
      `The board: ${link}`,``,
      `The sponsored position reflects confirmed promotional support, not an independent rating.`,
      `To stop these updates, switch ranking mail off: ${settings}`,``,`Origin Trophy`].join("\n")};
}

const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));

export function weeklyRecapSender(env:MailEnvironment,capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>):WeeklyRecapSend {
  return async ({key,email,...recap})=>{
    try {
      ensureDeliveryEnabled(env);
      const {subject,text}=weeklyRecapText(recap,mailAppUrl(env,"/rankings"),mailAppUrl(env,"/account"));
      const request=prepareProviderRequest(env,{to:email,subject,text,
        html:`<div style="font:15px/1.6 sans-serif;white-space:pre-wrap">${escapeHtml(text)}</div>`,idempotencyKey:key},"weekly_recap.v1");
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

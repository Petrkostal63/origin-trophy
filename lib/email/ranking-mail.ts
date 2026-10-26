import { PermanentMailRejection } from "../auth/accounts.ts";
import type { Database } from "../preseason/repository.ts";
import { mailAppUrl, readMailConfig, type MailEnvironment } from "./config.ts";
import { deliverPreparedTransactional, prepareProviderRequest, ensureDeliveryEnabled, MailDeliveryError, type TransactionalMessage } from "./delivery.ts";
import { renderMail } from "./templates.ts";
import { MailRequestError, type MailRequestStore } from "./provider-requests.ts";

/**
 * Ranking movement mail (P0.4): overtaken, entered the top three, new number
 * one, left the top three.
 *
 * The committed event is the `participant_events` row that
 * lib/preseason/rank-events.ts writes after an applied payment state moved the
 * board. Each such event becomes one outbox row per current member of the
 * participant's company, unique by (event, member), so projecting twice never
 * mails twice.
 *
 * Dedupe and rate limit: a company's member gets at most one ranking mail per
 * RANKING_MAIL_WINDOW_MS (a gain is only held back by an earlier gain), measured on the events' own times so a catch-up run
 * decides as the live one would. When one payment produces several events for
 * the same company (new number one is also entering the top three), the most
 * important is taken first (RANKING_MAIL_PRIORITY) and the rest are recorded as
 * `skipped` with reason `rate_limited`. A member who switched the optional
 * `ranking` category off gets `skipped`/`preference_off`; an event without a
 * position (left the board entirely) gets `skipped`/`no_position`. Skipped rows
 * are never sent; they are the record of why nothing went out.
 *
 * Only real members are mailed: the board must be a live one (a test board
 * only when the sender captures mail), the participant a business linked to a
 * company, the recipient a current member with a verified address. Disabled
 * accounts and suppressed addresses get nothing, and events older than
 * MAX_RANKING_MAIL_AGE_MS are not mailed. Ranking mail never states an amount.
 */

export type RankingMailPurpose="ranking_overtaken"|"ranking_entered_top_three"|"ranking_new_number_one"|"ranking_left_top_three";

export const MAX_RANKING_MAIL_AGE_MS=24*60*60*1000;
/** At most one ranking mail per company member in this window. */
export const RANKING_MAIL_WINDOW_MS=12*60*60*1000;
/** Where ranking mail leads: the public sponsored ranking. */
export const RANKING_MAIL_PATH="/rankings";

/** Rank event kind -> mail, most important first. */
export const RANKING_MAIL_PRIORITY:readonly (readonly [string,RankingMailPurpose])[]=Object.freeze([
  ["new_number_one","ranking_new_number_one"],
  ["entered_top_3","ranking_entered_top_three"],
  ["left_top_3","ranking_left_top_three"],
  ["participant_overtaken","ranking_overtaken"],
]);
const PURPOSE=new Map(RANKING_MAIL_PRIORITY);
const GAINS:ReadonlySet<RankingMailPurpose>=new Set(["ranking_new_number_one","ranking_entered_top_three"]);
const PRIORITY_SQL=`CASE e.kind ${RANKING_MAIL_PRIORITY.map(([kind],i)=>`WHEN '${kind}' THEN ${i}`).join(" ")} END`;

const EVENT_ID=/^[A-Za-z0-9:_-]{1,100}$/;

/** The position an event's mail states: 1 for a new number one, else the payload's rank. */
export function rankingPosition(kind:string,payload:string):number|null {
  if(kind==="new_number_one")return 1;
  try {
    const rank=(JSON.parse(payload) as {rank?:unknown}).rank;
    return typeof rank==="number"&&Number.isSafeInteger(rank)&&rank>0?rank:null;
  } catch { return null; }
}

type Candidate={eventId:string;kind:string;payload:string;occurredAt:number;universeId:string;mode:"test"|"live";
  participantId:string;companyId:string;companyName:string;accountId:string;email:string;disabledAt:number|null;
  locale:string;rankingOff:number};

export type RankingProjection={projected:number;skipped:number;cancelled:number};

/** Turns committed rank events into outbox rows, oldest and most important first. */
export async function projectRankingMail(db:Database,now:number,options:{includeTestMode:boolean;limit?:number}):
  Promise<RankingProjection> {
  const rows=await db.prepare(`SELECT e.id AS eventId,e.kind,e.payload_json AS payload,e.occurred_at AS occurredAt,
      u.id AS universeId,u.mode,e.participant_id AS participantId,c.id AS companyId,c.name AS companyName,
      a.id AS accountId,a.email,a.disabled_at AS disabledAt,a.preferred_locale AS locale,
      EXISTS (SELECT 1 FROM account_notification_preferences n WHERE n.account_id=a.id AND n.category='ranking'
        AND n.state='disabled') AS rankingOff
    FROM participant_events e
    JOIN ranking_universes u ON u.id=e.universe_id
    JOIN participants p ON p.id=e.participant_id AND p.type='business'
    JOIN business_participants bp ON bp.participant_id=p.id
    JOIN companies c ON c.id=bp.company_id
    JOIN memberships m ON m.company_id=c.id
    JOIN accounts a ON a.id=m.account_id AND a.email_verified_at IS NOT NULL
    WHERE e.kind IN (${RANKING_MAIL_PRIORITY.map(()=>"?").join(",")}) AND e.occurred_at>=? AND (u.mode='live' OR ?=1)
      AND NOT EXISTS (SELECT 1 FROM ranking_mail_outbox r WHERE r.event_id=e.id AND r.account_id=a.id)
    ORDER BY e.occurred_at,${PRIORITY_SQL},e.id,a.id LIMIT ?`)
    .bind(...RANKING_MAIL_PRIORITY.map(([kind])=>kind),now-MAX_RANKING_MAIL_AGE_MS,options.includeTestMode?1:0,
      Math.min(Math.max(options.limit??100,1),500))
    .all<Candidate>();
  const result:RankingProjection={projected:0,skipped:0,cancelled:0};
  // Rows are inserted one at a time, so the window check sees what this run just wrote.
  for(const row of rows.results) {
    const purpose=PURPOSE.get(row.kind);
    if(!purpose||!EVENT_ID.test(row.eventId))continue;
    const position=rankingPosition(row.kind,row.payload);
    let state:"pending"|"skipped"|"cancelled"="pending",reason:string|null=null;
    if(row.disabledAt!==null)state="cancelled";
    else if(position===null)[state,reason]=["skipped","no_position"];
    else if(Number(row.rankingOff))[state,reason]=["skipped","preference_off"];
    // The window is per class (review of #182, F1): a gain (new #1, entered the
    // top three) is only held back by an earlier gain, so an "overtaken" mail
    // in the morning cannot swallow the "number one" the company paid for in
    // the afternoon. A loss is held back by any earlier ranking mail.
    else if(await db.prepare(`SELECT 1 AS found FROM ranking_mail_outbox WHERE company_id=? AND account_id=?
        AND state IN ('pending','delivered') AND event_at>?${GAINS.has(purpose)?` AND purpose IN (${[...GAINS].map(()=>"?").join(",")})`:""} LIMIT 1`)
      .bind(row.companyId,row.accountId,row.occurredAt-RANKING_MAIL_WINDOW_MS,...(GAINS.has(purpose)?[...GAINS]:[])).first())
      [state,reason]=["skipped","rate_limited"];
    const key=`ranking_mail:${row.eventId}:${row.accountId}`;
    const inserted=await db.prepare(`INSERT OR IGNORE INTO ranking_mail_outbox(id,event_id,universe_id,participant_id,
        company_id,account_id,mode,purpose,recipient_email,company_name,position,delivery_key,state,skip_reason,attempts,
        event_at,created_at,updated_at,locale) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?,?,?) RETURNING id`)
      .bind(key.replace("ranking_mail:","ranking-mail:"),row.eventId,row.universeId,row.participantId,row.companyId,
        row.accountId,row.mode,purpose,row.email,row.companyName,position,key,state,reason,row.occurredAt,now,now,row.locale)
      .all<{id:string}>();
    if(!inserted.results.length)continue;
    if(state==="pending")result.projected++; else if(state==="skipped")result.skipped++; else result.cancelled++;
  }
  return result;
}

/** The provider side of one ranking mail. */
export interface RankingMailSender {
  /** True only when mail is captured, never sent: then test boards mail too. */
  readonly includeTestMode:boolean;
  send(message:{purpose:RankingMailPurpose;deliveryKey:string;email:string;companyName:string;position:number;
    locale:string}):Promise<{providerMessageId:string;templateVersion?:string}>;
}

export type RankingDrainResult={delivered:number;failed:number;cancelled:number;parked:number};

/** Same rules as payment mail: park, cancel suppressed/disabled/opted-out (and test rows for a real sender), then send. */
export async function deliverPendingRankingMail(db:Database,now:number,sender:RankingMailSender,
  options:{limit?:number;retryDelaysMs?:readonly number[];maxAttempts?:number}={}):Promise<RankingDrainResult> {
  const delays=options.retryDelaysMs??[];
  if(delays.some(delay=>!Number.isSafeInteger(delay)||delay<0))
    throw new Error("retryDelaysMs must hold non-negative whole milliseconds");
  const maxAttempts=options.maxAttempts??8;
  if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1)throw new Error("maxAttempts must be a positive integer");
  const parked=(await db.prepare(`UPDATE ranking_mail_outbox SET state='failed',updated_at=?
    WHERE state='pending' AND attempts>=? RETURNING id`).bind(now,maxAttempts).all<{id:string}>()).results.length;
  const suppressed=(await db.prepare(`UPDATE ranking_mail_outbox SET state='cancelled',
      delivery_status='suppressed',delivery_status_at=?,updated_at=?
    WHERE state='pending' AND lower(recipient_email) IN
      (SELECT email FROM mail_suppressions WHERE reason IN ('bounced','suppressed')) RETURNING id`)
    .bind(now,now).all<{id:string}>()).results.length;
  // No longer a member, disabled, switched ranking mail off since projection, or a test row for a real sender.
  const disabled=(await db.prepare(`UPDATE ranking_mail_outbox SET state='cancelled',updated_at=?
    WHERE state='pending' AND (account_id IN (SELECT id FROM accounts WHERE disabled_at IS NOT NULL)
      OR NOT EXISTS (SELECT 1 FROM memberships m WHERE m.company_id=ranking_mail_outbox.company_id
        AND m.account_id=ranking_mail_outbox.account_id)
      OR EXISTS (SELECT 1 FROM account_notification_preferences n WHERE n.account_id=ranking_mail_outbox.account_id
        AND n.category='ranking' AND n.state='disabled')
      OR (mode<>'live' AND ?=0)) RETURNING id`)
    .bind(now,sender.includeTestMode?1:0).all<{id:string}>()).results.length;
  const delay=delays.length===1?"?":
    `CASE ${delays.slice(0,-1).map((_,i)=>`WHEN attempts<=${i+1} THEN ?`).join(" ")} ELSE ? END`;
  const backoff=delays.length===0?"":` AND (last_error_at IS NULL OR last_error_at<=?-(${delay}))`;
  const rows=await db.prepare(`SELECT id,purpose,delivery_key AS deliveryKey,recipient_email AS email,
      company_name AS companyName,position,locale
    FROM ranking_mail_outbox WHERE state='pending'${backoff} ORDER BY created_at LIMIT ?`)
    .bind(...(delays.length===0?[]:[now,...delays]),Math.min(Math.max(options.limit??25,1),100))
    .all<{id:string;purpose:RankingMailPurpose;deliveryKey:string;email:string;companyName:string;position:number;locale:string}>();
  let delivered=0,failed=0;
  for(const row of rows.results) {
    try {
      const accepted=await sender.send({purpose:row.purpose,deliveryKey:row.deliveryKey,email:row.email,
        companyName:row.companyName,position:Number(row.position),locale:row.locale});
      await db.prepare(`UPDATE ranking_mail_outbox SET state='delivered',delivered_at=?,provider_message_id=?,
        template_version=?,updated_at=? WHERE id=? AND state='pending'`)
        .bind(now,accepted.providerMessageId,accepted.templateVersion??null,now,row.id).all();
      delivered++;
    } catch(error) {
      failed++;
      const terminal=error instanceof PermanentMailRejection;
      await db.prepare(`UPDATE ranking_mail_outbox SET attempts=attempts+1,last_error_at=?,updated_at=?${
        terminal?",state='failed'":""} WHERE id=? AND state='pending'`).bind(now,now,row.id).all();
    }
  }
  return {delivered,failed,cancelled:suppressed+disabled,parked};
}

export type RankingMailSenderOptions={
  requests?:MailRequestStore;
  transport?:typeof fetch;
  capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>;
};

/** Renders and hands over one ranking mail, from the row alone, under the outbox delivery key. */
export function createRankingMailSender(env:MailEnvironment,options:RankingMailSenderOptions={}):RankingMailSender {
  let includeTestMode=false;
  try { includeTestMode=readMailConfig(env).MAIL_PROVIDER==="capture"; } catch { includeTestMode=false; }
  return {
    includeTestMode,
    async send({purpose,deliveryKey,email,companyName,position,locale}) {
      try {
        let link:string;
        try { link=mailAppUrl(env,RANKING_MAIL_PATH); }
        catch { throw new MailDeliveryError("configuration"); }
        ensureDeliveryEnabled(env);
        if(!options.requests)throw new MailDeliveryError("configuration");
        const request=await options.requests.resolve(deliveryKey,purpose,email,()=>{
          const rendered=renderMail(purpose,locale,{companyName,position,link});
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

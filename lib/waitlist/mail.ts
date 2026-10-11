import { PermanentMailRejection } from "../auth/accounts.ts";
import type { SecretProtector } from "../auth/secret-protector.ts";
import type { Database } from "../preseason/repository.ts";
import { mailAppUrl, type MailEnvironment } from "../email/config.ts";
import {
  deliverPreparedTransactional, ensureDeliveryEnabled, MailDeliveryError, prepareProviderRequest,
  type TransactionalMessage,
} from "../email/delivery.ts";
import { MailRequestError, type MailRequestStore } from "../email/provider-requests.ts";
import { renderMail } from "../email/templates.ts";
import { WAITLIST_CONFIRM_LIFETIME_MS, newWaitlistSecret, waitlistSecretHash } from "./service.ts";

/**
 * Double opt-in mail for the launch waitlist.
 *
 * The shape is the one account mail already has, projected from committed rows
 * like application mail:
 *
 * - The committed fact is a `pending` `waitlist_signups` row whose
 *   `confirm_requested_at` has not been projected yet. A request that did not
 *   commit has no mail, and the mail does not need a queue: nothing is lost
 *   while sending is switched off, the rows simply wait.
 * - Projecting mints the confirmation secret, stores only its hash on the signup
 *   row, and seals the link into the outbox row, in one batch. Two projectors at
 *   once are settled by `confirm_projected_at`: the loser's guarded UPDATE
 *   matches nothing, and so its outbox INSERT does too.
 * - The mail is the catalogue's existing `newsletter_confirmation` template,
 *   which already exists in all twenty locales; nothing new is invented for it.
 * - Rows that stopped being pending (confirmed, unsubscribed) are cancelled
 *   rather than sent, and an address the provider reported as a hard bounce or
 *   suppressed gets nothing.
 *
 * Only the confirmation is sent from here. Nothing in this module sends any
 * launch announcement: that needs the marketing transport, which the mail
 * configuration deliberately keeps switched off.
 */

export const WAITLIST_MAIL_PURPOSE="newsletter_confirmation" as const;
export const WAITLIST_CONFIRM_PATH="/waitlist/confirm";
/** A confirmation request older than this is not mailed: news that late is not wanted. */
export const MAX_WAITLIST_REQUEST_AGE_MS=7*24*60*60*1000;

const TOKEN=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

/** Turns committed confirmation requests into sealed outbox rows. Returns how many were queued. */
export async function projectWaitlistConfirmations(db:Database,protector:SecretProtector,now:number,limit=50):
  Promise<{projected:number}> {
  const rows=await db.prepare(`SELECT id,email,COALESCE(pending_locale,locale) AS locale,confirm_requested_at AS requestedAt FROM waitlist_signups
    WHERE status='pending' AND confirm_requested_at>=?
      AND (confirm_projected_at IS NULL OR confirm_projected_at<confirm_requested_at)
    ORDER BY confirm_requested_at,id LIMIT ?`)
    .bind(now-MAX_WAITLIST_REQUEST_AGE_MS,Math.min(Math.max(limit,1),200))
    .all<{id:string;email:string;locale:string;requestedAt:number}>();
  let projected=0;
  for(const row of rows.results) {
    const secret=newWaitlistSecret();
    const hash=await waitlistSecretHash(secret);
    const expiresAt=now+WAITLIST_CONFIRM_LIFETIME_MS;
    const outboxId=`waitlist-mail:${row.id}:${row.requestedAt}`;
    const deliveryKey=`waitlist_confirm:${row.id}:${row.requestedAt}`;
    const sealed=await protector.seal(JSON.stringify({token:`${row.id}.${secret}`,expiresAt}),outboxId);
    const results=await db.batch<{id:string}>([
      db.prepare(`UPDATE waitlist_signups SET confirm_token_hash=?,confirm_expires_at=?,confirm_projected_at=?,updated_at=?
        WHERE id=? AND status='pending' AND confirm_requested_at=?
          AND (confirm_projected_at IS NULL OR confirm_projected_at<confirm_requested_at) RETURNING id`)
        .bind(hash,expiresAt,row.requestedAt,now,row.id,row.requestedAt),
      db.prepare(`INSERT OR IGNORE INTO waitlist_mail_outbox(id,signup_id,requested_at,purpose,recipient_email,locale,
          delivery_key,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,state,attempts,created_at,updated_at)
        SELECT ?,?,?,?,?,?,?,?,?,?,?,'pending',0,?,?
        WHERE EXISTS (SELECT 1 FROM waitlist_signups WHERE id=? AND confirm_token_hash=? AND status='pending')`)
        .bind(outboxId,row.id,row.requestedAt,WAITLIST_MAIL_PURPOSE,row.email,row.locale,deliveryKey,
          sealed.version,sealed.keyId,sealed.nonce,sealed.ciphertext,now,now,row.id,hash),
    ]);
    if((results[0]?.results.length??0)===1)projected++;
  }
  return {projected};
}

/** The provider side of one confirmation mail. Same contract as `AuthMailSender`. */
export interface WaitlistMailSender {
  send(message:{deliveryKey:string;email:string;token:string;expiresAt:number;locale?:string}):
    Promise<{providerMessageId:string;templateVersion?:string}>;
}

export type WaitlistDrainResult={delivered:number;failed:number;expired:number;cancelled:number;parked:number};

/**
 * Sends what is pending and due, under the same rules as account mail: a
 * permanent refusal parks the row at once, anything else is retried under the
 * same key after the next delay, a row that has used `maxAttempts` is parked,
 * and a row whose signup is no longer pending or whose address is suppressed is
 * cancelled first. An expired link is never sent.
 */
export async function deliverPendingWaitlistMail(db:Database,protector:SecretProtector,now:number,
  sender:WaitlistMailSender,options:{limit?:number;retryDelaysMs?:readonly number[];maxAttempts?:number}={}):
  Promise<WaitlistDrainResult> {
  const delays=options.retryDelaysMs??[];
  if(delays.some(delay=>!Number.isSafeInteger(delay)||delay<0))
    throw new Error("retryDelaysMs must hold non-negative whole milliseconds");
  const maxAttempts=options.maxAttempts??8;
  if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1)throw new Error("maxAttempts must be a positive integer");
  const parked=(await db.prepare(`UPDATE waitlist_mail_outbox SET state='failed',updated_at=?
    WHERE state='pending' AND attempts>=? RETURNING id`).bind(now,maxAttempts).all<{id:string}>()).results.length;
  const suppressed=(await db.prepare(`UPDATE waitlist_mail_outbox SET state='cancelled',
      delivery_status='suppressed',delivery_status_at=?,updated_at=?
    WHERE state='pending' AND lower(recipient_email) IN
      (SELECT email FROM mail_suppressions WHERE reason IN ('bounced','suppressed')) RETURNING id`)
    .bind(now,now).all<{id:string}>()).results.length;
  const superseded=(await db.prepare(`UPDATE waitlist_mail_outbox SET state='cancelled',updated_at=?
    WHERE state='pending' AND signup_id IN (SELECT id FROM waitlist_signups WHERE status!='pending')
    RETURNING id`).bind(now).all<{id:string}>()).results.length;
  const delay=delays.length===1?"?":
    `CASE ${delays.slice(0,-1).map((_,i)=>`WHEN attempts<=${i+1} THEN ?`).join(" ")} ELSE ? END`;
  const backoff=delays.length===0?"":` AND (last_error_at IS NULL OR last_error_at<=?-(${delay}))`;
  const rows=await db.prepare(`SELECT id,delivery_key AS deliveryKey,locale,envelope_version AS version,
      envelope_key_id AS keyId,envelope_nonce AS nonce,envelope_ciphertext AS ciphertext
    FROM waitlist_mail_outbox WHERE state='pending'${backoff} ORDER BY created_at LIMIT ?`)
    .bind(...(delays.length===0?[]:[now,...delays]),Math.min(Math.max(options.limit??25,1),100))
    .all<{id:string;deliveryKey:string;locale:string;version:string;keyId:string;nonce:string;ciphertext:string}>();
  let delivered=0,failed=0,expired=0,handoffCancelled=0;
  for(const row of rows.results) {
    const opened=await protector.open({version:row.version,keyId:row.keyId,nonce:row.nonce,ciphertext:row.ciphertext},row.id);
    // Last local checkpoint before external handoff, in one read: the outbox row
    // must still be the pending row that was selected, the signup must still be
    // the pending request this row was projected from, and the database clock
    // says what time it is now. Decryption is asynchronous, so an unsubscribe, a
    // newer request or an expiry may have landed since the selection. Network
    // work already started cannot be recalled.
    const current=await db.prepare(`SELECT o.recipient_email AS email,o.requested_at AS requestedAt,
        s.status AS status,s.confirm_requested_at AS signupRequestedAt,s.confirm_token_hash AS tokenHash,
        s.confirm_expires_at AS signupExpiresAt,
        (CAST(strftime('%s','now') AS INTEGER)*1000
          + CAST(substr(strftime('%f','now'),4,3) AS INTEGER)) AS executionTime
      FROM waitlist_mail_outbox o LEFT JOIN waitlist_signups s ON s.id=o.signup_id
      WHERE o.id=? AND o.state='pending' AND o.envelope_ciphertext=?`)
      .bind(row.id,row.ciphertext)
      .first<{email:string;requestedAt:number;status:string|null;signupRequestedAt:number|null;
        tokenHash:string|null;signupExpiresAt:number|null;executionTime:number}>();
    if(!current)continue;
    const handoffNow=Math.max(now,current.executionTime);
    let payload:{token:string;expiresAt:number}|null=null;
    try {
      const parsed=opened===null?null:JSON.parse(opened) as {token?:unknown;expiresAt?:unknown};
      if(parsed&&typeof parsed.token==="string"&&TOKEN.test(parsed.token)&&Number.isSafeInteger(parsed.expiresAt))
        payload={token:parsed.token,expiresAt:parsed.expiresAt as number};
    } catch { payload=null; }
    if(!payload) {
      // An unreadable envelope is parked, never retried for ever and never replaced by a new token.
      failed++;
      await db.prepare("UPDATE waitlist_mail_outbox SET state='failed',last_error_at=?,updated_at=? WHERE id=? AND state='pending'")
        .bind(handoffNow,handoffNow,row.id).all();
      continue;
    }
    // Stale rather than merely old: the signup is no longer the pending request
    // this link was minted for (unsubscribed, confirmed, superseded by a newer
    // projection, or its secret gone), so nothing is sent.
    if(current.status!=="pending"||current.signupRequestedAt!==current.requestedAt||current.tokenHash===null) {
      handoffCancelled++;
      await db.prepare("UPDATE waitlist_mail_outbox SET state='cancelled',updated_at=? WHERE id=? AND state='pending'")
        .bind(handoffNow,row.id).all();
      continue;
    }
    // The stored expiry is authoritative; the sealed copy is only what the envelope claimed.
    if(current.signupExpiresAt===null||current.signupExpiresAt<=handoffNow||payload.expiresAt<=handoffNow) {
      expired++;
      await db.prepare("UPDATE waitlist_mail_outbox SET state='expired',updated_at=? WHERE id=? AND state='pending'")
        .bind(handoffNow,row.id).all();
      continue;
    }
    try {
      // The recipient is the row's own, never the sealed payload's.
      const accepted=await sender.send({deliveryKey:row.deliveryKey,email:current.email,token:payload.token,
        expiresAt:payload.expiresAt,locale:row.locale});
      await db.prepare(`UPDATE waitlist_mail_outbox SET state='delivered',delivered_at=?,provider_message_id=?,
        template_version=?,updated_at=? WHERE id=? AND state='pending'`)
        .bind(handoffNow,accepted.providerMessageId,accepted.templateVersion??null,handoffNow,row.id).all();
      delivered++;
    } catch(error) {
      failed++;
      const terminal=error instanceof PermanentMailRejection;
      await db.prepare(`UPDATE waitlist_mail_outbox SET attempts=attempts+1,last_error_at=?,updated_at=?${
        terminal?",state='failed'":""} WHERE id=? AND state='pending'`).bind(handoffNow,handoffNow,row.id).all();
    }
  }
  return {delivered,failed,expired,cancelled:suppressed+superseded+handoffCancelled,parked};
}

export type WaitlistMailSenderOptions={
  requests?:MailRequestStore;
  transport?:typeof fetch;
  capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>;
};

/** The confirmation link: a trusted origin, the confirm page, and the token as a query value. */
export function waitlistConfirmLink(env:MailEnvironment,token:string):string {
  if(typeof token!=="string"||!TOKEN.test(token))throw new MailDeliveryError("rejected");
  try { return mailAppUrl(env,`${WAITLIST_CONFIRM_PATH}?token=${encodeURIComponent(token)}`); }
  catch { throw new MailDeliveryError("configuration"); }
}

/**
 * Renders and hands over one confirmation mail, rendered from the row alone so a
 * retry repeats the first request byte for byte under the same idempotency key.
 */
export function createWaitlistMailSender(env:MailEnvironment,options:WaitlistMailSenderOptions={}):WaitlistMailSender {
  return {
    async send({deliveryKey,email,token,expiresAt,locale}) {
      try {
        const link=waitlistConfirmLink(env,token);
        ensureDeliveryEnabled(env);
        if(!options.requests)throw new MailDeliveryError("configuration");
        const request=await options.requests.resolve(deliveryKey,WAITLIST_MAIL_PURPOSE,email,()=>{
          const rendered=renderMail(WAITLIST_MAIL_PURPOSE,locale??"en",{link,expiresAt});
          return prepareProviderRequest(env,{to:email,subject:rendered.subject,text:rendered.text,
            html:rendered.html,idempotencyKey:deliveryKey},rendered.templateVersion);
        });
        const result=await deliverPreparedTransactional(env,deliveryKey,request,options.transport,options.capture);
        if(result.status==="accepted")return {providerMessageId:result.providerId,templateVersion:request.templateVersion};
        if(result.status==="captured")
          return {providerMessageId:`captured:${deliveryKey}`,templateVersion:request.templateVersion};
        throw new MailDeliveryError("configuration");
      } catch(error) {
        if((error instanceof MailDeliveryError||error instanceof MailRequestError)&&error.code==="rejected")
          throw new PermanentMailRejection();
        if(error instanceof MailRequestError)throw new MailDeliveryError(error.code);
        throw error;
      }
    },
  };
}

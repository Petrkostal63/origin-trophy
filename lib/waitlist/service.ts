import { emailSchema } from "../auth/password.ts";
import { parseToken } from "../auth/tokens.ts";
import { isLocale, type Locale } from "../i18n/locales.ts";
import type { Database } from "../preseason/repository.ts";

/**
 * The launch waitlist: people who asked to be emailed when Founding Ten opens.
 *
 * What this module guarantees, because each of these is a place a waitlist
 * quietly goes wrong:
 *
 * - **Consent is explicit and recorded.** A sign-up without `consent === true`
 *   is refused before anything is written. The row keeps the moment of consent
 *   and the version of the consent text that was shown, so the question "what
 *   exactly did this person agree to" has an answer.
 * - **Double opt-in.** A row starts `pending`. Only the link in the confirmation
 *   mail makes it `confirmed`, and only a `confirmed` row is ever a recipient.
 * - **One row per address, no oracle.** The address is normalized and unique.
 *   `signup` runs the same statements and returns the same thing whether the
 *   address is new, pending, confirmed or unsubscribed, so neither the response
 *   nor its cost says whether an address is already on the list. An existing row
 *   is never overwritten by a stranger's request: at most a fresh confirmation
 *   mail is asked for, no more than once a day per address.
 * - **Unsubscribe always works** and cannot be undone by an old confirmation link.
 * - **No public count.** Counts here are for the operator milestone page only.
 *   TODO(founder decision, issue #6): no public waitlist count is shown until the
 *   number is real and the founder approves showing it.
 */

/**
 * The version of the consent text people tick. The text itself lives in the
 * language catalogues (`waitlistConsent`); a test pins the canonical English and
 * Czech wording to this version, so changing the words without changing the
 * version fails the build instead of rewriting what past sign-ups agreed to.
 */
export const WAITLIST_CONSENT_VERSION="waitlist-consent.v1";

export const WAITLIST_KINDS=["company","individual"] as const;
export type WaitlistKind=(typeof WAITLIST_KINDS)[number];

/** How long a confirmation link lives. */
export const WAITLIST_CONFIRM_LIFETIME_MS=7*24*60*60*1000;
/** A pending or unsubscribed address can ask for a new confirmation mail this often, at most. */
export const WAITLIST_RESEND_INTERVAL_MS=24*60*60*1000;
export const WAITLIST_COMPANY_NAME_MAX=120;

export type WaitlistSignupError="invalid_email"|"invalid_kind"|"invalid_company_name"|"consent_required";
export type ValidWaitlistSignup={
  email:string;emailNormalized:string;kind:WaitlistKind;companyName:string|null;locale:Locale;
};

const base64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function sha256(value:string):Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))));
}
export const newWaitlistId=()=>base64url(crypto.getRandomValues(new Uint8Array(16)));
/** 32 random bytes: the unsubscribe capability and the confirmation secret share this shape. */
export const newWaitlistSecret=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
export const waitlistSecretHash=sha256;

/** Which language catalogue the person was looking at; anything else is English. */
export function waitlistLocale(value:unknown):Locale { return isLocale(value)?value:"en"; }

/**
 * Pure validation, so the rules are testable without a database. `consent` must
 * be the boolean `true`: a string, a number or a missing field is not consent.
 */
export function validateWaitlistSignup(input:{email?:unknown;kind?:unknown;companyName?:unknown;
  consent?:unknown;locale?:unknown}):{ok:true;value:ValidWaitlistSignup}|{ok:false;error:WaitlistSignupError} {
  const parsed=typeof input.email==="string"?emailSchema.safeParse(input.email):null;
  if(!parsed?.success)return {ok:false,error:"invalid_email"};
  if(typeof input.kind!=="string"||!(WAITLIST_KINDS as readonly string[]).includes(input.kind))
    return {ok:false,error:"invalid_kind"};
  const kind=input.kind as WaitlistKind;
  let companyName:string|null=null;
  if(input.companyName!==undefined&&input.companyName!==null) {
    if(typeof input.companyName!=="string")return {ok:false,error:"invalid_company_name"};
    // Control characters and runs of whitespace are removed, never stored.
    const flat=input.companyName.replace(/[\p{C}]/gu," ").replace(/\s+/g," ").trim();
    if(flat.length>WAITLIST_COMPANY_NAME_MAX)return {ok:false,error:"invalid_company_name"};
    // A company name means something only for a company; for an individual it is dropped.
    companyName=kind==="company"&&flat.length>0?flat:null;
  }
  if(input.consent!==true)return {ok:false,error:"consent_required"};
  return {ok:true,value:{email:parsed.data,emailNormalized:parsed.data,kind,companyName,
    locale:waitlistLocale(input.locale)}};
}

export type WaitlistConfirmResult={status:"confirmed";unsubscribeToken:string}|{status:"invalid"};
export type WaitlistUnsubscribeResult={status:"unsubscribed"}|{status:"invalid"};

const UNSUBSCRIBE_TOKEN=/^[A-Za-z0-9_-]{32,64}$/;

export class WaitlistService {
  private readonly db:Database;
  constructor(db:Database) { this.db=db; }

  /**
   * Records one consented request. Every branch runs the same batch, and the
   * caller always gives the same answer.
   *
   * 1. A new address gets a `pending` row and an audit event.
   * 2. A `pending` address gets, at most once a day, a new confirmation request
   *    (the mail projector sends it). Nothing else about the row changes: a
   *    stranger cannot rewrite someone else's record.
   * 3. An `unsubscribed` address that asks again is `pending` again (still
   *    unconfirmed, so still no mail beyond the confirmation), at most once a day.
   *    The requested kind, company, locale and consent are held in `pending_*`
   *    columns; the stored consent stays as it was until the confirmation link is
   *    used, so a stranger cannot rewrite what the owner agreed to.
   * 4. A `confirmed` address is left exactly as it is.
   */
  async signup(signup:ValidWaitlistSignup,now:number):Promise<void> {
    const id=newWaitlistId();
    const cutoff=now-WAITLIST_RESEND_INTERVAL_MS;
    await this.db.batch([
      this.db.prepare(`INSERT OR IGNORE INTO waitlist_signups(id,email_normalized,email,kind,company_name,locale,
          consent_text_version,consented_at,status,confirm_requested_at,unsubscribe_token,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,'pending',?,?,?,?)`)
        .bind(id,signup.emailNormalized,signup.email,signup.kind,signup.companyName,signup.locale,
          WAITLIST_CONSENT_VERSION,now,now,newWaitlistSecret(),now,now),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT 'waitlist-signup:'||id,NULL,'waitlist.signup',id,?,? FROM waitlist_signups WHERE id=?`)
        .bind(JSON.stringify({kind:signup.kind,consentTextVersion:WAITLIST_CONSENT_VERSION}),now,id),
      this.db.prepare(`UPDATE waitlist_signups SET confirm_requested_at=?,updated_at=?
        WHERE email_normalized=? AND status='pending' AND id<>? AND confirm_requested_at<=?`)
        .bind(now,now,signup.emailNormalized,id,cutoff),
      this.db.prepare(`UPDATE waitlist_signups SET status='pending',pending_kind=?,pending_company_name=?,
          pending_locale=?,pending_consent_text_version=?,pending_consented_at=?,unsubscribed_at=NULL,
          confirm_requested_at=?,updated_at=?
        WHERE email_normalized=? AND status='unsubscribed' AND id<>? AND confirm_requested_at<=?`)
        .bind(signup.kind,signup.companyName,signup.locale,WAITLIST_CONSENT_VERSION,now,now,now,
          signup.emailNormalized,id,cutoff),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT 'waitlist-resubscribe:'||id||':'||?,NULL,'waitlist.resubscribe_requested',id,?,?
        FROM waitlist_signups WHERE email_normalized=? AND id<>? AND status='pending' AND pending_consented_at=?
          AND confirm_requested_at=?`)
        .bind(String(now),JSON.stringify({consentTextVersion:WAITLIST_CONSENT_VERSION}),now,
          signup.emailNormalized,id,now,now),
    ]);
  }

  /**
   * The double opt-in click. The token is `<signup id>.<secret>` and only the
   * secret's hash is stored, compared inside the UPDATE, so a wrong secret
   * changes nothing. Used, expired, unknown, unsubscribed and malformed tokens
   * are all the same `invalid`. Returns the row's unsubscribe token so the
   * confirmation page can show a working unsubscribe link.
   */
  async confirm(token:unknown,now:number):Promise<WaitlistConfirmResult> {
    const parsed=parseToken(token);
    if(!parsed)return {status:"invalid"};
    const hash=await sha256(parsed.secret);
    const results=await this.db.batch<{unsubscribeToken:string}>([
      // Consent held by a re-request is applied only here, by the owner of the
      // mailbox, and the pending copy is cleared in the same statement.
      this.db.prepare(`UPDATE waitlist_signups SET status='confirmed',confirmed_at=COALESCE(confirmed_at,?),
          kind=CASE WHEN pending_consented_at IS NOT NULL THEN pending_kind ELSE kind END,
          company_name=CASE WHEN pending_consented_at IS NOT NULL THEN pending_company_name ELSE company_name END,
          locale=CASE WHEN pending_consented_at IS NOT NULL THEN pending_locale ELSE locale END,
          consent_text_version=CASE WHEN pending_consented_at IS NOT NULL THEN pending_consent_text_version
            ELSE consent_text_version END,
          consented_at=COALESCE(pending_consented_at,consented_at),
          pending_kind=NULL,pending_company_name=NULL,pending_locale=NULL,pending_consent_text_version=NULL,
          pending_consented_at=NULL,
          confirm_token_hash=NULL,confirm_expires_at=NULL,updated_at=?
        WHERE id=? AND status='pending' AND confirm_token_hash=? AND confirm_expires_at>?
        RETURNING unsubscribe_token AS unsubscribeToken`).bind(now,now,parsed.id,hash,now),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT 'waitlist-confirmed:'||id||':'||?,NULL,'waitlist.confirmed',id,?,?
        FROM waitlist_signups WHERE id=? AND status='confirmed' AND confirm_token_hash IS NULL AND updated_at=?`)
        .bind(String(now),JSON.stringify({consentTextVersion:WAITLIST_CONSENT_VERSION}),now,parsed.id,now),
    ]);
    const row=results[0]?.results[0];
    return row?{status:"confirmed",unsubscribeToken:row.unsubscribeToken}:{status:"invalid"};
  }

  /**
   * Unsubscribe by the row's own capability. Idempotent: a second click on the
   * same link is still "unsubscribed". Pending confirmation mail is cancelled and
   * any outstanding confirmation secret dies, so an old confirmation link cannot
   * switch the address back on.
   */
  async unsubscribe(token:unknown,now:number):Promise<WaitlistUnsubscribeResult> {
    if(typeof token!=="string"||!UNSUBSCRIBE_TOKEN.test(token))return {status:"invalid"};
    const results=await this.db.batch<{id:string}>([
      this.db.prepare(`UPDATE waitlist_signups SET status='unsubscribed',unsubscribed_at=?,
          pending_kind=NULL,pending_company_name=NULL,pending_locale=NULL,pending_consent_text_version=NULL,
          pending_consented_at=NULL,confirm_token_hash=NULL,confirm_expires_at=NULL,updated_at=?
        WHERE unsubscribe_token=? AND status!='unsubscribed' RETURNING id`).bind(now,now,token),
      this.db.prepare(`UPDATE waitlist_mail_outbox SET state='cancelled',updated_at=?
        WHERE state='pending' AND signup_id IN (SELECT id FROM waitlist_signups WHERE unsubscribe_token=?)`)
        .bind(now,token),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT 'waitlist-unsubscribed:'||id||':'||?,NULL,'waitlist.unsubscribed',id,'{}',?
        FROM waitlist_signups WHERE unsubscribe_token=? AND status='unsubscribed' AND unsubscribed_at=?`)
        .bind(String(now),now,token,now),
    ]);
    if(results[0].results.length===1)return {status:"unsubscribed"};
    const already=await this.db.prepare("SELECT 1 AS found FROM waitlist_signups WHERE unsubscribe_token=? AND status='unsubscribed'")
      .bind(token).first();
    return already?{status:"unsubscribed"}:{status:"invalid"};
  }
}

/**
 * Operator-only numbers. A sign-up counts once it is confirmed, and keeps
 * counting after an unsubscribe: "at least N people confirmed" stays true, so a
 * milestone can never un-happen. Nothing public reads these.
 */
export async function confirmedWaitlistCount(db:Database):Promise<number> {
  const row=await db.prepare("SELECT COUNT(*) AS n FROM waitlist_signups WHERE confirmed_at IS NOT NULL")
    .first<{n:number}>();
  return Number(row?.n??0);
}

/** When the Nth person confirmed, or null while fewer than N have. */
export async function nthWaitlistConfirmationAt(db:Database,n:number):Promise<number|null> {
  if(!Number.isSafeInteger(n)||n<1)return null;
  const row=await db.prepare(`SELECT confirmed_at AS at FROM waitlist_signups WHERE confirmed_at IS NOT NULL
    ORDER BY confirmed_at,id LIMIT 1 OFFSET ?`).bind(n-1).first<{at:number}>();
  return row?Number(row.at):null;
}

/** The unsubscribe page a future launch mail links to. Built from a trusted origin. */
export function waitlistUnsubscribePath(token:string):string {
  if(!UNSUBSCRIBE_TOKEN.test(token))throw new Error("Invalid unsubscribe token");
  return `/waitlist/unsubscribe?token=${encodeURIComponent(token)}`;
}

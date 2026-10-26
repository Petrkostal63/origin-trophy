import type { Database } from "../preseason/repository.ts";

export type RateLimitDecision={allowed:boolean;remaining:number;retryAfterSeconds:number};
export type RateLimitRule={limit:number;windowMs:number};

export interface RateLimiter {
  /** Counts one attempt against `scope:identity` and says whether it may proceed. */
  consume(scope:string,identity:string,rule:RateLimitRule,now:number):Promise<RateLimitDecision>;
  /** Removes counters whose window has passed, so the table does not grow forever. */
  purgeExpired(now:number):Promise<number>;
}

const encoder=new TextEncoder();
const toHex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");

/**
 * Keys are hashed before they are stored. The inputs are mailboxes and client
 * addresses, and a plain-text counter table would otherwise be a readable log of
 * who attempted what. Nothing secret - a password, a token - is ever part of a
 * key in the first place.
 *
 * The two parts are joined through JSON rather than concatenated, so no choice
 * of scope and identity can collide with a different pair.
 */
export async function rateLimitKey(scope:string,identity:string):Promise<string> {
  const digest=await crypto.subtle.digest("SHA-256",encoder.encode(JSON.stringify([scope,identity])));
  return toHex(new Uint8Array(digest));
}

/**
 * Persistent fixed-window limiter.
 *
 * An in-memory limiter is not a limiter on this runtime: isolates are recycled
 * constantly and never share memory, so a counter in a module variable resets
 * under exactly the load it is meant to stop. The counter therefore lives in the
 * database, which is the only state shared across isolates here.
 *
 * The whole read-modify-write is one statement. A SELECT followed by an UPDATE
 * would let two concurrent requests both read the same count and both decide
 * they were under the limit, which is precisely the bypass a limiter exists to
 * prevent; the upsert below settles it inside the engine instead.
 */
export class PersistentRateLimiter implements RateLimiter {
  private readonly db:Database;
  constructor(db:Database) {this.db=db;}

  async consume(scope:string,identity:string,rule:RateLimitRule,now:number):Promise<RateLimitDecision> {
    if(!Number.isSafeInteger(rule.limit)||rule.limit<=0)throw new Error("Invalid rate-limit rule");
    if(!Number.isSafeInteger(rule.windowMs)||rule.windowMs<=0)throw new Error("Invalid rate-limit rule");
    const key=await rateLimitKey(scope,identity);
    const cutoff=now-rule.windowMs;
    const row=await this.db.prepare(`INSERT INTO rate_limits(key_hash,window_start,count,expires_at)
      VALUES (?,?,1,?)
      ON CONFLICT(key_hash) DO UPDATE SET
        count=CASE WHEN rate_limits.window_start<=? THEN 1 ELSE rate_limits.count+1 END,
        window_start=CASE WHEN rate_limits.window_start<=? THEN ? ELSE rate_limits.window_start END,
        expires_at=CASE WHEN rate_limits.window_start<=? THEN ? ELSE rate_limits.expires_at END
      RETURNING count,window_start AS windowStart`)
      .bind(key,now,now+rule.windowMs,cutoff,cutoff,now,cutoff,now+rule.windowMs)
      .first<{count:number;windowStart:number}>();
    if(!row)throw new Error("Rate limiter did not return a counter");
    const resetAt=row.windowStart+rule.windowMs;
    return {
      allowed:row.count<=rule.limit,
      remaining:Math.max(0,rule.limit-row.count),
      retryAfterSeconds:Math.max(1,Math.ceil((resetAt-now)/1000)),
    };
  }

  async purgeExpired(now:number):Promise<number> {
    const rows=await this.db.prepare("DELETE FROM rate_limits WHERE expires_at<=? RETURNING key_hash")
      .bind(now).all<{key_hash:string}>();
    return rows.results.length;
  }
}

/**
 * The identity a limiter counts against.
 *
 * Only the platform's own client-address header is trusted. On this runtime
 * Cloudflare sets CF-Connecting-IP at its edge and a client cannot forge it,
 * whereas X-Forwarded-For is attacker-controlled: honouring it would let one
 * caller spread its attempts across unlimited synthetic identities and never hit
 * a limit. It is deliberately not consulted.
 *
 * When no trusted address is available the request still gets limited, in a
 * single shared bucket, rather than being waved through.
 */
export const UNTRUSTED_CLIENT_IDENTITY="no-trusted-client-address";

export function trustedClientIdentity(request:Request):string {
  const address=request.headers.get("cf-connecting-ip");
  if(typeof address!=="string")return UNTRUSTED_CLIENT_IDENTITY;
  const trimmed=address.trim();
  if(!trimmed||trimmed.length>64||!/^[0-9a-fA-F:.]+$/.test(trimmed))return UNTRUSTED_CLIENT_IDENTITY;
  return trimmed;
}

/** Rules for the auth-sensitive operations, per client identity unless noted. */
export const AUTH_RATE_RULES={
  signUp:{limit:5,windowMs:60*60*1000},
  // The "you already have an account" mail a sign-up with a taken address sends,
  // per address: at most two a day, whoever is typing it in.
  existingAccountNotice:{limit:2,windowMs:24*60*60*1000},
  signIn:{limit:10,windowMs:15*60*1000},
  // Starting a Google/Apple sign-in, per client: its own budget, so it never
  // locks a person out of password sign-in or the other way round.
  federatedStart:{limit:20,windowMs:15*60*1000},
  // Keyed on the identifier typed into the form rather than on the source, so
  // guesses against one account are capped however many sources they come from.
  // Tighter than the per-source limit because a real person signing in to the
  // same account ten times in an hour is already unusual, while an attacker
  // needs thousands. Counted for identifiers that do not exist too, so the
  // refusal never doubles as an account-existence oracle.
  signInPerAccount:{limit:10,windowMs:60*60*1000},
  verificationRequest:{limit:5,windowMs:60*60*1000},
  passwordResetRequest:{limit:5,windowMs:60*60*1000},
  passwordResetComplete:{limit:10,windowMs:60*60*1000},
  passwordChange:{limit:10,windowMs:60*60*1000},
  // Authenticated and keyed on the account: lifecycle operations somebody
  // performs on their own account a handful of times, never in a loop.
  accountLifecycle:{limit:5,windowMs:60*60*1000},
  localePreference:{limit:30,windowMs:60*60*1000},
  notificationPreferences:{limit:30,windowMs:60*60*1000},
  // Unauthenticated and password-checking, so it is keyed on the client address
  // and carries the same budget as sign-in: it is the same kind of target.
  accountReactivate:{limit:10,windowMs:15*60*1000},
  // Business onboarding. Saving a draft is a form autosave, so it gets room;
  // asking for claim mail is a send, so it gets the same budget as the other
  // mail requests; consuming a claim token is keyed on the client address
  // because the caller is not authenticated yet.
  businessDraftSave:{limit:120,windowMs:60*60*1000},
  // The company profile editor (lib/business/profile.ts), per account.
  companyProfileSave:{limit:60,windowMs:60*60*1000},
  // The ARES autofill (lib/business/ares.ts): a lookup per typed IČO, per account.
  aresLookup:{limit:30,windowMs:60*60*1000},
  workEmailVerificationRequest:{limit:5,windowMs:60*60*1000},
  workEmailVerify:{limit:10,windowMs:60*60*1000},
  businessManualReview:{limit:3,windowMs:24*60*60*1000},
  // Submitting creates a company. One account has one application, so a
  // successful submission can only happen once at all; the budget exists to
  // cover honest retries after a refusal or a dropped response.
  businessSubmit:{limit:10,windowMs:60*60*1000},
  // Uploading a logo, keyed on the account. Each attempt stores up to 256 KiB
  // and supersedes the previous pending submission, so the budget is small: it
  // covers getting the picture right, not a loop.
  brandAssetSubmit:{limit:20,windowMs:60*60*1000},
  // Starting or resuming a checkout, keyed on the account. Each attempt may ask
  // the payment provider for a session, so the budget covers honest retries.
  businessCheckout:{limit:20,windowMs:60*60*1000},
  // Reviewer decisions, keyed on the reviewer. A person working a queue makes
  // many of these in a sitting, so the budget is wide; it exists to bound a
  // stuck client, not to pace an operator.
  businessReview:{limit:120,windowMs:60*60*1000},
  // Launch waitlist. Sign-up is unauthenticated and writes a row and may cause a
  // mail, so it is limited per client address and, separately, per address typed
  // into the form (counted whether or not the address is already on the list, so
  // the refusal is no oracle and one mailbox cannot be mail-bombed). Confirming
  // and unsubscribing consume a token a person was sent, keyed on the client.
  waitlistSignup:{limit:10,windowMs:60*60*1000},
  waitlistSignupPerEmail:{limit:3,windowMs:24*60*60*1000},
  waitlistToken:{limit:30,windowMs:60*60*1000},
  // People name reservation, keyed on the account: a handful of tries to find
  // a free name, not a way to probe which names are taken.
  peopleNameReservation:{limit:20,windowMs:60*60*1000},
  // People profile submission, keyed on the account.
  peopleProfile:{limit:20,windowMs:60*60*1000},
  // People review decisions, keyed on the reviewer.
  peopleReview:{limit:300,windowMs:60*60*1000},
  // People portrait uploads, keyed on the account.
  peoplePortrait:{limit:10,windowMs:60*60*1000},
  // People checkout starts, keyed on the account.
  peopleCheckout:{limit:30,windowMs:60*60*1000},
  // Operator page: the milestone sync, keyed on the administrator.
  launchMilestones:{limit:60,windowMs:60*60*1000},
  // Anonymous bearer-token consumption uses the same budget as reset completion.
  verificationConsume:{limit:10,windowMs:60*60*1000},
} as const satisfies Record<string,RateLimitRule>;

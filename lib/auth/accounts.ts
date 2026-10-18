import { isLocale } from "../i18n/locales.ts";
import { MutationPermissionError } from "./mutation-database.ts";
import type { Database } from "../preseason/repository.ts";
import { readLoginIdentifier, readSealedSecret } from "./login-identifier.ts";
import { matchingTotpStep } from "./totp.ts";
import { SessionService, type SessionIdentity } from "./session.ts";
import {
  DEFAULT_ITERATIONS, emailSchema, equalizeVerificationCost, hashPassword, passwordSchema,
  verifyPassword, type StoredCredential,
} from "./password.ts";
import {
  AuthTokenService, EMAIL_VERIFICATION_LIFETIME_MS, PASSWORD_RESET_LIFETIME_MS,
  type TokenPurpose,
} from "./tokens.ts";
import type { SecretProtector } from "./secret-protector.ts";

export const PASSWORD_PROVIDER="password";

export type DeliveryIntent={accountId:string;email:string;token:string;expiresAt:number;purpose:TokenPurpose};

/**
 * What the request path schedules. It says nothing about whether an account
 * exists. `requestId` is fresh random data generated once per request and never
 * derived from the address, so it is the de-duplication key for an at-least-once
 * queue without being a hash anyone could precompute from an email.
 */
export type PasswordResetRequestIntent={kind:"password_reset_request";requestId:string;email:string;requestedAt:number};

/**
 * The verification equivalent. It carries an account id rather than an address
 * because the requester is already authenticated, so nothing here is a lookup
 * key anyone could probe.
 */
export type EmailVerificationRequestIntent={
  kind:"email_verification_request";requestId:string;accountId:string;requestedAt:number};

/**
 * Durable hand-off for verification requests, mirroring ResetRequestScheduler.
 * `schedule` returns a Promise and is awaited, so a queue that cannot accept the
 * request is reported instead of being lost when the isolate is torn down.
 */
export interface VerificationRequestScheduler {
  schedule(intent:EmailVerificationRequestIntent):Promise<void>;
}

/**
 * How long a queued reset request stays fulfillable. A durable queue can hold or
 * retry a message long after the person gave up, and minting a fresh one-hour
 * token hours later would hand out a live credential-recovery secret nobody is
 * waiting for. Fifteen minutes is far above normal queue latency and retry
 * backoff, and far below the token's own lifetime.
 */
export const MAX_RESET_REQUEST_AGE_MS=15*60*1000;

/** The same bound for queued verification requests, for the same reasons. */
export const MAX_VERIFICATION_REQUEST_AGE_MS=15*60*1000;

/**
 * How coarsely a rejected sign-in is recorded: one row per subject per hour.
 *
 * The bucket is what lets every rejection path run the same statement. Only a
 * rejection for an account that exists has a per-attempt subject to name, so a
 * per-attempt row was possible on that path and nowhere else - and awaiting
 * that write is what made a real account measurably slower to reject than an
 * unknown one. It also stops an unauthenticated caller growing this table
 * without limit by guessing at an address they know exists.
 */
export const REJECTION_AUDIT_BUCKET_MS=60*60*1000;

/** The audit subject for a rejection with no account behind it. */
export const UNKNOWN_SIGNIN_SUBJECT="unknown-identifier";

/**
 * The one boundary the request path crosses, for every syntactically valid
 * address alike.
 *
 * `schedule` returns a Promise and is awaited, deliberately. A void callback
 * looked cheaper but is not a durable async boundary: an async implementation
 * would return a Promise nobody holds, a later rejection would escape a
 * synchronous try/catch as an unhandled rejection, and a serverless runtime can
 * tear down the isolate before an unawaited hand-off is durable. Awaiting an
 * explicit Promise is what makes the hand-off real.
 *
 * Because the call is identical whether or not the address has an account, its
 * cost and its failure mode are account-independent, which is what keeps the
 * neutral response neutral in practice and not just in shape.
 */
export interface ResetRequestScheduler { schedule(intent:PasswordResetRequestIntent):Promise<void>; }

/**
 * Worker-side hand-off to the future P0.4 mail/outbox boundary. Awaited, since
 * by this point the account has already been resolved off the request path and
 * timing no longer reveals anything to a requester.
 */
export interface MailIntentSink { deliver(intent:DeliveryIntent):Promise<void>; }

/**
 * The mail boundary for auth delivery, reset and verification alike. `deliveryKey` is stable across every
 * retry of the same logical message and is passed to the provider explicitly.
 *
 * Exactly-once external delivery cannot be guaranteed across the gap between
 * "provider accepted" and "we recorded that it accepted": a crash in that window
 * is indistinguishable from a crash just before acceptance, so the retry must
 * happen and the provider is the only party able to suppress the duplicate.
 * P0.4 must therefore pass `deliveryKey` to the provider's own idempotency
 * mechanism where one exists, or the strongest equivalent it offers.
 */
/**
 * Which message the provider is being asked to send. Explicit and typed, so the
 * P0.4 adapter selects its template and link semantics from this and never by
 * parsing deliveryKey - that value exists to be a stable idempotency key, and
 * making behaviour depend on its shape would quietly couple provider logic to a
 * string format nobody intended as an API.
 */
export type AuthMailPurpose="password_reset"|"email_verification"|"work_email_verification";

export interface AuthMailSender {
  /**
   * Resolves only when the provider accepted the message, with the template
   * version it was rendered from when the sender knows it. Throws
   * `PermanentMailRejection` when the provider refused this message for good;
   * any other error is treated as transient and retried under the same key.
   */
  send(message:{purpose:AuthMailPurpose;deliveryKey:string;email:string;token:string;expiresAt:number;locale?:string}):
    Promise<{providerMessageId:string;templateVersion?:string}>;
}

/**
 * The typed outcome a sender uses for "never going to work": the provider
 * refused this exact message (a rejected recipient, an invalid request), so
 * resending it would only fail again. The outbox parks such a row as terminal
 * 'failed' at once instead of retrying it for ever. Throttling, provider
 * outages and unknown errors are not this; they stay pending and retry.
 */
export class PermanentMailRejection extends Error {
  constructor() { super("Mail permanently rejected by the provider"); this.name="PermanentMailRejection"; }
}

/** What the sealed outbox envelope holds. Never persisted unencrypted. */
type SealedResetPayload={token:string;email:string;expiresAt:number};

/**
 * Parses a decrypted envelope defensively. Authenticated decryption proves the
 * bytes are ours, not that they are shaped the way this build expects: an older
 * or newer writer, or a partially written row, would still arrive here. Returns
 * null instead of throwing so one bad row cannot take down a delivery pass.
 */
function readSealedPayload(plaintext:string):SealedResetPayload|null {
  try {
    const value=JSON.parse(plaintext) as Partial<SealedResetPayload>;
    if(typeof value?.token!=="string"||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value.token))return null;
    if(typeof value.email!=="string"||!value.email.includes("@")||value.email.length>254)return null;
    const expiresAt=value.expiresAt;
    if(typeof expiresAt!=="number"||!Number.isSafeInteger(expiresAt)||expiresAt<=0)return null;
    return {token:value.token,email:value.email,expiresAt};
  } catch { return null; }
}

/**
 * Sign-up never reports whether the address was already registered. Returning
 * "already registered" here would turn the form into an account-existence
 * oracle, which is the same leak the master plan forbids for password reset;
 * there is no reason to close it in one flow and leave it open in the other.
 * The person who actually controls the mailbox learns which case occurred from
 * the email sent in P0.2B: "confirm your address" or "you already have one".
 */
/**
 * `existing` is server-side only: the route uses it to tell the address's
 * owner, by mail, that they already have an account. It never reaches the
 * response, which stays the same for a new and an existing address.
 */
export type SignUpResult={status:"verification_pending";existing?:{accountId:string;verified:boolean}}|{status:"verification_mail_deferred"};
export type SignInResult=
  |{status:"authenticated";token:string;sessionId:string;accountId:string;expiresAt:number}
  /**
   * The password was right, a second factor is enrolled, and no code was
   * presented. This is the only thing a sign-in ever says beyond "rejected", and
   * it is reachable only with a correct password, so it tells an attacker
   * nothing they did not already have.
   */
  |{status:"second_factor_required"}
  |{status:"rejected"};

type CredentialRow=StoredCredential&{accountId:string;disabledAt:number|null};

export class AccountService {
  private readonly db:Database;
  private readonly sessions:SessionService;
  private readonly tokens:AuthTokenService;
  private readonly iterations:number;
  /**
   * `protector` is only needed to open an enrolled second factor. Without one,
   * an account that has a second factor enrolled cannot sign in at all, which is
   * the safe direction: a misconfigured deployment locks the administrator out
   * rather than waving the factor through.
   */
  private readonly protector?:SecretProtector;
  constructor(db:Database,iterations=DEFAULT_ITERATIONS,protector?:SecretProtector) {
    this.db=db;this.sessions=new SessionService(db);this.tokens=new AuthTokenService(db);this.iterations=iterations;
    this.protector=protector;
  }

  /**
   * Registers an account and, when a `scheduler` is given, hands the first
   * verification request to the same durable queue the resend route uses. The
   * intent is scheduled only AFTER the account batch has committed, because the
   * consumer looks the account up by id: an intent that reaches the queue before
   * the row exists is discarded as "no such account" and the mail never comes.
   *
   * The intent carries the account id and a fresh requestId, exactly like the
   * resend intent, so the consumer's single path (token, audit and encrypted
   * outbox row in one transaction, idempotent by requestId) serves both.
   *
   * An address that is already registered schedules nothing and spends the same
   * hashing work, so the neutral response is unchanged. A queue that refuses the
   * intent is reported as `verification_mail_deferred`: the account stays (the person
   * can sign in and use the resend route), but the caller must not claim mail
   * is on its way. No scheduler means the caller deliberately sends no mail
   * (direct service callers); the HTTP handler refuses that case itself.
   */
  async signUp(input:{email:string;password:string;locale?:unknown},now:number,id=crypto.randomUUID(),
    scheduler?:VerificationRequestScheduler):Promise<SignUpResult> {
    const email=emailSchema.parse(input.email);
    passwordSchema.parse(input.password);
    const existing=await this.db.prepare("SELECT id,email_verified_at AS verifiedAt FROM accounts WHERE email=?")
      .bind(email).first<{id:string;verifiedAt:number|null}>();
    if(existing) {
      // Spend the same work as a real registration so the neutral response is
      // not undermined by an obviously faster one.
      await equalizeVerificationCost(this.iterations);
      return {status:"verification_pending",existing:{accountId:existing.id,verified:existing.verifiedAt!==null}};
    }
    const credential=await hashPassword(input.password,this.iterations);
    try {
      await this.db.batch([
        this.db.prepare("INSERT INTO accounts(id,provider,subject,email,created_at,preferred_locale) VALUES (?,?,?,?,?,?)")
          .bind(id,PASSWORD_PROVIDER,email,email,now,isLocale(input.locale)?input.locale:"en"),
        this.db.prepare("INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at) VALUES (?,?,?,?,?,?)")
          .bind(id,credential.algorithm,credential.iterations,credential.salt,credential.hash,now),
        this.db.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,'account.created',?,?,?)")
          .bind(`account-created:${id}`,id,id,JSON.stringify({provider:PASSWORD_PROVIDER}),now),
      ]);
    } catch(error) {
      if(error instanceof MutationPermissionError)throw error;
      // The existence check above cannot be atomic with the insert, so two
      // concurrent registrations of the same new address both reach this point
      // and one loses the unique index. The loser must still return the neutral
      // result, or the race becomes the account-existence oracle that the
      // neutral response exists to prevent.
      //
      // Whether this was that race is decided by re-reading the row rather than
      // by matching a driver error string, which differs between node:sqlite and
      // D1 and would silently stop working on one of them. A foreign winner
      // means the race happened; anything else is a real failure and is
      // rethrown, so unrelated database errors are not swallowed. The insert is
      // a plain INSERT inside a transaction, never an upsert, so the winner's
      // credential is left exactly as it was.
      const winner=await this.db.prepare("SELECT id FROM accounts WHERE email=?").bind(email).first<{id:string}>();
      if(!winner||winner.id===id)throw error;
      return {status:"verification_pending"};
    }
    if(scheduler) {
      try {
        await scheduler.schedule({kind:"email_verification_request",requestId:this.tokens.newRequestId(),
          accountId:id,requestedAt:now});
      } catch(error) {
        // Name only: the message of a queue error can carry request detail, and
        // nothing here may log the address, the account id or the intent.
        console.warn("auth.signup.verification_schedule_failed",error instanceof Error?error.name:"unknown");
        return {status:"verification_mail_deferred"};
      }
    }
    return {status:"verification_pending"};
  }

  /**
   * One rejection shape for every failure - malformed input, unknown address,
   * wrong password, disabled account, credential-less account - and the same
   * work in each case, so neither the response nor its timing distinguishes
   * them.
   *
   * "The same work" is meant literally, and it did not used to be. Every path
   * spent the same derivation, but only a rejection for an account that
   * *exists* had an audit row to write, so that path awaited a database write
   * the others did not. Measured on the deployed preview, four samples each
   * after a warm-up request: a wrong password took 307-360 ms and an unknown
   * address 298-317 ms, medians 334 against 304. Thirty milliseconds is small
   * but it was consistent, and consistent is all an account-existence oracle
   * needs. Now every rejection executes the same bucketed audit statement,
   * whether or not there is an account behind it, and the same measurement puts
   * the existing account at 379 ms against 429 ms for the unknown one - the
   * sign reversed and the difference inside the spread.
   *
   * The timing is evidence, not the guarantee. Edge latency varies too much to
   * prove the absence of a small gap, so the test counts the statements each
   * path executes instead. That is the invariant; the numbers only show it
   * holding where it matters.
   */
  async signIn(input:{email:string;password:string;totpCode?:string},now:number):Promise<SignInResult> {
    // The field is still called `email` on the wire, but it identifies an
    // account by address *or* by login name: the two operational accounts
    // (`admin-origin`, `guest`) have no mailbox and sign in by name. Which kind
    // it is decides only which column is matched, never how much work is spent
    // or what a failure looks like.
    const identifier=readLoginIdentifier(input.email);
    if(!identifier||typeof input.password!=="string") {
      await equalizeVerificationCost(this.iterations);
      await this.auditRejectedSignIn(null,"malformed_input",now);
      return {status:"rejected"};
    }
    const row=await this.db.prepare(`SELECT c.account_id AS accountId,c.algorithm,c.iterations,c.salt,c.hash,
      a.disabled_at AS disabledAt,a.platform_role AS platformRole,
      a.totp_secret AS totpSecret,a.totp_enrolled_at AS totpEnrolledAt
      FROM accounts a LEFT JOIN account_credentials c ON c.account_id=a.id
      WHERE ${identifier.kind==="email"?"a.email=?":"a.username=?"}`)
      .bind(identifier.value).first<CredentialRow&{platformRole:string|null;
        totpSecret:string|null;totpEnrolledAt:number|null}|null>();
    if(!row||!row.accountId) {
      await equalizeVerificationCost(this.iterations);
      await this.auditRejectedSignIn(null,"unknown_identifier",now);
      return {status:"rejected"};
    }
    const valid=await verifyPassword(input.password,row);
    // Check the password even for a disabled account, so that disabling does not
    // become a faster, distinguishable path.
    if(!valid||row.disabledAt!==null) {
      await this.auditRejectedSignIn(row.accountId,valid?"disabled":"invalid_credentials",now);
      return {status:"rejected"};
    }
    // A second factor, where one is enrolled. The password is verified first and
    // always, so a wrong password and a wrong code cost the same and neither
    // reveals which half was wrong: both answer `rejected`. Only the separate
    // `second_factor_required` answer - reached with a correct password and no
    // code presented - tells the person a code is wanted, which is the one thing
    // they need to know to finish signing in.
    // A damaged or unenrolled admin never falls back to password-only.
    if((row.platformRole==="admin"&&(row.totpEnrolledAt===null||row.totpSecret===null))
      ||(row.totpEnrolledAt===null)!==(row.totpSecret===null))return {status:"rejected"};
    let totpStep:number|null=null;
    if(row.totpEnrolledAt!==null) {
      const secret=row.totpSecret===null?null:await this.protector?.open(
        readSealedSecret(row.totpSecret),`totp:${row.accountId}`);
      if(secret===null||secret===undefined) {
        await this.auditRejectedSignIn(row.accountId,"second_factor_unreadable",now);
        return {status:"rejected"};
      }
      const presented=typeof input.totpCode==="string"?input.totpCode.trim():"";
      if(presented==="")return {status:"second_factor_required"};
      totpStep=await matchingTotpStep(secret,presented,now);
      if(totpStep===null) {
        await this.auditRejectedSignIn(row.accountId,"second_factor_invalid",now);
        return {status:"rejected"};
      }
    }
    const session=await this.sessions.createAuthenticated(row.accountId,now,{...row,
      platformRole:row.platformRole??"user",totpStep});
    if(!session)return {status:"rejected"};
    return {status:"authenticated",token:session.token,sessionId:session.sessionId,accountId:row.accountId,expiresAt:session.expiresAt};
  }

  /**
   * Takes the authenticated identity rather than a loose pair of ids, so the
   * session being ended is the one the caller actually proved control of. The
   * revocation is scoped by account in SQL, so a mismatch cannot touch another
   * account's session even if the caller constructs the identity by hand.
   *
   * A mismatch fails closed: nothing is revoked and no audit record is written,
   * because an audit line naming an account that did not own the session is
   * worse than no line at all.
   */
  async signOut(identity:SessionIdentity,now:number):Promise<void> {
    const revoked=await this.sessions.revoke(identity.sessionId,identity.accountId,"signed_out",now);
    if(!revoked)throw new Error("Session does not belong to the authenticated account");
    await this.audit(`signout:${identity.sessionId}`,identity.accountId,"account.signout",{sessionId:identity.sessionId},now);
  }

  /** Revokes every live session, e.g. after a password change or a disable. */
  async signOutEverywhere(accountId:string,reason:"signed_out_all"|"password_changed"|"account_disabled",now:number):Promise<void> {
    await this.sessions.revokeAllForAccount(accountId,reason,now);
    await this.audit(`signout-all:${accountId}:${now}`,accountId,"account.signout_all",{reason},now);
  }

  /**
   * The caller receives the token only through `deliver`, never through the
   * return value, so a route cannot accidentally serialise it into a response.
   * `deliver` is invoked only when a token was actually issued.
   */
  /**
   * Request side only. No token is minted and no audit row is written here.
   *
   * The previous shape persisted a token, wrote the audit, and only then awaited
   * delivery, so a hand-off failure left a live verification credential and an
   * audit line claiming a mail that was never accepted - and the caller still
   * saw 202. Nothing is durable until the queue has taken the request, which is
   * the only thing 202 is now allowed to mean.
   */
  async requestEmailVerification(accountId:string,now:number,scheduler?:VerificationRequestScheduler):
    Promise<{status:"verification_sent"}|{status:"delivery_unavailable"}> {
    // No scheduler is not a quiet success. The HTTP route already refuses
    // earlier, but the service owns this contract: a direct caller must not be
    // able to reintroduce a fake 202 by simply forgetting the queue.
    if(!scheduler)return {status:"delivery_unavailable"};
    const requestId=this.tokens.newRequestId();
    try {
      await scheduler.schedule({kind:"email_verification_request",requestId,accountId,requestedAt:now});
    } catch {
      // Reported, not swallowed, for the same reason as the reset path: a 202
      // for a request nobody queued is a promise of mail that will never come.
      return {status:"delivery_unavailable"};
    }
    return {status:"verification_sent"};
  }

  /**
   * Worker side, never reachable by the requester.
   *
   * Idempotent by requestId through the unique auth_tokens.request_id index, so
   * an at-least-once redelivery cannot mint a second live verification
   * credential. The token insert is guarded on the account still being enabled
   * AND still unverified, evaluated inside the transaction, so an account
   * disabled or verified between the queue accepting the request and the worker
   * running it produces nothing at all - no token, no audit.
   */
  /**
   * Worker side, mirroring preparePasswordResetFulfilment exactly.
   *
   * Token, audit event and encrypted outbox row become durable in ONE
   * transaction, so the previous failure mode is gone: there is no ordering in
   * which a live verification credential exists while the mail that carries it
   * was never durably accepted.
   *
   * Idempotent by requestId through the unique auth_tokens.request_id index, so
   * an at-least-once redelivery reuses the same logical message rather than
   * minting a second one.
   */
  async prepareEmailVerificationFulfilment(intent:EmailVerificationRequestIntent,now:number,
    protector:SecretProtector):Promise<{status:"prepared"}|{status:"discarded"}|{status:"already_processed"}> {
    if(typeof intent?.requestId!=="string"||!/^[A-Za-z0-9_-]{16,128}$/.test(intent.requestId))
      return {status:"discarded"};
    if(typeof intent.accountId!=="string"||intent.accountId.length===0)return {status:"discarded"};
    // A queue that held or retried this for too long must not mint a fresh
    // credential nobody is waiting for; a future-dated request is equally
    // untrustworthy. Same rule, same reasoning as the reset stream.
    const age=now-intent.requestedAt;
    if(!Number.isSafeInteger(age)||age<0||age>MAX_VERIFICATION_REQUEST_AGE_MS)return {status:"discarded"};
    if(await this.wasMailRequestPrepared(intent.requestId))return {status:"already_processed"};
    const account=await this.db.prepare(`SELECT id,email FROM accounts
      WHERE id=? AND disabled_at IS NULL AND email_verified_at IS NULL`)
      .bind(intent.accountId).first<{id:string;email:string}>();
    if(!account)return {status:"discarded"};

    const prepared=await this.tokens.prepare(account.id,"email_verification",now,
      EMAIL_VERIFICATION_LIFETIME_MS,intent.requestId);
    const sealed=await protector.seal(JSON.stringify(
      {token:prepared.token,email:account.email,expiresAt:prepared.expiresAt}),intent.requestId);
    const deliveryKey=`email_verification:${intent.requestId}`;
    const persisted=[prepared.tokenId,intent.requestId];
    try {
      const results=await this.db.batch<{id:string}>([
        this.tokens.insertStatement(prepared,{requireUnverifiedAccount:true}),
        this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
          SELECT ?,?,'account.email_verification_requested',?,?,? WHERE ${AuthTokenService.TOKEN_PERSISTED_GUARD}`)
          .bind(`email-verify-request:${intent.requestId}`,account.id,account.id,
            JSON.stringify({tokenId:prepared.tokenId,expiresAt:prepared.expiresAt,requestId:intent.requestId}),
            now,...persisted),
        this.db.prepare(`INSERT INTO auth_mail_outbox(id,request_id,purpose,account_id,token_id,recipient_email,
          delivery_key,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,locale,state,attempts,created_at,updated_at)
          SELECT ?,?,'email_verification',?,?,?,?,?,?,?,?,(SELECT preferred_locale FROM accounts WHERE id=?),'pending',0,?,? WHERE ${AuthTokenService.TOKEN_PERSISTED_GUARD}`)
          .bind(`outbox:${intent.requestId}`,intent.requestId,account.id,prepared.tokenId,account.email,
            deliveryKey,sealed.version,sealed.keyId,sealed.nonce,sealed.ciphertext,account.id,now,now,...persisted),
      ]);
      if((results[0]?.results.length??0)!==1)return {status:"discarded"};
    } catch(error) {
      if(await this.wasMailRequestPrepared(intent.requestId))return {status:"already_processed"};
      throw error;
    }
    return {status:"prepared"};
  }

  /**
   * Sets the generic account-email fact only. work_email_verified_at is
   * untouched: that one means the mailbox was proven to belong to the company
   * domain and gates Business authorization, and confirming a personal address
   * must never confer it.
   *
   * COALESCE keeps the first verification timestamp, so a repeat is harmless
   * rather than a rewrite - though the token itself is still single-use.
   */
  async verifyEmail(token:unknown,now:number):Promise<{status:"verified"}|{status:"rejected"}> {
    const inspected=await this.tokens.inspect(token,"email_verification",now);
    if(!inspected)return {status:"rejected"};
    const {tokenId,accountId}=inspected;
    // Account-enabled state is inside the consumption permit, evaluated within the
    // transaction, rather than read beforehand. A pre-check would leave a window
    // in which the account is disabled after the check and the verification
    // still commits.
    const applied=await this.tokens.consumeWith(tokenId,accountId,"email_verification",now,({clause:consumable,bindings:guard})=>[
      this.db.prepare(`UPDATE accounts SET email_verified_at=COALESCE(email_verified_at,?)
        WHERE id=? AND ${consumable}`).bind(now,accountId,...guard),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.email_verified',?,?,? WHERE ${consumable}`)
        .bind(`email-verified:${tokenId}`,accountId,accountId,JSON.stringify({tokenId}),now,...guard),
    ]);
    return applied?{status:"verified"}:{status:"rejected"};
  }

  /**
   * Always neutral. A token is issued only for an enabled account that actually
   * has a password credential, but the response cannot distinguish that from an
   * unknown address, a disabled account, a different provider or any
   * verification state.
   */
  /**
   * Does not resolve whether the address belongs to an account. It normalises,
   * schedules one generic intent, and returns. No lookup, no token, no audit,
   * no account-dependent work of any kind happens on the request path, so there
   * is nothing left whose cost could differ between a known and an unknown
   * address on D1 or any other edge store.
   *
   * A scheduler failure is swallowed rather than surfaced. The call is identical
   * for every valid address, so a failure is account-independent and cannot be
   * an oracle; awaiting it means it can never surface as an unhandled rejection
   * either. Durability, retry and alerting belong to the scheduler.
   */
  async requestPasswordReset(email:string,now:number,scheduler?:ResetRequestScheduler):
    Promise<{status:"reset_requested"}|{status:"delivery_unavailable"}> {
    const parsed=emailSchema.safeParse(email);
    // A malformed address is a neutral no-op: there is nothing to deliver and
    // the shape of the address is not account information.
    if(!parsed.success)return {status:"reset_requested"};
    // A missing scheduler is not. Same contract as verification: the service
    // must not report a request as accepted when it had nowhere to accept it.
    if(!scheduler)return {status:"delivery_unavailable"};
    const requestId=this.tokens.newRequestId();
    try {
      await scheduler.schedule({kind:"password_reset_request",requestId,email:parsed.data,requestedAt:now});
    } catch {
      // A scheduling failure is reported, not swallowed. Suppressing it kept the
      // response account-independent, which is necessary but not sufficient: a
      // neutral 202 for a request that was never queued still tells someone
      // their reset is on the way when nothing will ever arrive.
      //
      // The outcome is a status rather than a rethrown error so the caller never
      // has to inspect an exception to decide what happened, and the failure is
      // as account-independent as the success: both are decided before any
      // lookup, token, audit row or outbox row exists.
      return {status:"delivery_unavailable"};
    }
    return {status:"reset_requested"};
  }

  /**
   * Worker side of the same flow, never reachable by the requester, so it may
   * resolve the account and report a specific outcome.
   *
   * An address with no account, a disabled account or an account without a
   * password credential is discarded silently: no account is created, no token
   * is written, no account-specific audit event is recorded, and nothing about
   * the outcome travels back to whoever made the request.
   */
  async preparePasswordResetFulfilment(intent:PasswordResetRequestIntent,now:number,protector:SecretProtector):
    Promise<{status:"prepared"}|{status:"discarded"}|{status:"already_processed"}> {
    const parsed=emailSchema.safeParse(intent.email);
    // A corrupt or hostile queue message is discarded rather than thrown on,
    // otherwise one malformed entry would crash the worker and be retried
    // forever by the queue's own redelivery.
    if(!parsed.success||typeof intent.requestId!=="string"||!/^[A-Za-z0-9_-]{16,128}$/.test(intent.requestId))
      return {status:"discarded"};
    // A queue that held or retried this message for too long must not mint a
    // fresh credential-recovery secret nobody is waiting for. A requestedAt in
    // the future is equally untrustworthy and is treated the same way.
    const age=now-intent.requestedAt;
    if(!Number.isSafeInteger(age)||age<0||age>MAX_RESET_REQUEST_AGE_MS)return {status:"discarded"};
    // At-least-once delivery: the outbox row carries the request id under a
    // unique index and commits with the token, so a replay finds the first
    // fulfilment and stops before a second token, audit event or mail exists.
    if(await this.wasMailRequestPrepared(intent.requestId))return {status:"already_processed"};
    // An account opened with Google or Apple has no password yet; a reset is
    // how it gets one (and with it deactivation and deletion), but only once the
    // address itself is verified - the provider verified it at sign-in.
    const account=await this.db.prepare(`SELECT a.id,a.email FROM accounts a
      LEFT JOIN account_credentials c ON c.account_id=a.id WHERE a.email=? AND a.disabled_at IS NULL
        AND (c.account_id IS NOT NULL OR a.email_verified_at IS NOT NULL)`)
      .bind(parsed.data).first<{id:string;email:string}>();
    if(!account)return {status:"discarded"};

    const prepared=await this.tokens.prepare(account.id,"password_reset",now,PASSWORD_RESET_LIFETIME_MS,intent.requestId);
    // The raw link is sealed before it touches the database, bound to this
    // request id so an envelope cannot be replayed under a different one.
    const payload:SealedResetPayload={token:prepared.token,email:account.email,expiresAt:prepared.expiresAt};
    const sealed=await protector.seal(JSON.stringify(payload),intent.requestId);
    const deliveryKey=`password_reset:${intent.requestId}`;

    // Bindings for the "the guarded token actually landed" condition that every
    // dependent write in the batch carries.
    const persisted=[prepared.tokenId,intent.requestId];
    try {
      // The transaction boundary. The token insert is itself conditional on the
      // account still being enabled, and the audit and outbox inserts are
      // conditional on that token having landed. So all three appear together,
      // or - if the account was disabled after the lookup and before the batch -
      // none of them do.
      const results=await this.db.batch<{id:string}>([
        this.tokens.insertStatement(prepared),
        this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
          SELECT ?,?,'account.password_reset_requested',?,?,? WHERE ${AuthTokenService.TOKEN_PERSISTED_GUARD}`)
          .bind(`reset-request:${intent.requestId}`,account.id,account.id,
            JSON.stringify({tokenId:prepared.tokenId,expiresAt:prepared.expiresAt,requestId:intent.requestId}),now,
            ...persisted),
        this.db.prepare(`INSERT INTO auth_mail_outbox(id,request_id,purpose,account_id,token_id,recipient_email,
          delivery_key,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,locale,state,attempts,created_at,updated_at)
          SELECT ?,?,'password_reset',?,?,?,?,?,?,?,?,(SELECT preferred_locale FROM accounts WHERE id=?),'pending',0,?,? WHERE ${AuthTokenService.TOKEN_PERSISTED_GUARD}`)
          .bind(`outbox:${intent.requestId}`,intent.requestId,account.id,prepared.tokenId,account.email,
            deliveryKey,sealed.version,sealed.keyId,sealed.nonce,sealed.ciphertext,account.id,now,now,...persisted),
      ]);
      // The token insert reports whether the account was still enabled. Nothing
      // else was written if it was not.
      if((results[0]?.results.length??0)!==1)return {status:"discarded"};
    } catch(error) {
      // Two concurrent deliveries of the same message: the unique indexes are
      // the arbiter. Decided by re-reading rather than by matching a driver
      // error string, which differs between node:sqlite and D1. Anything else
      // is a real failure and is rethrown, with the whole batch rolled back.
      if(await this.wasMailRequestPrepared(intent.requestId))return {status:"already_processed"};
      throw error;
    }
    return {status:"prepared"};
  }

  private async wasMailRequestPrepared(requestId:string):Promise<boolean> {
    return Boolean(await this.db.prepare("SELECT 1 AS found FROM auth_mail_outbox WHERE request_id=?")
      .bind(requestId).first());
  }

  /**
   * Suppression for delivery (P0.4). A pending row whose recipient the provider
   * reported as a hard bounce or suppressed (`mail_suppressions`) is cancelled,
   * with `delivery_status` 'suppressed', instead of being sent: that address
   * cannot receive it, and every attempt harms the sending domain. A complaint
   * alone does not stop account or security mail. Nothing is minted or revoked.
   * Run before each drain. Returns how many rows were cancelled.
   */
  async cancelSuppressedAuthMail(now:number):Promise<number> {
    const cancelled=await this.db.prepare(`UPDATE auth_mail_outbox SET state='cancelled',
      delivery_status='suppressed',delivery_status_at=?,updated_at=?
      WHERE state='pending' AND lower(recipient_email) IN
        (SELECT email FROM mail_suppressions WHERE reason IN ('bounced','suppressed'))
      RETURNING id`).bind(now,now).all<{id:string}>();
    return cancelled.results.length;
  }

  /**
   * Drains pending reset mail. Runs after the transaction committed, so every
   * row here is a reset somebody is genuinely waiting for.
   *
   * A send failure leaves the row pending and retryable with its attempt count
   * raised; it never mints a second token, because the token already exists and
   * the same sealed link is resent. The delivery key is stable across retries,
   * so a provider that accepted just before a crash can deduplicate the resend.
   *
   * `retryDelaysMs` spaces those retries: a row that has failed n times waits
   * `retryDelaysMs[n-1]` (the last entry for every later attempt) after its last
   * failure before it is offered to the provider again. Without it, every drain
   * retries at once, and a burst of throttled sends would use up the attempts
   * within seconds.
   */
  async deliverPendingAuthMail(now:number,protector:SecretProtector,sender:AuthMailSender,limit=25,
    options:{retryDelaysMs?:readonly number[]}={}):
    Promise<{delivered:number;failed:number;expired:number;cancelled:number}> {
    const delays=options.retryDelaysMs??[];
    if(delays.some(delay=>!Number.isSafeInteger(delay)||delay<0))
      throw new Error("retryDelaysMs must hold non-negative whole milliseconds");
    // The delay for a row's attempt count, as SQL: 1 attempt -> the first entry,
    // 2 -> the second, ..., and the last entry from then on.
    const delay=delays.length===1?"?":
      `CASE ${delays.slice(0,-1).map((_,i)=>`WHEN o.attempts<=${i+1} THEN ?`).join(" ")} ELSE ? END`;
    const backoff=delays.length===0?"":` AND (o.last_error_at IS NULL OR o.last_error_at<=?-(${delay}))`;
    // Select immutable envelopes first. Decryption is asynchronous; lifecycle
    // and token facts are revalidated after it completes.
    const rows=await this.db.prepare(`SELECT o.id,o.request_id AS requestId,o.delivery_key AS deliveryKey,
      o.envelope_version AS version,o.envelope_key_id AS keyId,o.envelope_nonce AS nonce,
      o.envelope_ciphertext AS ciphertext,o.purpose AS outboxPurpose,o.locale
      FROM auth_mail_outbox o
      WHERE o.state='pending'${backoff} ORDER BY o.created_at LIMIT ?`)
      .bind(...(delays.length===0?[]:[now,...delays]),limit)
      .all<{id:string;requestId:string;deliveryKey:string;version:string;keyId:string;nonce:string;ciphertext:string;
        outboxPurpose:string;locale:string}>();
    let delivered=0,failed=0,expired=0,cancelled=0;
    for(const row of rows.results) {
      const opened=await protector.open(
        {version:row.version,keyId:row.keyId,nonce:row.nonce,ciphertext:row.ciphertext},row.requestId);
      // Last local checkpoint before external handoff. Network work already
      // started cannot be atomically recalled.
      const current=await this.db.prepare(`SELECT o.purpose AS outboxPurpose,o.recipient_email AS recipientEmail,
        t.id AS tokenPresent,t.purpose,t.consumed_at AS consumedAt,t.expires_at AS tokenExpiresAt,
        a.id AS accountPresent,a.disabled_at AS disabledAt,a.lifecycle_state AS lifecycle,
        a.email_verified_at AS emailVerifiedAt,
        (CAST(strftime('%s','now') AS INTEGER)*1000
          + CAST(substr(strftime('%f','now'),4,3) AS INTEGER)) AS executionTime
        FROM auth_mail_outbox o
        LEFT JOIN auth_tokens t ON t.id=o.token_id AND t.account_id=o.account_id AND t.request_id=o.request_id
        LEFT JOIN accounts a ON a.id=o.account_id
        WHERE o.id=? AND o.request_id=? AND o.state='pending' AND o.envelope_ciphertext=?`)
        .bind(row.id,row.requestId,row.ciphertext)
        .first<{outboxPurpose:string;recipientEmail:string;tokenPresent:string|null;purpose:string|null;
          consumedAt:number|null;tokenExpiresAt:number|null;accountPresent:string|null;disabledAt:number|null;
          lifecycle:string|null;emailVerifiedAt:number|null;executionTime:number}>();
      if(!current)continue;
      const handoffNow=Math.max(now,current.executionTime);
      const payload=opened===null?null:readSealedPayload(opened);
      if(!payload) {
        // Unreadable or structurally invalid envelope: a wrong or rotated key, a
        // tampered row, or a payload this build cannot parse. Park it in a
        // terminal state rather than retrying forever, never call the provider,
        // and never fall back to minting a replacement token. Parsing is guarded
        // because a single malformed row must not crash the whole drain.
        failed++;
        await this.db.prepare("UPDATE auth_mail_outbox SET state='failed',last_error_at=?,updated_at=? WHERE id=? AND state='pending'")
          .bind(handoffNow,handoffNow,row.id).all();
        continue;
      }
      // Superseded or revoked, rather than merely old: the credential this row
      // would deliver is already dead for a lifecycle reason, so it is cancelled
      // and kept distinct from a simple expiry.
      // Verification adds one condition the reset stream does not have: an
      // account verified by some other route in the meantime no longer needs
      // this mail, so the row is superseded rather than sent.
      const alreadyVerified=row.outboxPurpose==="email_verification"&&current.emailVerifiedAt!==null;
      // Work-email claim mail needs no third supersede condition of its own. Its
      // draft owns the claim, and every way that claim can become stale - the
      // work address being changed, the claim being verified by another token,
      // the person falling back to manual review - closes the outstanding token
      // in the same transaction. A closed token is already cancelled two lines
      // down, so the rule stays where the authority is rather than teaching the
      // auth drain to read a Business table.
      const known=row.outboxPurpose==="password_reset"||row.outboxPurpose==="email_verification"
        ||row.outboxPurpose==="work_email_verification";
      if(!known||!current.tokenPresent||current.purpose!==row.outboxPurpose||current.consumedAt!==null
        ||!current.accountPresent||current.disabledAt!==null||current.lifecycle!=="active"||alreadyVerified
        ||current.outboxPurpose!==row.outboxPurpose||payload.email!==current.recipientEmail) {
        cancelled++;
        await this.db.prepare("UPDATE auth_mail_outbox SET state='cancelled',updated_at=? WHERE id=? AND state='pending'")
          .bind(handoffNow,row.id).all();
        continue;
      }
      // The stored token is authoritative for expiry; the sealed copy is only
      // what the envelope claimed when it was written.
      if(current.tokenExpiresAt===null||current.tokenExpiresAt<=handoffNow||payload.expiresAt<=handoffNow) {
        // The credential in this envelope is already dead. Sending it would mail
        // a link that cannot work, so the row goes terminal as 'expired' rather
        // than looking like a provider failure that deserves another attempt.
        expired++;
        await this.db.prepare("UPDATE auth_mail_outbox SET state='expired',updated_at=? WHERE id=? AND state='pending'")
          .bind(handoffNow,row.id).all();
        continue;
      }
      try {
        const accepted=await sender.send({purpose:row.outboxPurpose as AuthMailPurpose,
          deliveryKey:row.deliveryKey,email:payload.email,
          token:payload.token,expiresAt:payload.expiresAt,locale:row.locale});
        await this.db.prepare(`UPDATE auth_mail_outbox SET state='delivered',delivered_at=?,
          provider_message_id=?,template_version=?,updated_at=? WHERE id=? AND state='pending'`)
          .bind(handoffNow,accepted.providerMessageId,accepted.templateVersion??null,handoffNow,row.id).all();
        delivered++;
      } catch(error) {
        failed++;
        // A permanent refusal is terminal at once: the same message would only
        // be refused again. Anything else is transient and stays pending, to be
        // retried under the same delivery key.
        const terminal=error instanceof PermanentMailRejection;
        await this.db.prepare(`UPDATE auth_mail_outbox SET attempts=attempts+1,last_error_at=?,updated_at=?${
          terminal?",state='failed'":""} WHERE id=? AND state='pending'`).bind(handoffNow,handoffNow,row.id).all();
      }
    }
    return {delivered,failed,expired,cancelled};
  }

  /**
   * The attempt cap for delivery (P0.4). A pending row that has already failed
   * `maxAttempts` times is parked as terminal 'failed' instead of being retried
   * for ever. Nothing is resent and no token is minted or revoked: the token
   * behind the row simply expires, and the person can ask again. `last_error_at`
   * keeps the time of the last real failure. Returns how many rows were parked,
   * for the worker's log.
   */
  async failExhaustedAuthMail(now:number,maxAttempts:number):Promise<number> {
    if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1)throw new Error("maxAttempts must be a positive integer");
    const parked=await this.db.prepare(`UPDATE auth_mail_outbox SET state='failed',updated_at=?
      WHERE state='pending' AND attempts>=? RETURNING id`).bind(now,maxAttempts).all<{id:string}>();
    return parked.results.length;
  }

  /**
   * Credential update, session revocation, audit and token consumption all ride
   * one transaction under the same single-use guard, so the outcome is either a
   * complete reset or nothing at all. There is no ordering in which a credential
   * changes while its token stays open, or a token burns while the password
   * stays put.
   */
  async completePasswordReset(token:unknown,newPassword:string,now:number):Promise<{status:"reset"}|{status:"rejected"}> {
    const inspected=await this.tokens.inspect(token,"password_reset",now);
    if(!inspected)return {status:"rejected"};
    if(!passwordSchema.safeParse(newPassword).success)return {status:"rejected"};
    // Account-enabled state lives in the consumption permit and in the consumption
    // itself, so an account disabled between inspection and the transaction
    // fails the whole batch rather than resetting a disabled account's password.
    const {tokenId,accountId}=inspected;
    const credential=await hashPassword(newPassword,this.iterations);
    const applied=await this.tokens.consumeWith(tokenId,accountId,"password_reset",now,({clause:consumable,bindings:guard})=>[
      // An upsert, because an account opened with Google or Apple has no
      // password yet (lib/auth/federated.ts): a reset is how it gets one.
      this.db.prepare(`INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at)
        SELECT ?,?,?,?,?,? WHERE ${consumable}
        ON CONFLICT(account_id) DO UPDATE SET algorithm=excluded.algorithm,iterations=excluded.iterations,
          salt=excluded.salt,hash=excluded.hash,updated_at=excluded.updated_at`)
        .bind(accountId,credential.algorithm,credential.iterations,credential.salt,credential.hash,now,...guard),
      this.db.prepare(`UPDATE auth_sessions SET revoked_at=?,revoked_reason='password_changed'
        WHERE account_id=? AND revoked_at IS NULL AND ${consumable}`).bind(now,accountId,...guard),
      // Completing a reset proves the mailbox, so an address never verified is
      // verified now - in the same token-guarded transaction that replaced the
      // password and ended every session (whoever set the old one).
      this.db.prepare(`UPDATE accounts SET email_verified_at=? WHERE id=? AND email_verified_at IS NULL AND ${consumable}`)
        .bind(now,accountId,...guard),
      this.db.prepare(`UPDATE auth_tokens SET consumed_at=? WHERE account_id=? AND purpose='password_reset'
        AND id<>? AND consumed_at IS NULL AND ${consumable}`).bind(now,accountId,tokenId,...guard),
      // Those superseded tokens may still have pending mail queued. Cancelling
      // their outbox rows in this same transaction keeps the two in step, so a
      // dead message never survives as pending waiting for the worker to notice.
      this.db.prepare(`UPDATE auth_mail_outbox SET state='cancelled',updated_at=?
        WHERE account_id=? AND purpose='password_reset' AND state='pending' AND token_id<>? AND ${consumable}`)
        .bind(now,accountId,tokenId,...guard),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.password_reset_completed',?,?,? WHERE ${consumable}`)
        .bind(`reset-completed:${tokenId}`,accountId,accountId,JSON.stringify({tokenId}),now,...guard),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.sessions_revoked',?,?,? WHERE ${consumable}`)
        .bind(`reset-sessions:${tokenId}`,accountId,accountId,JSON.stringify({reason:"password_changed"}),now,...guard),
    ]);
    return applied?{status:"reset"}:{status:"rejected"};
  }

  /** Authenticated change: proves the current password, then revokes everything. */
  async changePassword(identity:SessionIdentity,currentPassword:string,newPassword:string,now:number):Promise<{status:"changed"}|{status:"rejected"}> {
    const row=await this.db.prepare(`SELECT c.algorithm,c.iterations,c.salt,c.hash,a.disabled_at AS disabledAt
      FROM accounts a JOIN account_credentials c ON c.account_id=a.id WHERE a.id=?`)
      .bind(identity.accountId).first<StoredCredential&{disabledAt:number|null}>();
    if(!row) { await equalizeVerificationCost(this.iterations); return {status:"rejected"}; }
    const valid=await verifyPassword(currentPassword,row);
    if(!valid||row.disabledAt!==null||!passwordSchema.safeParse(newPassword).success)return {status:"rejected"};
    const credential=await hashPassword(newPassword,this.iterations);
    // The credential UPDATE is the gate for the whole operation. It requires the
    // account to still be enabled AND the stored credential to still be byte-for
    // -byte the one that was just verified, so neither a concurrent disable nor
    // a concurrent password change can slip between the read and the write.
    //
    // Every dependent write keys off the new hash landing. A fresh random salt
    // makes that hash unique to this attempt, so it means precisely "this
    // operation won", not merely "some password change happened": two racing
    // callers compute different hashes and only the winner's dependents apply.
    const won=`EXISTS (SELECT 1 FROM account_credentials WHERE account_id=? AND hash=?)`;
    const wonBindings=[identity.accountId,credential.hash];
    const results=await this.db.batch<{accountId:string}>([
      this.db.prepare(`UPDATE account_credentials SET algorithm=?,iterations=?,salt=?,hash=?,updated_at=?
        WHERE account_id=? AND algorithm=? AND iterations=? AND salt=? AND hash=?
          AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL)
        RETURNING account_id AS accountId`)
        .bind(credential.algorithm,credential.iterations,credential.salt,credential.hash,now,
          identity.accountId,row.algorithm,row.iterations,row.salt,row.hash,identity.accountId),
      this.db.prepare(`UPDATE auth_sessions SET revoked_at=?,revoked_reason='password_changed'
        WHERE account_id=? AND revoked_at IS NULL AND ${won}`).bind(now,identity.accountId,...wonBindings),
      this.db.prepare(`UPDATE auth_tokens SET consumed_at=? WHERE account_id=? AND purpose='password_reset'
        AND consumed_at IS NULL AND ${won}`).bind(now,identity.accountId,...wonBindings),
      // Same transaction as the revocation above, so no reset mail stays queued
      // for a token this password change has just invalidated.
      //
      // Scoped to the reset stream deliberately. Both streams now share one
      // table, so an unscoped cancel would also kill a pending
      // email-verification message whose token this change does not touch and
      // which is still perfectly valid: the person would simply never receive
      // the mail they asked for, for no reason connected to their password.
      this.db.prepare(`UPDATE auth_mail_outbox SET state='cancelled',updated_at=?
        WHERE account_id=? AND purpose='password_reset' AND state='pending' AND ${won}`)
        .bind(now,identity.accountId,...wonBindings),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.password_changed',?,?,? WHERE ${won}`)
        .bind(`password-changed:${identity.accountId}:${now}`,identity.accountId,identity.accountId,
          JSON.stringify({sessionId:identity.sessionId}),now,...wonBindings),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.sessions_revoked',?,?,? WHERE ${won}`)
        .bind(`password-changed-sessions:${identity.accountId}:${now}`,identity.accountId,identity.accountId,
          JSON.stringify({reason:"password_changed"}),now,...wonBindings),
    ]);
    // An empty RETURNING means the account was disabled or the credential moved
    // under us; nothing else in the batch applied either.
    if((results[0]?.results.length??0)!==1)return {status:"rejected"};
    return {status:"changed"};
  }

  private async audit(id:string,actorId:string,action:string,details:Record<string,unknown>,now:number):Promise<void> {
    await this.db.prepare("INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,?,?,?,?)")
      .bind(id,actorId,action,actorId,JSON.stringify(details),now).all();
  }

  /**
   * One rejected sign-in, recorded the same way whether or not the identifier
   * named an account - which is the point: this is the statement that used to
   * run on one path and not the other.
   *
   * `actorId` is null when there is nobody to name, and the subject is then the
   * shared `unknown-identifier`. The attempted address is never stored. An
   * audit log of addresses people typed at a login form would be a privacy leak
   * and an oracle of its own, readable by anyone who can read the log.
   *
   * Bucketed rather than one row per attempt, for two reasons. It keeps the two
   * paths identical: an unknown identifier has no per-attempt subject to write,
   * so a per-attempt row was only ever possible for an account that exists.
   * And per attempt, an unauthenticated caller could grow this table without
   * limit just by guessing at an address they knew existed. Counting attempts
   * is the rate limiter's job; this table records that rejections happened, to
   * whom, and why.
   *
   * The reason is part of the key, not only the payload, so one kind of
   * rejection cannot hide another inside the same hour - a disabled account
   * masking a wrong password, or a malformed request masking real guessing at
   * an address that does not exist. Each (subject, reason, hour) is one row,
   * which is still a fixed small number per hour.
   */
  private async auditRejectedSignIn(accountId:string|null,reason:string,now:number):Promise<void> {
    const subject=accountId??UNKNOWN_SIGNIN_SUBJECT;
    const bucket=Math.floor(now/REJECTION_AUDIT_BUCKET_MS);
    await this.db.prepare("INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,?,?,?,?)")
      .bind(`signin-rejected:${subject}:${reason}:${bucket}`,accountId,"account.signin_rejected",
        subject,JSON.stringify({reason}),now).all();
  }
}

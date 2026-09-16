import type { Database } from "../preseason/repository.ts";
import { SessionService, type SessionIdentity } from "./session.ts";
import {
  DEFAULT_ITERATIONS, emailSchema, equalizeVerificationCost, hashPassword, passwordSchema,
  verifyPassword, type StoredCredential,
} from "./password.ts";
import {
  AuthTokenService, CONSUMABLE_GUARD, EMAIL_VERIFICATION_LIFETIME_MS, PASSWORD_RESET_LIFETIME_MS,
  type TokenPurpose,
} from "./tokens.ts";

export const PASSWORD_PROVIDER="password";

export type DeliveryIntent={accountId:string;email:string;token:string;expiresAt:number;purpose:TokenPurpose};

/**
 * Hand-off point for a freshly minted secret. P0.4 owns the production mail
 * provider; this slice only produces the intent and never sends anything.
 *
 * `enqueue` returns void on purpose. The request path must not await delivery:
 * if a known address synchronously performed network I/O and an unknown one
 * returned after a single lookup, the neutral response would be undone by how
 * long it took. Handing over is therefore a bounded, non-blocking append, and
 * the service never awaits it, so no HTTP caller has to remember a special case
 * to stay non-enumerable. A queue that blocks or throws cannot change the
 * response either — see requestPasswordReset.
 */
export type DeliveryQueue={enqueue(intent:DeliveryIntent):void};

/**
 * Sign-up never reports whether the address was already registered. Returning
 * "already registered" here would turn the form into an account-existence
 * oracle, which is the same leak the master plan forbids for password reset;
 * there is no reason to close it in one flow and leave it open in the other.
 * The person who actually controls the mailbox learns which case occurred from
 * the email sent in P0.2B: "confirm your address" or "you already have one".
 */
export type SignUpResult={status:"verification_pending"};
export type SignInResult=
  |{status:"authenticated";token:string;sessionId:string;accountId:string;expiresAt:number}
  |{status:"rejected"};

type CredentialRow=StoredCredential&{accountId:string;disabledAt:number|null};

export class AccountService {
  private readonly db:Database;
  private readonly sessions:SessionService;
  private readonly tokens:AuthTokenService;
  private readonly iterations:number;
  constructor(db:Database,iterations=DEFAULT_ITERATIONS) {
    this.db=db;this.sessions=new SessionService(db);this.tokens=new AuthTokenService(db);this.iterations=iterations;
  }

  async signUp(input:{email:string;password:string},now:number,id=crypto.randomUUID()):Promise<SignUpResult> {
    const email=emailSchema.parse(input.email);
    passwordSchema.parse(input.password);
    const existing=await this.db.prepare("SELECT id FROM accounts WHERE email=?").bind(email).first<{id:string}>();
    if(existing) {
      // Spend the same work as a real registration so the neutral response is
      // not undermined by an obviously faster one.
      await equalizeVerificationCost(this.iterations);
      return {status:"verification_pending"};
    }
    const credential=await hashPassword(input.password,this.iterations);
    try {
      await this.db.batch([
        this.db.prepare("INSERT INTO accounts(id,provider,subject,email,created_at) VALUES (?,?,?,?,?)")
          .bind(id,PASSWORD_PROVIDER,email,email,now),
        this.db.prepare("INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at) VALUES (?,?,?,?,?,?)")
          .bind(id,credential.algorithm,credential.iterations,credential.salt,credential.hash,now),
        this.db.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,'account.created',?,?,?)")
          .bind(`account-created:${id}`,id,id,JSON.stringify({provider:PASSWORD_PROVIDER}),now),
      ]);
    } catch(error) {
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
    return {status:"verification_pending"};
  }

  /**
   * One rejection shape for every failure - unknown address, wrong password,
   * disabled account, credential-less account - and comparable work in each
   * case, so neither the response nor its timing distinguishes them.
   */
  async signIn(input:{email:string;password:string},now:number):Promise<SignInResult> {
    const parsedEmail=emailSchema.safeParse(input.email);
    if(!parsedEmail.success||typeof input.password!=="string") {
      await equalizeVerificationCost(this.iterations);
      return {status:"rejected"};
    }
    const row=await this.db.prepare(`SELECT c.account_id AS accountId,c.algorithm,c.iterations,c.salt,c.hash,a.disabled_at AS disabledAt
      FROM accounts a LEFT JOIN account_credentials c ON c.account_id=a.id WHERE a.email=?`)
      .bind(parsedEmail.data).first<CredentialRow|null>();
    if(!row||!row.accountId) {
      await equalizeVerificationCost(this.iterations);
      return {status:"rejected"};
    }
    const valid=await verifyPassword(input.password,row);
    // Check the password even for a disabled account, so that disabling does not
    // become a faster, distinguishable path.
    if(!valid||row.disabledAt!==null) {
      await this.audit(`signin-rejected:${row.accountId}:${now}`,row.accountId,"account.signin_rejected",
        {reason:valid?"disabled":"invalid_credentials"},now);
      return {status:"rejected"};
    }
    const session=await this.sessions.create(row.accountId,now);
    await this.audit(`signin:${session.sessionId}`,row.accountId,"account.signin",{sessionId:session.sessionId},now);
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
  async requestEmailVerification(accountId:string,now:number,queue?:DeliveryQueue):Promise<{status:"verification_sent"}> {
    const account=await this.db.prepare("SELECT id,email,email_verified_at AS emailVerifiedAt,disabled_at AS disabledAt FROM accounts WHERE id=?")
      .bind(accountId).first<{id:string;email:string;emailVerifiedAt:number|null;disabledAt:number|null}>();
    if(account&&account.disabledAt===null&&account.emailVerifiedAt===null) {
      const issued=await this.tokens.issue(account.id,"email_verification",now,EMAIL_VERIFICATION_LIFETIME_MS);
      await this.audit(`email-verify-request:${issued.tokenId}`,account.id,"account.email_verification_requested",
        {tokenId:issued.tokenId,expiresAt:issued.expiresAt},now);
      this.handOff(queue,{accountId:account.id,email:account.email,token:issued.token,
        expiresAt:issued.expiresAt,purpose:"email_verification"});
    }
    return {status:"verification_sent"};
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
    // Account-enabled state is inside CONSUMABLE_GUARD, evaluated within the
    // transaction, rather than read beforehand. A pre-check would leave a window
    // in which the account is disabled after the check and the verification
    // still commits.
    const guard=this.tokens.guardBindings(tokenId,accountId,"email_verification",now);
    const applied=await this.tokens.consumeWith(tokenId,accountId,"email_verification",now,[
      this.db.prepare(`UPDATE accounts SET email_verified_at=COALESCE(email_verified_at,?)
        WHERE id=? AND ${CONSUMABLE_GUARD}`).bind(now,accountId,...guard),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.email_verified',?,?,? WHERE ${CONSUMABLE_GUARD}`)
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
  async requestPasswordReset(email:string,now:number,queue?:DeliveryQueue):Promise<{status:"reset_requested"}> {
    const parsed=emailSchema.safeParse(email);
    // The secret and its digest are generated on every path, including unknown
    // and malformed addresses, so the dominant bounded cost of a request does
    // not depend on whether the account exists. Nothing is persisted for an
    // address that has no account: the prepared secret is simply dropped.
    const prepared=await this.tokens.prepareSecret();
    const account=parsed.success?await this.db.prepare(`SELECT a.id,a.email FROM accounts a
      JOIN account_credentials c ON c.account_id=a.id WHERE a.email=? AND a.disabled_at IS NULL`)
      .bind(parsed.data).first<{id:string;email:string}>():null;
    if(account) {
      const issued=await this.tokens.persistPrepared(prepared,account.id,"password_reset",now,PASSWORD_RESET_LIFETIME_MS);
      await this.audit(`reset-request:${issued.tokenId}`,account.id,"account.password_reset_requested",
        {tokenId:issued.tokenId,expiresAt:issued.expiresAt},now);
      this.handOff(queue,{accountId:account.id,email:account.email,token:issued.token,
        expiresAt:issued.expiresAt,purpose:"password_reset"});
    }
    return {status:"reset_requested"};
  }

  /**
   * Never awaited and never allowed to fail the request. If handing over threw
   * only for real accounts, the exception itself would become the oracle the
   * neutral response exists to prevent.
   */
  private handOff(queue:DeliveryQueue|undefined,intent:DeliveryIntent):void {
    if(!queue)return;
    try { queue.enqueue(intent); } catch { /* delivery is best-effort and must not shape the response */ }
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
    // Account-enabled state lives in CONSUMABLE_GUARD and in the consumption
    // itself, so an account disabled between inspection and the transaction
    // fails the whole batch rather than resetting a disabled account's password.
    const {tokenId,accountId}=inspected;
    const credential=await hashPassword(newPassword,this.iterations);
    const guard=this.tokens.guardBindings(tokenId,accountId,"password_reset",now);
    const applied=await this.tokens.consumeWith(tokenId,accountId,"password_reset",now,[
      this.db.prepare(`UPDATE account_credentials SET algorithm=?,iterations=?,salt=?,hash=?,updated_at=?
        WHERE account_id=? AND ${CONSUMABLE_GUARD}`)
        .bind(credential.algorithm,credential.iterations,credential.salt,credential.hash,now,accountId,...guard),
      this.db.prepare(`UPDATE auth_sessions SET revoked_at=?,revoked_reason='password_changed'
        WHERE account_id=? AND revoked_at IS NULL AND ${CONSUMABLE_GUARD}`).bind(now,accountId,...guard),
      this.db.prepare(`UPDATE auth_tokens SET consumed_at=? WHERE account_id=? AND purpose='password_reset'
        AND id<>? AND consumed_at IS NULL AND ${CONSUMABLE_GUARD}`).bind(now,accountId,tokenId,...guard),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.password_reset_completed',?,?,? WHERE ${CONSUMABLE_GUARD}`)
        .bind(`reset-completed:${tokenId}`,accountId,accountId,JSON.stringify({tokenId}),now,...guard),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.sessions_revoked',?,?,? WHERE ${CONSUMABLE_GUARD}`)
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
    await this.db.batch([
      this.db.prepare("UPDATE account_credentials SET algorithm=?,iterations=?,salt=?,hash=?,updated_at=? WHERE account_id=?")
        .bind(credential.algorithm,credential.iterations,credential.salt,credential.hash,now,identity.accountId),
      this.db.prepare("UPDATE auth_sessions SET revoked_at=?,revoked_reason='password_changed' WHERE account_id=? AND revoked_at IS NULL")
        .bind(now,identity.accountId),
      this.db.prepare("UPDATE auth_tokens SET consumed_at=? WHERE account_id=? AND purpose='password_reset' AND consumed_at IS NULL")
        .bind(now,identity.accountId),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,'account.password_changed',?,?,?)`)
        .bind(`password-changed:${identity.accountId}:${now}`,identity.accountId,identity.accountId,JSON.stringify({sessionId:identity.sessionId}),now),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,'account.sessions_revoked',?,?,?)`)
        .bind(`password-changed-sessions:${identity.accountId}:${now}`,identity.accountId,identity.accountId,JSON.stringify({reason:"password_changed"}),now),
    ]);
    return {status:"changed"};
  }

  private async audit(id:string,actorId:string,action:string,details:Record<string,unknown>,now:number):Promise<void> {
    await this.db.prepare("INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,?,?,?,?)")
      .bind(id,actorId,action,actorId,JSON.stringify(details),now).all();
  }
}

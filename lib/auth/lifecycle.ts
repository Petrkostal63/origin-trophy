import type { Database, Statement } from "../preseason/repository.ts";
import type { SessionIdentity } from "./session.ts";
import {
  DEFAULT_ITERATIONS, emailSchema, equalizeVerificationCost, verifyPassword, type StoredCredential,
} from "./password.ts";

/**
 * Account lifecycle.
 *
 * `lifecycle_state` records why an account is not usable; `disabled_at` stays
 * the single enforcement flag that session resolution, the token guards, the
 * outbox drain and requireActiveAccount already read. This service always writes
 * the two together in one statement, and a schema CHECK refuses any row where a
 * non-active state is not backed by a disable - so no lifecycle operation can
 * create a path around a guard that was already reviewed.
 *
 * Both user-initiated transitions - self-deactivation and a deletion request -
 * revoke every session and block normal authenticated use immediately. They
 * differ only in what they mean and in what happens next: a self-deactivation
 * waits indefinitely, a deletion request starts a 30-day grace period after
 * which a later retention/erasure job may act.
 *
 * Nothing is erased here. The master plan requires that deletion never erase
 * financial or audit records that law, accounting, fraud prevention or dispute
 * handling requires to be retained, and this codebase holds exactly those
 * references (support_records.supporter_account_id,
 * person_participants.owner_account_id, audit_events.actor_id). A later job may
 * anonymise personal/contact/profile fields once the grace period has passed and
 * any Business ownership transfer is resolved, and move the account to the
 * reserved 'deletion_completed' state; deciding what that job removes and what
 * it keeps is a legal and operations decision, not an implementation one.
 *
 * 'suspended' is operator moderation. It is a DISTINCT state precisely so that
 * password-based reactivation can never lift it, and it has no writer here,
 * because designing a moderation workflow is product work.
 */
export type AccountLifecycleState=
  "active"|"self_deactivated"|"deletion_requested"|"suspended"|"deletion_completed";

/**
 * How long a deletion request can still be withdrawn. It is also the earliest
 * point at which any future erasure job may act, so the two must stay the same
 * number: a job that ran sooner would erase an account the person could still
 * have recovered.
 */
export const DELETION_GRACE_PERIOD_MS=30*24*60*60*1000;

/** The states a person can bring back themselves, with the right password. */
const SELF_REVERSIBLE:ReadonlySet<AccountLifecycleState>=new Set(["self_deactivated","deletion_requested"]);

export type AccountLifecycle={
  lifecycleState:AccountLifecycleState;
  disabledAt:number|null;
  deletionRequestedAt:number|null;
};

export type DeactivateResult={status:"deactivated"}|{status:"rejected"};
export type ReactivateResult={status:"reactivated"}|{status:"rejected"};
export type DeletionRequestResult=
  |{status:"deletion_requested";deletionRequestedAt:number;gracePeriodEndsAt:number}
  |{status:"rejected"};

type LifecycleCredentialRow=StoredCredential&{
  accountId:string;disabledAt:number|null;lifecycleState:string;deletionRequestedAt:number|null};

export class AccountLifecycleService {
  private readonly db:Database;
  private readonly iterations:number;
  constructor(db:Database,iterations=DEFAULT_ITERATIONS) {this.db=db;this.iterations=iterations;}

  async read(accountId:string):Promise<AccountLifecycle|null> {
    const row=await this.db.prepare(`SELECT lifecycle_state AS lifecycleState,disabled_at AS disabledAt,
      deletion_requested_at AS deletionRequestedAt FROM accounts WHERE id=?`)
      .bind(accountId).first<{lifecycleState:string;disabledAt:number|null;deletionRequestedAt:number|null}>();
    if(!row)return null;
    return {lifecycleState:row.lifecycleState as AccountLifecycleState,
      disabledAt:row.disabledAt,deletionRequestedAt:row.deletionRequestedAt};
  }

  /**
   * Self-service deactivation, proven with the current password rather than with
   * the session alone: it revokes every session the person has, so a stolen
   * cookie must not be enough to lock the real owner out of their own account.
   */
  async deactivate(identity:SessionIdentity,currentPassword:string,now:number):Promise<DeactivateResult> {
    const proven=await this.proveCurrentPassword(identity.accountId,currentPassword);
    if(!proven)return {status:"rejected"};
    const applied=await this.disable(identity,"self_deactivated",null,now,"account.deactivated",
      {sessionId:identity.sessionId});
    return applied?{status:"deactivated"}:{status:"rejected"};
  }

  /**
   * Records a deletion request and takes the account out of service at the same
   * time, which is what the reviewer decision requires: sessions are revoked and
   * normal authenticated use is blocked immediately.
   *
   * It erases nothing. `deletion_requested_at` is the request timestamp and the
   * start of the grace period, during which `reactivate` still withdraws it.
   */
  async requestDeletion(identity:SessionIdentity,currentPassword:string,now:number):Promise<DeletionRequestResult> {
    const proven=await this.proveCurrentPassword(identity.accountId,currentPassword);
    if(!proven)return {status:"rejected"};
    const gracePeriodEndsAt=now+DELETION_GRACE_PERIOD_MS;
    const applied=await this.disable(identity,"deletion_requested",now,now,"account.deletion_requested",
      {sessionId:identity.sessionId,gracePeriodEndsAt,erasure:"deferred"});
    return applied?{status:"deletion_requested",deletionRequestedAt:now,gracePeriodEndsAt}:{status:"rejected"};
  }

  /**
   * Reactivation cannot be an authenticated route: both user-initiated states
   * are disabled by construction, which is the whole point of tying them to
   * disabled_at. So it takes the credentials directly, exactly as sign-in does,
   * with the same single rejection shape and the same equalised cost for every
   * failure - unknown address, wrong password, no credential, already active,
   * suspended, or a deletion request whose grace period has run out.
   *
   * It restores a self-deactivation and it withdraws a still-pending deletion
   * request; those are the only two states the reviewer allows a password to
   * reverse. An operator suspension and a completed deletion are both refused.
   *
   * Nothing is signed in here. A successful call restores the account and stops;
   * the person then signs in through the reviewed sign-in path. Any session that
   * somehow survived is revoked in the same transaction, so no pre-existing
   * cookie comes back to life with the account.
   */
  async reactivate(input:{email:string;password:string},now:number):Promise<ReactivateResult> {
    const parsedEmail=emailSchema.safeParse(input.email);
    if(!parsedEmail.success||typeof input.password!=="string") {
      await equalizeVerificationCost(this.iterations);
      return {status:"rejected"};
    }
    const row=await this.db.prepare(`SELECT c.account_id AS accountId,c.algorithm,c.iterations,c.salt,c.hash,
      a.disabled_at AS disabledAt,a.lifecycle_state AS lifecycleState,
      a.deletion_requested_at AS deletionRequestedAt
      FROM accounts a LEFT JOIN account_credentials c ON c.account_id=a.id WHERE a.email=?`)
      .bind(parsedEmail.data).first<LifecycleCredentialRow|null>();
    if(!row||!row.accountId) {
      await equalizeVerificationCost(this.iterations);
      return {status:"rejected"};
    }
    // The password is checked even when the state already rules the request out,
    // so a suspended or active account is not a faster, distinguishable path.
    const valid=await verifyPassword(input.password,row);
    const state=row.lifecycleState as AccountLifecycleState;
    const withinGrace=state!=="deletion_requested"
      ||(row.deletionRequestedAt!==null&&now-row.deletionRequestedAt<DELETION_GRACE_PERIOD_MS);
    if(!valid||!SELF_REVERSIBLE.has(state)||!withinGrace) {
      await this.audit(`account-reactivate-rejected:${row.accountId}:${now}`,row.accountId,
        "account.reactivate_rejected",
        {reason:!valid?"invalid_credentials":withinGrace?state:"deletion_grace_expired"},now);
      return {status:"rejected"};
    }

    // The window is re-evaluated inside the transaction as well, so a request
    // that expires between the read and the write cannot still be withdrawn.
    const graceCutoff=now-DELETION_GRACE_PERIOD_MS;
    const gate=`EXISTS (SELECT 1 FROM accounts
      WHERE id=? AND lifecycle_state='active' AND disabled_at IS NULL AND deletion_requested_at IS NULL)`;
    const results=await this.db.batch<{id:string}>([
      this.db.prepare(`UPDATE accounts SET lifecycle_state='active',disabled_at=NULL,deletion_requested_at=NULL
        WHERE id=? AND (lifecycle_state='self_deactivated'
          OR (lifecycle_state='deletion_requested' AND deletion_requested_at IS NOT NULL
              AND deletion_requested_at > ?))
        RETURNING id`).bind(row.accountId,graceCutoff),
      this.db.prepare(`UPDATE auth_sessions SET revoked_at=?,revoked_reason='rotated'
        WHERE account_id=? AND revoked_at IS NULL AND ${gate}`).bind(now,row.accountId,row.accountId),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.reactivated',?,?,? WHERE ${gate}`)
        .bind(`account-reactivated:${row.accountId}:${now}`,row.accountId,row.accountId,
          JSON.stringify({previousState:state}),now,row.accountId),
    ]);
    if((results[0]?.results.length??0)!==1)return {status:"rejected"};
    return {status:"reactivated"};
  }

  /**
   * Reads the credential beside the account and checks it, spending comparable
   * work when there is nothing to check so an account without a credential is
   * not a faster path. Returns false for a disabled account too: every operation
   * that uses this starts from an active account.
   */
  private async proveCurrentPassword(accountId:string,currentPassword:string):Promise<boolean> {
    const row=await this.db.prepare(`SELECT c.algorithm,c.iterations,c.salt,c.hash,
      a.disabled_at AS disabledAt,a.lifecycle_state AS lifecycleState
      FROM accounts a JOIN account_credentials c ON c.account_id=a.id WHERE a.id=?`)
      .bind(accountId).first<StoredCredential&{disabledAt:number|null;lifecycleState:string}>();
    if(!row) { await equalizeVerificationCost(this.iterations); return false; }
    const valid=await verifyPassword(currentPassword,row);
    return valid&&row.disabledAt===null&&row.lifecycleState==="active";
  }

  /**
   * The one transition that takes an active account out of service, shared by
   * self-deactivation and a deletion request because they must do exactly the
   * same thing to sessions, tokens and queued mail; only the recorded state, the
   * timestamp and the audit action differ.
   *
   * The first UPDATE is the gate. It requires the account to still be active and
   * still enabled, evaluated inside the transaction, and every dependent write
   * keys off that same row having moved, so a concurrent disable cannot slip
   * between the password check and the write.
   *
   * Pending auth mail is cancelled for BOTH purposes here, unlike a password
   * change which only cancels the reset stream. A password change invalidates
   * reset tokens and leaves a perfectly valid verification mail alone; this
   * disables the account, which makes every queued auth mail a link that can no
   * longer work.
   */
  private async disable(identity:SessionIdentity,state:AccountLifecycleState,
    deletionRequestedAt:number|null,now:number,action:string,
    details:Record<string,unknown>):Promise<boolean> {
    // "This account is now in this state, disabled at this instant." Two callers
    // racing with the same clock value would both see it and both do the same
    // idempotent work; only one of them gets the RETURNING row and reports
    // success, and neither can produce a different outcome.
    const gate=`EXISTS (SELECT 1 FROM accounts WHERE id=? AND lifecycle_state=? AND disabled_at=?)`;
    const gateBindings=[identity.accountId,state,now];
    const dependent=(query:string,...values:unknown[]):Statement=>
      this.db.prepare(query).bind(...values,...gateBindings);
    const results=await this.db.batch<{id:string}>([
      this.db.prepare(`UPDATE accounts SET lifecycle_state=?,disabled_at=?,deletion_requested_at=?
        WHERE id=? AND lifecycle_state='active' AND disabled_at IS NULL RETURNING id`)
        .bind(state,now,deletionRequestedAt,identity.accountId),
      dependent(`UPDATE auth_sessions SET revoked_at=?,revoked_reason='account_disabled'
        WHERE account_id=? AND revoked_at IS NULL AND ${gate}`,now,identity.accountId),
      // Outstanding verification and reset tokens are dead the moment the
      // account is disabled - CONSUMABLE_GUARD refuses them - but they would
      // come back to life on reactivation. Closing them now means reactivation
      // cannot resurrect a credential-recovery secret minted before it.
      dependent(`UPDATE auth_tokens SET consumed_at=?
        WHERE account_id=? AND consumed_at IS NULL AND ${gate}`,now,identity.accountId),
      dependent(`UPDATE auth_mail_outbox SET state='cancelled',updated_at=?
        WHERE account_id=? AND state='pending' AND ${gate}`,now,identity.accountId),
      dependent(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,?,?,?,? WHERE ${gate}`,
        `${action}:${identity.accountId}:${now}`,identity.accountId,action,identity.accountId,
        JSON.stringify({...details,lifecycleState:state}),now),
      dependent(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.sessions_revoked',?,?,? WHERE ${gate}`,
        `${action}-sessions:${identity.accountId}:${now}`,identity.accountId,identity.accountId,
        JSON.stringify({reason:"account_disabled"}),now),
    ]);
    return (results[0]?.results.length??0)===1;
  }

  private async audit(id:string,actorId:string,action:string,details:Record<string,unknown>,now:number):Promise<void> {
    await this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      VALUES (?,?,?,?,?,?)`).bind(id,actorId,action,actorId,JSON.stringify(details),now).all();
  }
}

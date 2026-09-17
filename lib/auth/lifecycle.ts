import type { Database } from "../preseason/repository.ts";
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
 * 'suspended' is reserved for operator moderation and has no writer here:
 * inventing a moderation workflow is a product decision, not an implementation
 * one. The behaviour that IS implemented for it is the one that matters for
 * security - a suspended account can never be lifted by self-service
 * reactivation, only 'deactivated' can.
 *
 * What is deliberately NOT implemented is erasure. `deletion_requested_at`
 * records that somebody asked; it deletes nothing and locks nobody out, so the
 * request can still be withdrawn. The master plan requires that deletion never
 * erase financial or audit records that law, accounting, fraud prevention or
 * dispute handling requires to be retained, and this codebase has exactly those
 * references (support_records.supporter_account_id,
 * person_participants.owner_account_id, audit_events.actor_id). Deciding what is
 * erased, what is anonymised and what is retained is a founder/legal decision,
 * so the request is durable and the workflow is left to the slice that has that
 * decision.
 */
export type AccountLifecycleState="active"|"deactivated"|"suspended";

export type AccountLifecycle={
  lifecycleState:AccountLifecycleState;
  disabledAt:number|null;
  deletionRequestedAt:number|null;
};

export type DeactivateResult={status:"deactivated"}|{status:"rejected"};
export type ReactivateResult={status:"reactivated"}|{status:"rejected"};
export type DeletionRequestResult=
  |{status:"deletion_requested";deletionRequestedAt:number}|{status:"rejected"};
export type DeletionCancelResult=
  |{status:"cancelled"}|{status:"not_requested"}|{status:"rejected"};

type LifecycleCredentialRow=StoredCredential&{
  accountId:string;disabledAt:number|null;lifecycleState:string};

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
   *
   * The UPDATE is the gate for the whole operation. It requires the account to
   * still be active and still enabled, evaluated inside the transaction, and
   * every dependent write keys off that same row having moved, so a concurrent
   * disable cannot slip between the password check and the write.
   *
   * Pending auth mail is cancelled for BOTH purposes here, unlike a password
   * change which only cancels the reset stream. A password change invalidates
   * reset tokens and leaves a perfectly valid verification mail alone; a
   * deactivation disables the account, which makes every queued auth mail a link
   * that can no longer work.
   */
  async deactivate(identity:SessionIdentity,currentPassword:string,now:number):Promise<DeactivateResult> {
    const row=await this.db.prepare(`SELECT c.algorithm,c.iterations,c.salt,c.hash,
      a.disabled_at AS disabledAt,a.lifecycle_state AS lifecycleState
      FROM accounts a JOIN account_credentials c ON c.account_id=a.id WHERE a.id=?`)
      .bind(identity.accountId).first<StoredCredential&{disabledAt:number|null;lifecycleState:string}>();
    if(!row) { await equalizeVerificationCost(this.iterations); return {status:"rejected"}; }
    const valid=await verifyPassword(currentPassword,row);
    if(!valid||row.disabledAt!==null||row.lifecycleState!=="active")return {status:"rejected"};

    // "This account is now deactivated, disabled at this instant." Two callers
    // racing with the same clock value would both see it and both do the same
    // idempotent work; only one of them gets the RETURNING row and reports
    // success, and neither can produce a different outcome.
    const gate=`EXISTS (SELECT 1 FROM accounts WHERE id=? AND lifecycle_state='deactivated' AND disabled_at=?)`;
    const gateBindings=[identity.accountId,now];
    const results=await this.db.batch<{id:string}>([
      this.db.prepare(`UPDATE accounts SET lifecycle_state='deactivated',disabled_at=?
        WHERE id=? AND lifecycle_state='active' AND disabled_at IS NULL RETURNING id`)
        .bind(now,identity.accountId),
      this.db.prepare(`UPDATE auth_sessions SET revoked_at=?,revoked_reason='account_disabled'
        WHERE account_id=? AND revoked_at IS NULL AND ${gate}`).bind(now,identity.accountId,...gateBindings),
      // Outstanding verification and reset tokens are dead the moment the
      // account is disabled - CONSUMABLE_GUARD refuses them - but they would
      // come back to life on reactivation. Closing them now means reactivation
      // cannot resurrect a credential-recovery secret minted before it.
      this.db.prepare(`UPDATE auth_tokens SET consumed_at=?
        WHERE account_id=? AND consumed_at IS NULL AND ${gate}`).bind(now,identity.accountId,...gateBindings),
      this.db.prepare(`UPDATE auth_mail_outbox SET state='cancelled',updated_at=?
        WHERE account_id=? AND state='pending' AND ${gate}`).bind(now,identity.accountId,...gateBindings),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.deactivated',?,?,? WHERE ${gate}`)
        .bind(`account-deactivated:${identity.accountId}:${now}`,identity.accountId,identity.accountId,
          JSON.stringify({sessionId:identity.sessionId,lifecycleState:"deactivated"}),now,...gateBindings),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.sessions_revoked',?,?,? WHERE ${gate}`)
        .bind(`account-deactivated-sessions:${identity.accountId}:${now}`,identity.accountId,identity.accountId,
          JSON.stringify({reason:"account_disabled"}),now,...gateBindings),
    ]);
    if((results[0]?.results.length??0)!==1)return {status:"rejected"};
    return {status:"deactivated"};
  }

  /**
   * Reactivation cannot be an authenticated route: a deactivated account has no
   * resolvable session by construction, which is the whole point of tying the
   * state to disabled_at. So it takes the credentials directly, exactly as
   * sign-in does, with the same single rejection shape and the same equalised
   * cost for every failure - unknown address, wrong password, no credential,
   * already active, or suspended.
   *
   * Nothing is signed in here. A successful call restores the account and stops;
   * the person then signs in through the reviewed sign-in path, so this route
   * never mints a session of its own.
   *
   * A suspended account is NOT reactivated. That is the one behaviour attached
   * to the reserved moderation state, and it is the reason the state exists
   * separately from disabled_at: an operator suspension must not be liftable by
   * the person it was applied to.
   */
  async reactivate(input:{email:string;password:string},now:number):Promise<ReactivateResult> {
    const parsedEmail=emailSchema.safeParse(input.email);
    if(!parsedEmail.success||typeof input.password!=="string") {
      await equalizeVerificationCost(this.iterations);
      return {status:"rejected"};
    }
    const row=await this.db.prepare(`SELECT c.account_id AS accountId,c.algorithm,c.iterations,c.salt,c.hash,
      a.disabled_at AS disabledAt,a.lifecycle_state AS lifecycleState
      FROM accounts a LEFT JOIN account_credentials c ON c.account_id=a.id WHERE a.email=?`)
      .bind(parsedEmail.data).first<LifecycleCredentialRow|null>();
    if(!row||!row.accountId) {
      await equalizeVerificationCost(this.iterations);
      return {status:"rejected"};
    }
    // The password is checked even when the state already rules the request out,
    // so a suspended or active account is not a faster, distinguishable path.
    const valid=await verifyPassword(input.password,row);
    if(!valid||row.lifecycleState!=="deactivated") {
      await this.audit(`account-reactivate-rejected:${row.accountId}:${now}`,row.accountId,
        "account.reactivate_rejected",{reason:valid?row.lifecycleState:"invalid_credentials"},now);
      return {status:"rejected"};
    }
    const gate=`EXISTS (SELECT 1 FROM accounts WHERE id=? AND lifecycle_state='active' AND disabled_at IS NULL)`;
    const results=await this.db.batch<{id:string}>([
      this.db.prepare(`UPDATE accounts SET lifecycle_state='active',disabled_at=NULL
        WHERE id=? AND lifecycle_state='deactivated' RETURNING id`).bind(row.accountId),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.reactivated',?,?,? WHERE ${gate}`)
        .bind(`account-reactivated:${row.accountId}:${now}`,row.accountId,row.accountId,
          JSON.stringify({previousState:"deactivated"}),now,row.accountId),
    ]);
    if((results[0]?.results.length??0)!==1)return {status:"rejected"};
    return {status:"reactivated"};
  }

  /**
   * Records a deletion request. It erases nothing, disables nothing and revokes
   * nothing - see the note at the top of this file - so the person keeps a live
   * session and can withdraw it. Proven with the current password because it is
   * the destructive direction.
   *
   * Idempotent through COALESCE: asking twice keeps the first timestamp, which
   * is the one any future retention clock would be measured from, and the audit
   * event is written only for the request that actually created it.
   */
  async requestDeletion(identity:SessionIdentity,currentPassword:string,now:number):Promise<DeletionRequestResult> {
    const row=await this.db.prepare(`SELECT c.algorithm,c.iterations,c.salt,c.hash,a.disabled_at AS disabledAt
      FROM accounts a JOIN account_credentials c ON c.account_id=a.id WHERE a.id=?`)
      .bind(identity.accountId).first<StoredCredential&{disabledAt:number|null}>();
    if(!row) { await equalizeVerificationCost(this.iterations); return {status:"rejected"}; }
    const valid=await verifyPassword(currentPassword,row);
    if(!valid||row.disabledAt!==null)return {status:"rejected"};

    // The audit insert runs BEFORE the update, guarded on there being no request
    // yet, so it sees the pre-change state inside the same transaction. Ordering
    // it after would need a way to tell "this call created the request" from
    // "one already existed", which the post-change row cannot express.
    const results=await this.db.batch<{deletionRequestedAt:number}>([
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.deletion_requested',?,?,?
        WHERE EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL AND deletion_requested_at IS NULL)`)
        .bind(`account-deletion-requested:${identity.accountId}:${now}`,identity.accountId,identity.accountId,
          JSON.stringify({sessionId:identity.sessionId,erasure:"deferred"}),now,identity.accountId),
      this.db.prepare(`UPDATE accounts SET deletion_requested_at=COALESCE(deletion_requested_at,?)
        WHERE id=? AND disabled_at IS NULL RETURNING deletion_requested_at AS deletionRequestedAt`)
        .bind(now,identity.accountId),
    ]);
    const updated=results[1]?.results[0];
    if(!updated)return {status:"rejected"};
    return {status:"deletion_requested",deletionRequestedAt:updated.deletionRequestedAt};
  }

  /**
   * Withdraws the request. No password: this is the de-escalating direction, and
   * the authenticated session is already the proof that matters for it.
   */
  async cancelDeletionRequest(identity:SessionIdentity,now:number):Promise<DeletionCancelResult> {
    const results=await this.db.batch<{id:string}>([
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.deletion_request_cancelled',?,?,?
        WHERE EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL AND deletion_requested_at IS NOT NULL)`)
        .bind(`account-deletion-cancelled:${identity.accountId}:${now}`,identity.accountId,identity.accountId,
          JSON.stringify({sessionId:identity.sessionId}),now,identity.accountId),
      this.db.prepare(`UPDATE accounts SET deletion_requested_at=NULL
        WHERE id=? AND disabled_at IS NULL AND deletion_requested_at IS NOT NULL RETURNING id`)
        .bind(identity.accountId),
    ]);
    if((results[1]?.results.length??0)===1)return {status:"cancelled"};
    // Nothing changed: either there was no request, or the account is no longer
    // usable. Those are different answers and the caller is entitled to both.
    const lifecycle=await this.read(identity.accountId);
    if(!lifecycle||lifecycle.disabledAt!==null)return {status:"rejected"};
    return {status:"not_requested"};
  }

  private async audit(id:string,actorId:string,action:string,details:Record<string,unknown>,now:number):Promise<void> {
    await this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      VALUES (?,?,?,?,?,?)`).bind(id,actorId,action,actorId,JSON.stringify(details),now).all();
  }
}

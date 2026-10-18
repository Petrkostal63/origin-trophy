import type { Database } from "../preseason/repository.ts";
import { SessionService } from "./session.ts";
import { randomToken, sha256, type Provider, type VerifiedIdentity } from "./oidc.ts";

/**
 * Which account a Google or Apple sign-in opens (founder request, 2026-10-18).
 *
 * 1. A provider subject already linked opens its account.
 * 2. Otherwise an account with the same address is linked - the provider has
 *    verified that the person controls the mailbox. If that account had never
 *    verified its address, whoever registered it with a password may not be
 *    the mailbox owner (an account pre-hijack), so its password is removed and
 *    its sessions revoked as the link is made.
 * 3. Otherwise a new account is created with the address already verified.
 *
 * Accounts with a platform role, a reviewer/operator grant or a second factor
 * never sign in this way; they keep their password and code. A disabled or
 * inactive account is refused. Every link and creation is audited.
 */
export const STATE_LIFETIME_MS=10*60*1000;

export type FederatedRefusal="privileged"|"unavailable";
export type FederatedResult={status:"ok";accountId:string}|{status:"refused";reason:FederatedRefusal};

type AccountRow={id:string;emailVerifiedAt:number|null;platformRole:string;totpSecret:string|null;
  disabledAt:number|null;lifecycleState:string;granted:number};

export class FederatedSignInService {
  private readonly db:Database;
  readonly sessions:SessionService;
  constructor(db:Database){this.db=db;this.sessions=new SessionService(db);}

  /** A new single-use state, bound to the browser by the hash of `binding`. */
  async begin(provider:Provider,binding:string,now:number):Promise<{state:string;nonce:string;verifier:string}> {
    const state=randomToken(),nonce=randomToken(),verifier=randomToken(48);
    await this.db.batch([
      this.db.prepare("DELETE FROM oauth_states WHERE expires_at<?").bind(now),
      this.db.prepare(`INSERT INTO oauth_states(state,provider,nonce,verifier,binding_hash,created_at,expires_at)
        VALUES (?,?,?,?,?,?,?)`).bind(state,provider,nonce,verifier,await sha256(binding),now,now+STATE_LIFETIME_MS),
    ]);
    return {state,nonce,verifier};
  }

  /** Consumes a state exactly once: right provider, same browser, not expired. */
  async consume(provider:Provider,state:string,binding:string|null,now:number):Promise<{nonce:string;verifier:string}|null> {
    if(!state||state.length>100||!binding||binding.length>100)return null;
    const row=await this.db.prepare(`DELETE FROM oauth_states WHERE state=? AND provider=? AND binding_hash=? AND expires_at>=?
      RETURNING nonce,verifier`).bind(state,provider,await sha256(binding),now).first<{nonce:string;verifier:string}>();
    return row??null;
  }

  /** A refused federated sign-in, audited like a rejected password sign-in. */
  async refused(provider:Provider,accountId:string|null,reason:string,now:number):Promise<void> {
    try {
      await this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        VALUES (?,?,'account.signin_rejected',?,?,?)`).bind(`signin-rejected:${provider}:${crypto.randomUUID()}`,
        accountId,accountId,JSON.stringify({provider,reason}),now).all();
    } catch { /* the refusal stands whether or not its audit row could be written */ }
  }

  async resolve(identity:VerifiedIdentity,locale:string,now:number,attempt=0):Promise<FederatedResult> {
    const linked=await this.db.prepare("SELECT account_id AS accountId FROM account_identities WHERE provider=? AND subject=?")
      .bind(identity.provider,identity.subject).first<{accountId:string}>();
    if(linked)return {status:"ok",accountId:linked.accountId};
    const account=await this.db.prepare(`SELECT a.id,a.email_verified_at AS emailVerifiedAt,a.platform_role AS platformRole,
      a.totp_secret AS totpSecret,a.disabled_at AS disabledAt,a.lifecycle_state AS lifecycleState,
      (SELECT COUNT(*) FROM platform_roles r WHERE r.account_id=a.id) AS granted
      FROM accounts a WHERE a.email=?`).bind(identity.email).first<AccountRow>();
    try {
      if(account) {
        if(account.platformRole!=="user"||account.totpSecret!==null||Number(account.granted)>0) {
          await this.refused(identity.provider,account.id,"privileged",now);
          return {status:"refused",reason:"privileged"};
        }
        if(account.disabledAt!==null||account.lifecycleState!=="active") {
          await this.refused(identity.provider,account.id,"unavailable",now);
          return {status:"refused",reason:"unavailable"};
        }
        const unverified=account.emailVerifiedAt===null;
        // Every write re-checks in SQL what was read above, so a role grant, a
        // disable or the owner verifying their address in between is honoured
        // (the link is not made, or the password is kept).
        const eligible=`EXISTS (SELECT 1 FROM accounts x WHERE x.id=? AND x.disabled_at IS NULL AND x.lifecycle_state='active'
          AND x.platform_role='user' AND x.totp_secret IS NULL AND x.totp_enrolled_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM platform_roles r WHERE r.account_id=x.id))`;
        const linked=`EXISTS (SELECT 1 FROM account_identities i WHERE i.provider=? AND i.subject=? AND i.account_id=? AND i.created_at=?)`;
        const linkedArgs=[identity.provider,identity.subject,account.id,now];
        const results=await this.db.batch<{accountId:string}>([
          this.db.prepare(`INSERT INTO account_identities(provider,subject,account_id,email,created_at)
            SELECT ?,?,?,?,? WHERE ${eligible} RETURNING account_id AS accountId`)
            .bind(identity.provider,identity.subject,account.id,identity.email,now,account.id),
          ...(unverified?[
            // The pre-hijack neutralisation applies only while the address is
            // still unverified, decided by this very UPDATE.
            this.db.prepare(`UPDATE accounts SET email_verified_at=? WHERE id=? AND email_verified_at IS NULL AND ${linked}`)
              .bind(now,account.id,...linkedArgs),
            this.db.prepare(`DELETE FROM account_credentials WHERE account_id=? AND ${linked}
              AND EXISTS (SELECT 1 FROM accounts y WHERE y.id=? AND y.email_verified_at=?)`).bind(account.id,...linkedArgs,account.id,now),
            this.db.prepare(`UPDATE auth_sessions SET revoked_at=?,revoked_reason='signed_out_all' WHERE account_id=? AND revoked_at IS NULL
              AND ${linked} AND EXISTS (SELECT 1 FROM accounts y WHERE y.id=? AND y.email_verified_at=?)`)
              .bind(now,account.id,...linkedArgs,account.id,now),
          ]:[]),
          this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
            SELECT ?,?,'account.identity_linked',?,?,? WHERE ${linked}`).bind(`identity-linked:${identity.provider}:${identity.subject}`,
            account.id,account.id,JSON.stringify({provider:identity.provider,passwordRemoved:unverified}),now,...linkedArgs),
        ]);
        if(results[0]?.results.length!==1) {
          await this.refused(identity.provider,account.id,"unavailable",now);
          return {status:"refused",reason:"unavailable"};
        }
        return {status:"ok",accountId:account.id};
      }
      const id=crypto.randomUUID();
      await this.db.batch([
        this.db.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at,preferred_locale)
          VALUES (?,?,?,?,?,?,?)`).bind(id,identity.provider,identity.subject,identity.email,now,now,locale),
        this.db.prepare("INSERT INTO account_identities(provider,subject,account_id,email,created_at) VALUES (?,?,?,?,?)")
          .bind(identity.provider,identity.subject,id,identity.email,now),
        this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
          VALUES (?,?,'account.created',?,?,?)`).bind(`account-created:${id}`,id,id,JSON.stringify({provider:identity.provider}),now),
      ]);
      return {status:"ok",accountId:id};
    } catch(error) {
      // Two sign-ins racing for the same subject or address: the loser re-reads
      // once and takes whatever the winner wrote.
      if(attempt===0)return this.resolve(identity,locale,now,1);
      throw error;
    }
  }
}

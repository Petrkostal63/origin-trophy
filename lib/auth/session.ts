import { z } from "zod";
import type { Database } from "../preseason/repository.ts";
import type { StoredCredential } from "./password.ts";
import { timingSafeEqual } from "./password.ts";
import { readPlatformRole, type PlatformRole } from "./roles.ts";

// 30 days is the outer bound; P0.2B adds rotation and idle timeout on top.
export const SESSION_LIFETIME_MS=30*24*60*60*1000;
const SECRET_BYTES=32;
const identifier=z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);

export type SessionIdentity={sessionId:string;accountId:string;email:string;expiresAt:number;
  /** Read here so every guard has it without a second query. */
  platformRole:PlatformRole};
export type RevocationReason="signed_out"|"signed_out_all"|"password_changed"|"account_disabled"|"rotated";

const base64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");

async function sha256(value:string):Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)));
}
const hashToken=async(secret:string)=>base64url(await sha256(secret));

/**
 * Splits "<id>.<secret>" without throwing on anything a browser can send.
 * Returns null rather than a partial result so callers cannot branch on shape.
 */
export function parseSessionCookie(value:string|null|undefined):{id:string;secret:string}|null {
  if(typeof value!=="string")return null;
  const separator=value.indexOf(".");
  if(separator<=0||separator===value.length-1)return null;
  const id=value.slice(0,separator),secret=value.slice(separator+1);
  if(!identifier.safeParse(id).success||!identifier.safeParse(secret).success)return null;
  return {id,secret};
}

/** Exact facts verified by sign-in; never supplied by the browser. */
export type VerifiedSignIn=StoredCredential&{
  platformRole:string;totpSecret:string|null;totpEnrolledAt:number|null;totpStep:number|null;
};

export class SessionService {
  private readonly db:Database;
  constructor(db:Database){this.db=db;}

  /** Returns the cookie value exactly once; only its hash is persisted. */
  async create(accountId:string,now:number,lifetimeMs=SESSION_LIFETIME_MS):Promise<{token:string;sessionId:string;expiresAt:number}> {
    identifier.parse(accountId);
    if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(lifetimeMs)||lifetimeMs<=0)throw new Error("Invalid session window");
    const sessionId=base64url(crypto.getRandomValues(new Uint8Array(16)));
    const secret=base64url(crypto.getRandomValues(new Uint8Array(SECRET_BYTES)));
    const expiresAt=now+lifetimeMs;
    await this.db.prepare(`INSERT INTO auth_sessions(id,token_hash,account_id,created_at,expires_at,last_seen_at)
      VALUES (?,?,?,?,?,?)`).bind(sessionId,await hashToken(secret),accountId,now,expiresAt,now).all();
    return {token:`${sessionId}.${secret}`,sessionId,expiresAt};
  }

  /**
   * Recheck the verified credential, role, enabled state and enrollment in SQL.
   * Session, one-time step and success audit commit or roll back together.
   */
  async createAuthenticated(accountId:string,now:number,proof:VerifiedSignIn):
    Promise<{token:string;sessionId:string;expiresAt:number}|null> {
    identifier.parse(accountId);
    if(!Number.isSafeInteger(now)||now<0)throw new Error("Invalid session window");
    if(proof.totpStep!==null&&(!Number.isSafeInteger(proof.totpStep)||proof.totpStep<0))
      throw new Error("Invalid authentication proof");
    if((proof.platformRole==="admin"&&proof.totpStep===null)
      ||(proof.totpStep===null)!==(proof.totpSecret===null&&proof.totpEnrolledAt===null)
      ||(proof.totpSecret===null)!==(proof.totpEnrolledAt===null))return null;
    const sessionId=base64url(crypto.getRandomValues(new Uint8Array(16)));
    const secret=base64url(crypto.getRandomValues(new Uint8Array(SECRET_BYTES)));
    const expiresAt=now+SESSION_LIFETIME_MS;
    const replayGuard=proof.totpStep===null?"":" AND (a.totp_last_used_step IS NULL OR a.totp_last_used_step < ?)";
    const insert=this.db.prepare(`INSERT INTO auth_sessions(id,token_hash,account_id,created_at,expires_at,last_seen_at)
      SELECT ?,?,a.id,?,?,? FROM accounts a JOIN account_credentials c ON c.account_id=a.id
      WHERE a.id=? AND a.disabled_at IS NULL AND a.platform_role=?
        AND a.totp_secret IS ? AND a.totp_enrolled_at IS ?
        AND c.algorithm=? AND c.iterations=? AND c.salt=? AND c.hash=?${replayGuard}
      RETURNING id`).bind(sessionId,await hashToken(secret),now,expiresAt,now,
        accountId,proof.platformRole,proof.totpSecret,proof.totpEnrolledAt,
        proof.algorithm,proof.iterations,proof.salt,proof.hash,
        ...(proof.totpStep===null?[]:[proof.totpStep]));
    const statements=[insert];
    // This fresh session is the per-attempt winner marker. A losing attempt
    // cannot use another request's account/step to perform dependent writes.
    if(proof.totpStep!==null)statements.push(this.db.prepare(`UPDATE accounts SET totp_last_used_step=?
      WHERE id=? AND EXISTS (SELECT 1 FROM auth_sessions WHERE id=? AND account_id=?)`)
      .bind(proof.totpStep,accountId,sessionId,accountId));
    statements.push(this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      SELECT ?,?,'account.signin',?,?,? WHERE EXISTS
        (SELECT 1 FROM auth_sessions WHERE id=? AND account_id=?)`)
      .bind("signin:"+sessionId,accountId,accountId,JSON.stringify({sessionId}),now,sessionId,accountId));
    const results=await this.db.batch<{id:string}>(statements);
    if(results[0]?.results.length!==1)return null;
    return {token:sessionId+"."+secret,sessionId,expiresAt};
  }

  /** Ends the session a cookie names, whoever owns it; used when a new sign-in replaces it. */
  async revokeByCookie(cookieValue:string,now:number):Promise<void> {
    const parsed=parseSessionCookie(cookieValue);
    if(!parsed)return;
    await this.db.prepare("UPDATE auth_sessions SET revoked_at=?,revoked_reason='rotated' WHERE id=? AND token_hash=? AND revoked_at IS NULL")
      .bind(now,parsed.id,await hashToken(parsed.secret)).all();
  }

  /**
   * A session for a sign-in with Google or Apple (lib/auth/federated.ts). The
   * SQL itself rechecks what that sign-in may open: the identity is linked to
   * this account, the account is enabled and active, and it is an ordinary
   * account - no platform role, no reviewer/operator grant, no second factor.
   * Those keep signing in with their password and code. Session and audit
   * commit together.
   */
  async createFederated(accountId:string,provider:"google"|"apple",subject:string,now:number):
    Promise<{token:string;sessionId:string;expiresAt:number}|null> {
    identifier.parse(accountId);
    if(!Number.isSafeInteger(now)||now<0)throw new Error("Invalid session window");
    const sessionId=base64url(crypto.getRandomValues(new Uint8Array(16)));
    const secret=base64url(crypto.getRandomValues(new Uint8Array(SECRET_BYTES)));
    const expiresAt=now+SESSION_LIFETIME_MS;
    const results=await this.db.batch<{id:string}>([
      this.db.prepare(`INSERT INTO auth_sessions(id,token_hash,account_id,created_at,expires_at,last_seen_at)
        SELECT ?,?,a.id,?,?,? FROM accounts a
        JOIN account_identities i ON i.account_id=a.id AND i.provider=? AND i.subject=?
        WHERE a.id=? AND a.disabled_at IS NULL AND a.lifecycle_state='active' AND a.platform_role='user'
          AND a.totp_secret IS NULL AND a.totp_enrolled_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM platform_roles r WHERE r.account_id=a.id)
        RETURNING id`).bind(sessionId,await hashToken(secret),now,expiresAt,now,provider,subject,accountId),
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.signin',?,?,? WHERE EXISTS
          (SELECT 1 FROM auth_sessions WHERE id=? AND account_id=?)`)
        .bind("signin:"+sessionId,accountId,accountId,JSON.stringify({sessionId,provider}),now,sessionId,accountId),
    ]);
    if(results[0]?.results.length!==1)return null;
    return {token:sessionId+"."+secret,sessionId,expiresAt};
  }

  /**
   * Resolves a cookie to an identity, or null. A disabled account resolves to
   * null even while its session row is still live and unexpired, so disabling an
   * account takes effect immediately rather than at the next expiry.
   */
  async resolve(cookieValue:string|null|undefined,now:number):Promise<SessionIdentity|null> {
    const parsed=parseSessionCookie(cookieValue);
    if(!parsed)return null;
    const row=await this.db.prepare(`SELECT s.token_hash AS tokenHash,s.account_id AS accountId,s.expires_at AS expiresAt,
      s.revoked_at AS revokedAt,a.email,a.disabled_at AS disabledAt,a.platform_role AS platformRole
      FROM auth_sessions s JOIN accounts a ON a.id=s.account_id WHERE s.id=?`)
      .bind(parsed.id).first<{tokenHash:string;accountId:string;expiresAt:number;revokedAt:number|null;email:string;disabledAt:number|null;platformRole:string|null}>();
    const presented=await hashToken(parsed.secret);
    // Compare before any of the cheap boolean checks so that a wrong secret and
    // a revoked or expired session are indistinguishable from outside.
    const matches=Boolean(row)&&timingSafeEqual(new TextEncoder().encode(presented),new TextEncoder().encode(row!.tokenHash));
    if(!row||!matches||row.revokedAt!==null||row.expiresAt<=now||row.disabledAt!==null)return null;
    await this.db.prepare("UPDATE auth_sessions SET last_seen_at=? WHERE id=? AND revoked_at IS NULL").bind(now,parsed.id).all();
    return {sessionId:parsed.id,accountId:row.accountId,email:row.email,expiresAt:row.expiresAt,
      platformRole:readPlatformRole(row.platformRole)};
  }

  /**
   * Scoped by account as well as session id, so a caller holding one identity
   * can never revoke a session belonging to someone else. Returns true only when
   * a session with that id is genuinely owned by that account.
   *
   * COALESCE makes a repeat call idempotent: an already-revoked session keeps
   * its original timestamp and reason rather than being relabelled, and a second
   * sign-out is a no-op instead of an error.
   */
  async revoke(sessionId:string,accountId:string,reason:RevocationReason,now:number):Promise<boolean> {
    identifier.parse(sessionId);identifier.parse(accountId);
    const row=await this.db.prepare(`UPDATE auth_sessions
      SET revoked_at=COALESCE(revoked_at,?),revoked_reason=COALESCE(revoked_reason,?)
      WHERE id=? AND account_id=? RETURNING id`).bind(now,reason,sessionId,accountId).first<{id:string}>();
    return Boolean(row);
  }

  /** Used by password change, account disable and explicit "sign out everywhere". */
  async revokeAllForAccount(accountId:string,reason:RevocationReason,now:number):Promise<void> {
    identifier.parse(accountId);
    await this.db.prepare("UPDATE auth_sessions SET revoked_at=?,revoked_reason=? WHERE account_id=? AND revoked_at IS NULL")
      .bind(now,reason,accountId).all();
  }
}

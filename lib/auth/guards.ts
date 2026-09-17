import type { Database } from "../preseason/repository.ts";
import { SessionService, type SessionIdentity } from "./session.ts";
import { readSessionCookie } from "./cookies.ts";
import type { AccountLifecycleState } from "./lifecycle.ts";

/**
 * Server-side authorization. Identity comes only from the reviewed session
 * mechanism: a cookie carrying "<id>.<secret>" whose secret must hash to the
 * stored digest. No request header is ever consulted for identity - not
 * X-User-*, not a forwarded identity, not anything a client can set - because a
 * header is an assertion by the caller, not evidence.
 */
export type AuthorizationFailure="unauthenticated"|"account_disabled"|"email_unverified";

export class AuthorizationError extends Error {
  readonly reason:AuthorizationFailure;
  constructor(reason:AuthorizationFailure) {super(`Authorization failed: ${reason}`);this.reason=reason;}
}

export type ActiveAccount=SessionIdentity&{
  emailVerifiedAt:number|null;
  lifecycleState:AccountLifecycleState;
  /** Set when the person has asked for deletion. Nothing has been erased. */
  deletionRequestedAt:number|null;
};

export class AuthorizationService {
  private readonly db:Database;
  private readonly sessions:SessionService;
  constructor(db:Database) {this.db=db;this.sessions=new SessionService(db);}

  /**
   * Null for anonymous, expired, revoked, malformed and disabled-account alike.
   * SessionService.resolve already joins accounts and refuses a disabled one, so
   * disabling takes effect on the next request rather than at session expiry.
   */
  async optionalSession(request:Request,now:number):Promise<SessionIdentity|null> {
    return this.sessions.resolve(readSessionCookie(request.headers.get("cookie")),now);
  }

  async requireSession(request:Request,now:number):Promise<SessionIdentity> {
    const identity=await this.optionalSession(request,now);
    if(!identity)throw new AuthorizationError("unauthenticated");
    return identity;
  }

  /**
   * A session that still resolves belongs to an enabled account by construction.
   *
   * The lifecycle state is checked as well as disabled_at, even though a schema
   * CHECK already ties the two together. That CHECK is the reason the lifecycle
   * feature adds no bypass; this is the second lock, for a database that somehow
   * holds a row it should not, and it costs one string comparison on a row that
   * is being read anyway.
   */
  async requireActiveAccount(request:Request,now:number):Promise<ActiveAccount> {
    const identity=await this.requireSession(request,now);
    const row=await this.db.prepare(`SELECT email_verified_at AS emailVerifiedAt,disabled_at AS disabledAt,
      lifecycle_state AS lifecycleState,deletion_requested_at AS deletionRequestedAt FROM accounts WHERE id=?`)
      .bind(identity.accountId).first<{emailVerifiedAt:number|null;disabledAt:number|null;
        lifecycleState:string;deletionRequestedAt:number|null}>();
    if(!row||row.disabledAt!==null||row.lifecycleState!=="active")
      throw new AuthorizationError("account_disabled");
    return {...identity,emailVerifiedAt:row.emailVerifiedAt,
      lifecycleState:row.lifecycleState,deletionRequestedAt:row.deletionRequestedAt};
  }

  /**
   * Generic account-email verification ONLY.
   *
   * This deliberately does not read work_email_verified_at and must never be
   * used as a substitute for it. That column means the mailbox was proven to
   * belong to a company domain, and requireVerifiedIdentity in
   * preseason/authorization.ts gates Business company access on it. Treating a
   * confirmed personal address as equivalent would hand company-domain standing
   * to anyone who can receive mail.
   */
  async requireVerifiedAccount(request:Request,now:number):Promise<ActiveAccount> {
    const account=await this.requireActiveAccount(request,now);
    if(account.emailVerifiedAt===null)throw new AuthorizationError("email_unverified");
    return account;
  }

  /**
   * Composable gate for future Business membership roles. P0.3 adds the
   * company-scoped checks; this keeps the shape they will plug into without
   * inventing Owner/Admin/Viewer semantics before the flows that grant them
   * exist.
   */
  async requireAuthorization(request:Request,now:number,
    checks:{verifiedEmail?:boolean}={}):Promise<ActiveAccount> {
    return checks.verifiedEmail?this.requireVerifiedAccount(request,now):this.requireActiveAccount(request,now);
  }
}

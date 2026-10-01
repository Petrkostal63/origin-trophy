import { cookies } from "next/headers";
import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { SessionService } from "./session.ts";
import { SESSION_COOKIE_NAME } from "./cookies.ts";
import { readPlatformRole, type PlatformRole } from "./roles.ts";
import type { AccountLifecycleState } from "./lifecycle.ts";

/**
 * Who is looking at a server-rendered page.
 *
 * This is a READ of the same reviewed session mechanism the API uses, not a
 * second way to be authenticated: it resolves the same cookie through the same
 * SessionService, so a revoked, expired or disabled session is anonymous here
 * too. Nothing about the viewer is ever taken from a header, and nothing here
 * grants anything - every mutation still goes through the API routes and their
 * own server-side authorization.
 */
export type Viewer={
  accountId:string; email:string;
  emailVerified:boolean;
  workEmailVerified:boolean;
  lifecycleState:AccountLifecycleState;
  /**
   * What this viewer may do to the platform. Read from the account row through
   * the same session resolution as everything else, never from a header, and it
   * grants nothing on its own: a page may use it to decide what to render, and
   * every mutation still authorises server-side in its own endpoint.
   */
  platformRole:PlatformRole;
};

export async function readViewer():Promise<Viewer|null> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return null;
  const jar=await cookies();
  const cookie=jar.get(SESSION_COOKIE_NAME)?.value;
  if(!cookie)return null;
  const db=config.DB as unknown as Database;
  try {
    const identity=await new SessionService(db).resolve(cookie,Date.now());
    if(!identity)return null;
    const row=await db.prepare(`SELECT email_verified_at AS emailVerifiedAt,
      work_email_verified_at AS workEmailVerifiedAt,lifecycle_state AS lifecycleState,platform_role AS platformRole
      FROM accounts WHERE id=?`).bind(identity.accountId)
      .first<{emailVerifiedAt:number|null;workEmailVerifiedAt:number|null;lifecycleState:string;platformRole:string|null}>();
    if(!row)return null;
    return {accountId:identity.accountId,email:identity.email,
      emailVerified:row.emailVerifiedAt!==null,
      workEmailVerified:row.workEmailVerifiedAt!==null,
      lifecycleState:row.lifecycleState as AccountLifecycleState,
      platformRole:readPlatformRole(row.platformRole)};
  } catch {
    // A page must not fail to render because the session store hiccuped; it
    // renders signed-out instead, and every protected action still refuses
    // server-side on its own.
    return null;
  }
}

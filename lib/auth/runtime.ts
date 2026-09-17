import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { AesGcmSecretProtector } from "./secret-protector.ts";
import { CsrfProtection } from "./csrf.ts";
import { PersistentRateLimiter } from "./rate-limit.ts";
import type { AuthContext } from "./http.ts";

type AuthEnvironment={
  DB?:D1Database;
  AUTH_CSRF_SECRET?:string;
  AUTH_ENVELOPE_KEY?:string;
  AUTH_ENVELOPE_KEY_ID?:string;
  APP_ENV?:string;
  APP_BASE_URL?:string;
};

function fromBase64(value:string):Uint8Array {
  const binary=atob(value);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes;
}

/**
 * Builds the request context from runtime bindings, or returns null when the
 * deployment is not configured for auth.
 *
 * Fail closed: without a CSRF secret or an envelope key there is no way to
 * protect a mutation or seal a reset link, so the routes refuse to serve rather
 * than running in a weaker mode nobody chose. Production key material and its
 * provider wiring are P0.4/P0.14; nothing is committed here.
 */
export async function authContext():Promise<AuthContext|null> {
  const config=env as AuthEnvironment;
  if(!config.DB||!config.AUTH_CSRF_SECRET||!config.AUTH_ENVELOPE_KEY)return null;
  const production=config.APP_ENV==="production";
  const appOrigin=config.APP_BASE_URL??"http://localhost:5173";
  try {
    return {
      db:config.DB as unknown as Database,
      csrf:await CsrfProtection.fromRawSecret(fromBase64(config.AUTH_CSRF_SECRET)),
      limiter:new PersistentRateLimiter(config.DB as unknown as Database),
      protector:await AesGcmSecretProtector.fromBase64Key(
        config.AUTH_ENVELOPE_KEY_ID??"auth-envelope-v1",config.AUTH_ENVELOPE_KEY),
      appOrigin:new URL(appOrigin).origin,
      secureCookies:production||new URL(appOrigin).protocol==="https:",
      now:()=>Date.now(),
    };
  } catch { return null; }
}

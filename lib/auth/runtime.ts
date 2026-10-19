import { deploymentModeOf } from "../business/checkout.ts";
import { env } from "cloudflare:workers";
import { turnstileCheck } from "./turnstile.ts";
import { AesGcmSecretProtector } from "./secret-protector.ts";
import type { Database } from "../preseason/repository.ts";
import { CsrfProtection } from "./csrf.ts";
import { PersistentRateLimiter } from "./rate-limit.ts";
import type { AuthContext } from "./http.ts";
import type {
  EmailVerificationRequestIntent, PasswordResetRequestIntent, ResetRequestScheduler,
  VerificationRequestScheduler,
} from "./accounts.ts";
import type {
  WorkEmailVerificationRequestIntent, WorkEmailVerificationScheduler,
} from "../business/onboarding.ts";

type QueueBinding={send(message:unknown):Promise<void>};

type AuthEnvironment={
  DB?:D1Database;
  AUTH_CSRF_SECRET?:string;
  AUTH_RESET_QUEUE?:QueueBinding;
  AUTH_VERIFICATION_QUEUE?:QueueBinding;
  BUSINESS_WORK_EMAIL_QUEUE?:QueueBinding;
  APP_ENV?:string;
  APP_BASE_URL?:string;
  /**
   * Opens sealed per-account secrets. The same envelope key the mail outbox
   * uses, because it is the same guarantee: a database read alone must not
   * yield anything usable.
   */
  AUTH_MAIL_ENVELOPE_KEY?:string;
  AUTH_MAIL_ENVELOPE_KEY_ID?:string;
  TURNSTILE_SITE?:string;
  TURNSTILE_SECRET_KEY?:string;
  /** "test" on the preview only; anything else is real money. */
  CHECKOUT_MODE?:string;
};

function fromBase64(value:string):Uint8Array {
  const binary=atob(value);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes;
}

/**
 * A real durable scheduler, backed by the platform queue binding when one is
 * configured. `send` is awaited, so a failure to enqueue surfaces rather than
 * being lost when the isolate is torn down.
 */
function resetScheduler(queue:QueueBinding):ResetRequestScheduler {
  return {async schedule(intent:PasswordResetRequestIntent) { await queue.send(intent); }};
}

function verificationScheduler(queue:QueueBinding):VerificationRequestScheduler {
  return {async schedule(intent:EmailVerificationRequestIntent) { await queue.send(intent); }};
}

function workEmailScheduler(queue:QueueBinding):WorkEmailVerificationScheduler {
  return {async schedule(intent:WorkEmailVerificationRequestIntent) { await queue.send(intent); }};
}

/**
 * Builds the request context from runtime bindings.
 *
 * Only what every auth route genuinely needs is mandatory: the database, the
 * CSRF secret and the counter store. Sign-in and sign-out do not send mail, so
 * they do not depend on a mail path, and they must not fail because one is
 * missing.
 *
 * The transports are reported honestly instead. When no reset queue is bound the
 * context simply has no scheduler and the reset route answers 503, rather than
 * accepting a request it cannot deliver. Verification delivery has no
 * implementation on this branch at all, so it is always absent here and that
 * route is always 503 until P0.4 supplies one - which is the truthful state, not
 * a gap to paper over.
 */
export async function authContext():Promise<AuthContext|null> {
  const config=env as AuthEnvironment;
  if(!config.DB||!config.AUTH_CSRF_SECRET)return null;
  const production=config.APP_ENV==="production";
  const appOrigin=config.APP_BASE_URL??"http://localhost:5173";
  try {
    const db=config.DB as unknown as Database;
    return {
      db,
      csrf:await CsrfProtection.fromRawSecret(fromBase64(config.AUTH_CSRF_SECRET)),
      limiter:new PersistentRateLimiter(db),
      appOrigin:new URL(appOrigin).origin,
      secureCookies:production||new URL(appOrigin).protocol==="https:",
      now:()=>Date.now(),
      resetScheduler:config.AUTH_RESET_QUEUE?resetScheduler(config.AUTH_RESET_QUEUE):undefined,
      verificationScheduler:config.AUTH_VERIFICATION_QUEUE
        ?verificationScheduler(config.AUTH_VERIFICATION_QUEUE):undefined,
      workEmailScheduler:config.BUSINESS_WORK_EMAIL_QUEUE
        ?workEmailScheduler(config.BUSINESS_WORK_EMAIL_QUEUE):undefined,
      // Opens the administrator second factor. Absent when the deployment has no
      // envelope key, and an account with a factor enrolled then cannot sign in
      // at all: the administrator is locked out rather than let through with the
      // factor skipped.
      protector:config.AUTH_MAIL_ENVELOPE_KEY
        ?await AesGcmSecretProtector.fromBase64Key(config.AUTH_MAIL_ENVELOPE_KEY_ID??"k1",
          config.AUTH_MAIL_ENVELOPE_KEY)
        :undefined,
      humanCheck:turnstileCheck(config,new URL(appOrigin).hostname)??undefined,
      // Which money the payment endpoints handle here.
      checkoutMode:deploymentModeOf(config),
    };
  } catch { return null; }
}

import type {
  AccountService, AuthMailSender, EmailVerificationRequestIntent, PasswordResetRequestIntent,
} from "../auth/accounts.ts";
import type { SecretProtector } from "../auth/secret-protector.ts";
import type { BusinessOnboardingService, WorkEmailVerificationRequestIntent } from "../business/onboarding.ts";

/**
 * The mail queue consumer (P0.4 slice 3), without anything Cloudflare-specific,
 * so it can be tested on a real migrated database. The Worker around it is
 * `workers/mail/index.ts`.
 *
 * A route records a request as an intent on the mail queue and answers the
 * person at once. Here, off the request path:
 *
 * 1. each intent is prepared by the reviewed service method for its kind:
 *    token, audit event and sealed outbox row commit together, and a
 *    redelivered intent is recognised by its request id and never mints a
 *    second token;
 * 2. a message whose preparation settled (prepared, already processed, too old,
 *    unreadable) is acknowledged; one whose preparation threw is retried with a
 *    growing delay, and the queue's dead-letter queue takes it after the last
 *    retry;
 * 3. the outbox is drained through the provider sender. A row that failed
 *    waits longer before each new attempt, and one that has failed
 *    MAX_DELIVERY_ATTEMPTS times is parked as 'failed'.
 *
 * Nothing here logs a recipient, token or link: only counts.
 */

/** Delivery attempts per outbox row before it is parked as 'failed'. */
export const MAX_DELIVERY_ATTEMPTS=8;

/**
 * How long a row that failed delivery waits before its next attempt: 30 s after
 * the first failure, then 1, 2, 4 and 8 minutes, then 15 minutes. The eight
 * attempts therefore spread over about 45 minutes, inside the one-hour life of
 * a reset link, instead of being used up by one burst of throttling.
 */
export const DELIVERY_RETRY_DELAYS_MS:readonly number[]=Object.freeze([30_000,60_000,120_000,240_000,480_000,900_000]);

/**
 * Seconds before a failed preparation is retried: 30, 60, 120, then 240. An
 * intent older than 15 minutes is discarded by the service anyway, so the
 * retries (with the queue's max_retries of 5) fit well inside that window.
 */
export function retryDelaySeconds(attempts:number):number {
  const n=Number.isSafeInteger(attempts)&&attempts>0?attempts:1;
  return Math.min(30*2**(n-1),240);
}

export type MailIntent=PasswordResetRequestIntent|EmailVerificationRequestIntent|WorkEmailVerificationRequestIntent;
export type IntentOutcome="prepared"|"already_processed"|"discarded"|"unknown_kind";

export type MailServices={
  accounts:Pick<AccountService,"preparePasswordResetFulfilment"|"prepareEmailVerificationFulfilment"
    |"deliverPendingAuthMail"|"failExhaustedAuthMail">;
  onboarding:Pick<BusinessOnboardingService,"prepareWorkEmailVerificationFulfilment">;
  protector:SecretProtector;
  sender:AuthMailSender;
};

/** One intent, prepared by the reviewed method for its kind. Throws only for a transient failure. */
export async function prepareIntent(body:unknown,now:number,services:MailServices):Promise<IntentOutcome> {
  const kind=body&&typeof body==="object"?(body as {kind?:unknown}).kind:undefined;
  switch(kind) {
    case "password_reset_request":
      return (await services.accounts.preparePasswordResetFulfilment(body as PasswordResetRequestIntent,now,
        services.protector)).status;
    case "email_verification_request":
      return (await services.accounts.prepareEmailVerificationFulfilment(body as EmailVerificationRequestIntent,now,
        services.protector)).status;
    case "work_email_verification_request":
      return (await services.onboarding.prepareWorkEmailVerificationFulfilment(body as WorkEmailVerificationRequestIntent,
        now,services.protector)).status;
    default:
      // Nothing a retry could fix: acknowledged and counted, never parsed further.
      return "unknown_kind";
  }
}

export type DrainResult={delivered:number;failed:number;expired:number;cancelled:number;parked:number};

/** Parks exhausted rows, then sends what is pending and due. */
export async function drainAuthMail(now:number,services:MailServices):Promise<DrainResult> {
  const parked=await services.accounts.failExhaustedAuthMail(now,MAX_DELIVERY_ATTEMPTS);
  const sent=await services.accounts.deliverPendingAuthMail(now,services.protector,services.sender,25,
    {retryDelaysMs:DELIVERY_RETRY_DELAYS_MS});
  return {...sent,parked};
}

/** The subset of a Cloudflare queue message this consumer uses. */
export interface QueueMessageLike {
  readonly body:unknown;
  readonly attempts:number;
  ack():void;
  retry(options?:{delaySeconds?:number}):void;
}

export type BatchResult={
  prepared:number;already_processed:number;discarded:number;unknown_kind:number;retried:number;
  drain:DrainResult|null;
};

export async function handleMailBatch(messages:readonly QueueMessageLike[],now:number,
  services:MailServices):Promise<BatchResult> {
  const result:BatchResult={prepared:0,already_processed:0,discarded:0,unknown_kind:0,retried:0,drain:null};
  for(const message of messages) {
    try {
      result[await prepareIntent(message.body,now,services)]++;
      message.ack();
    } catch {
      result.retried++;
      message.retry({delaySeconds:retryDelaySeconds(message.attempts)});
    }
  }
  // The intents are settled either way. A drain that fails here leaves every
  // row pending for the next batch or the scheduled drain, so it is reported
  // rather than allowed to undo the acknowledgements above.
  try { result.drain=await drainAuthMail(now,services); } catch { result.drain=null; }
  return result;
}

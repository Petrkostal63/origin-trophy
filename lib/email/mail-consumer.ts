import type {
  AccountService, AuthMailSender, EmailVerificationRequestIntent, PasswordResetRequestIntent,
} from "../auth/accounts.ts";
import type { SecretProtector } from "../auth/secret-protector.ts";
import type { BusinessOnboardingService, WorkEmailVerificationRequestIntent } from "../business/onboarding.ts";
import type { Database } from "../preseason/repository.ts";
import {
  deliverPendingApplicationMail, projectApplicationMail, type ApplicationMailSender,
} from "./application-mail.ts";
import {
  deliverPendingPaymentMail, projectPaymentMail, type PaymentMailSender,
} from "./payment-mail.ts";
import {
  deliverPendingRankingMail, projectRankingMail, type RankingMailSender,
} from "./ranking-mail.ts";
import {
  deliverPendingWaitlistMail, projectWaitlistConfirmations, type WaitlistMailSender,
} from "../waitlist/mail.ts";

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
 * 3. both outboxes are drained through the provider sender. A row that failed
 *    waits longer before each new attempt, and one that has failed
 *    MAX_DELIVERY_ATTEMPTS times is parked as 'failed'. Mail to an address the
 *    provider reported as undeliverable is cancelled before the send, never
 *    after.
 *
 * The second outbox is Business application mail (slice 5): committed
 * `application.transition` audit rows are projected into it, then sent. It
 * needs no queue of its own, because the transitions are already durable; the
 * projection is what makes them mail, at most once each.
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
  /** The same database the services read; application mail is projected from it. */
  db:Database;
  accounts:Pick<AccountService,"preparePasswordResetFulfilment"|"prepareEmailVerificationFulfilment"
    |"deliverPendingAuthMail"|"failExhaustedAuthMail"|"cancelSuppressedAuthMail">;
  onboarding:Pick<BusinessOnboardingService,"prepareWorkEmailVerificationFulfilment">;
  protector:SecretProtector;
  sender:AuthMailSender;
  applicationSender:ApplicationMailSender;
  /**
   * Launch-waitlist confirmation mail (double opt-in). Optional so a deployment
   * or test that does not wire it simply has no third drain.
   */
  waitlistSender?:WaitlistMailSender;
  /** Payment and support mail, projected from committed payment states. Optional like the waitlist. */
  paymentSender?:PaymentMailSender;
  /** Ranking movement mail, projected from rank events, deduped and rate limited. Optional like the waitlist. */
  rankingSender?:RankingMailSender;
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

/** `cancelled` covers both reasons a row was dropped: its lifecycle, and suppression. */
export type DrainResult={delivered:number;failed:number;expired:number;cancelled:number;parked:number};

/**
 * Parks exhausted rows, drops what must not be sent, then sends what is pending
 * and due.
 *
 * The suppression pass comes before the send, deliberately. An address the
 * provider reported as a hard bounce or suppressed (slice 4) cannot receive the
 * mail, and every further attempt to it costs the sending domain's reputation.
 */
export async function drainAuthMail(now:number,services:MailServices):Promise<DrainResult> {
  const parked=await services.accounts.failExhaustedAuthMail(now,MAX_DELIVERY_ATTEMPTS);
  const suppressed=await services.accounts.cancelSuppressedAuthMail(now);
  const sent=await services.accounts.deliverPendingAuthMail(now,services.protector,services.sender,25,
    {retryDelaysMs:DELIVERY_RETRY_DELAYS_MS});
  return {...sent,cancelled:sent.cancelled+suppressed,parked};
}

export type ApplicationDrainSummary={
  projected:number;delivered:number;failed:number;cancelled:number;parked:number;
};

/**
 * Projects committed application transitions into their outbox, then sends what
 * is due, under the same attempt cap and backoff as account mail.
 * `deliverPendingApplicationMail` does its own parking, suppression and
 * disabled-account cancelling, so the two counts are reported together.
 */
export async function drainApplicationMail(now:number,services:MailServices):Promise<ApplicationDrainSummary> {
  const projected=await projectApplicationMail(services.db,now);
  const sent=await deliverPendingApplicationMail(services.db,now,services.applicationSender,
    {retryDelaysMs:DELIVERY_RETRY_DELAYS_MS,maxAttempts:MAX_DELIVERY_ATTEMPTS});
  return {projected:projected.projected,delivered:sent.delivered,failed:sent.failed,
    cancelled:sent.cancelled+projected.cancelled,parked:sent.parked};
}

export type WaitlistDrainSummary={
  projected:number;delivered:number;failed:number;expired:number;cancelled:number;parked:number;
};

/**
 * Projects committed waitlist confirmation requests into the sealed outbox, then
 * sends what is due, under the same attempt cap and backoff as the other mail.
 * Only the double opt-in confirmation is sent from here; a launch announcement
 * to confirmed sign-ups needs the marketing transport and is not part of it.
 */
export async function drainWaitlistMail(now:number,services:MailServices):Promise<WaitlistDrainSummary|null> {
  if(!services.waitlistSender)return null;
  const projected=await projectWaitlistConfirmations(services.db,services.protector,now);
  const sent=await deliverPendingWaitlistMail(services.db,services.protector,now,services.waitlistSender,
    {retryDelaysMs:DELIVERY_RETRY_DELAYS_MS,maxAttempts:MAX_DELIVERY_ATTEMPTS});
  return {projected:projected.projected,...sent};
}

export type PaymentDrainSummary={projected:number;delivered:number;failed:number;cancelled:number;parked:number};

/**
 * Projects committed payment states into their outbox, then sends what is due,
 * under the same attempt cap and backoff. Test-mode orders are projected only
 * for a capturing sender.
 */
export async function drainPaymentMail(now:number,services:MailServices):Promise<PaymentDrainSummary|null> {
  if(!services.paymentSender)return null;
  const projected=await projectPaymentMail(services.db,now,{includeTestMode:services.paymentSender.includeTestMode});
  const sent=await deliverPendingPaymentMail(services.db,now,services.paymentSender,
    {retryDelaysMs:DELIVERY_RETRY_DELAYS_MS,maxAttempts:MAX_DELIVERY_ATTEMPTS});
  return {projected:projected.projected,delivered:sent.delivered,failed:sent.failed,
    cancelled:sent.cancelled+projected.cancelled,parked:sent.parked};
}

export type RankingDrainSummary={projected:number;skipped:number;delivered:number;failed:number;cancelled:number;parked:number};

/**
 * Projects committed rank events into the ranking outbox (deduped and rate
 * limited per company member), then sends what is due, under the same attempt
 * cap and backoff. Test boards are projected only for a capturing sender.
 */
export async function drainRankingMail(now:number,services:MailServices):Promise<RankingDrainSummary|null> {
  if(!services.rankingSender)return null;
  const projected=await projectRankingMail(services.db,now,{includeTestMode:services.rankingSender.includeTestMode});
  const sent=await deliverPendingRankingMail(services.db,now,services.rankingSender,
    {retryDelaysMs:DELIVERY_RETRY_DELAYS_MS,maxAttempts:MAX_DELIVERY_ATTEMPTS});
  return {projected:projected.projected,skipped:projected.skipped,delivered:sent.delivered,failed:sent.failed,
    cancelled:sent.cancelled+projected.cancelled,parked:sent.parked};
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
  applicationDrain:ApplicationDrainSummary|null;
  waitlistDrain?:WaitlistDrainSummary|null;
  paymentDrain?:PaymentDrainSummary|null;
  rankingDrain?:RankingDrainSummary|null;
};

export async function handleMailBatch(messages:readonly QueueMessageLike[],now:number,
  services:MailServices):Promise<BatchResult> {
  const result:BatchResult={prepared:0,already_processed:0,discarded:0,unknown_kind:0,retried:0,drain:null,
    applicationDrain:null};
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
  // rather than allowed to undo the acknowledgements above. The two drains are
  // independent: one failing must not keep the other from running.
  try { result.drain=await drainAuthMail(now,services); } catch { result.drain=null; }
  try { result.applicationDrain=await drainApplicationMail(now,services); } catch { result.applicationDrain=null; }
  // Only present when the waitlist sender is wired, so the batch result of a
  // deployment without it keeps its shape.
  if(services.waitlistSender) {
    try { result.waitlistDrain=await drainWaitlistMail(now,services); } catch { result.waitlistDrain=null; }
  }
  if(services.paymentSender) {
    try { result.paymentDrain=await drainPaymentMail(now,services); } catch { result.paymentDrain=null; }
  }
  if(services.rankingSender) {
    try { result.rankingDrain=await drainRankingMail(now,services); } catch { result.rankingDrain=null; }
  }
  return result;
}

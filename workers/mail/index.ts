import { AccountService } from "../../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../../lib/auth/secret-protector.ts";
import { BusinessOnboardingService } from "../../lib/business/onboarding.ts";
import { createApplicationMailSender } from "../../lib/email/application-mail.ts";
import { createPaymentMailSender } from "../../lib/email/payment-mail.ts";
import { createRankingMailSender } from "../../lib/email/ranking-mail.ts";
import { opsAlertSender, runOpsAlert } from "../../lib/email/ops-alert.ts";
import { deliverListingNotices, listingNoticeSender, projectListingNotices } from "../../lib/email/listing-notice.ts";
import { eraseDueAccounts } from "../../lib/auth/erasure.ts";
import { deliverWeeklyRecaps, projectWeeklyRecaps, weeklyRecapSender } from "../../lib/email/weekly-recap.ts";
import { deliverModerationNotices, moderationNoticeSender, projectModerationNotices } from "../../lib/email/moderation-notice.ts";
import { createAuthMailSender } from "../../lib/email/auth-mail-sender.ts";
import { createWaitlistMailSender } from "../../lib/waitlist/mail.ts";
import { SqlMailRequestStore } from "../../lib/email/provider-requests.ts";
import { readMailConfig, type MailEnvironment } from "../../lib/email/config.ts";
import {
  drainApplicationMail, drainAuthMail, drainPaymentMail, drainRankingMail, drainWaitlistMail, handleMailBatch, type MailServices,
} from "../../lib/email/mail-consumer.ts";
import type { Database } from "../../lib/preseason/repository.ts";
import { sweepAutoReview } from "../../lib/business/auto-review-sweep.ts";
import { workersAiJudge, type WorkersAi } from "../../lib/business/workers-ai-review.ts";
import { autoReviewMode } from "../../lib/business/auto-review.ts";

/**
 * The mail Worker (P0.4). It consumes the queue the application's auth and
 * Business routes write mail intents to, and once a minute it drains mail that
 * is waiting: account mail from its outbox, and Business application mail
 * projected from committed application transitions. It has no fetch handler and
 * no public address.
 *
 * Its two secrets live only in this Worker's secret store, never in the web
 * application: AUTH_MAIL_ENVELOPE_KEY, 32 random bytes in base64 that seal the
 * links in the outbox, and RESEND_API_KEY. AUTH_MAIL_ENVELOPE_KEY_ID names the
 * key and is a plain variable. docs/DEPLOYMENT.md has the setup.
 *
 * It refuses to work rather than half-work. Without a database, a valid mail
 * configuration with sending switched on, or the envelope key, it prepares
 * nothing and sends nothing, and the queue gets its messages back (and
 * dead-letters them after its last retry). No token is minted for a mail that
 * could not be sent.
 */
export type MailWorkerEnv=MailEnvironment&{
  DB?:D1Database;
  AUTH_MAIL_ENVELOPE_KEY?:string;
  AUTH_MAIL_ENVELOPE_KEY_ID?:string;
  /** The automatic review (lib/business/auto-review.ts): off | cz | ai. */
  AUTO_REVIEW?:string;
  /** Cloudflare Workers AI: the reviewer in lib/business/workers-ai-review.ts. */
  AI?:WorkersAi;
};

/** Seconds before the queue redelivers a batch this Worker could not take. */
export const UNAVAILABLE_RETRY_SECONDS=300;

export type MailWorkerSetup={ready:true;services:MailServices}|{ready:false;reason:string};

/** The services, or the reason there are none. A reason never contains a value. */
export async function mailWorkerSetup(env:MailWorkerEnv):Promise<MailWorkerSetup> {
  if(!env.DB)return {ready:false,reason:"no DB binding"};
  let config:ReturnType<typeof readMailConfig>;
  try { config=readMailConfig(env); } catch { return {ready:false,reason:"invalid mail configuration"}; }
  if(config.MAIL_ENABLED!=="true")return {ready:false,reason:"mail is switched off"};
  if(!env.AUTH_MAIL_ENVELOPE_KEY||!env.AUTH_MAIL_ENVELOPE_KEY_ID)return {ready:false,reason:"no envelope key"};
  let protector:AesGcmSecretProtector;
  try { protector=await AesGcmSecretProtector.fromBase64Key(env.AUTH_MAIL_ENVELOPE_KEY_ID,env.AUTH_MAIL_ENVELOPE_KEY); }
  catch { return {ready:false,reason:"invalid envelope key"}; }
  const db=env.DB as unknown as Database;
  const requests=new SqlMailRequestStore(db,protector);
  return {ready:true,services:{
    db,
    accounts:new AccountService(db),
    onboarding:new BusinessOnboardingService(db),
    protector,
    sender:createAuthMailSender(env,{requests}),
    applicationSender:createApplicationMailSender(env,{requests}),
    waitlistSender:createWaitlistMailSender(env,{requests}),
    paymentSender:createPaymentMailSender(env,{requests}),
    rankingSender:createRankingMailSender(env,{requests}),
  }};
}

export default {
  async queue(batch:MessageBatch<unknown>,env:MailWorkerEnv):Promise<void> {
    const setup=await mailWorkerSetup(env);
    if(!setup.ready) {
      // Not acknowledged: the queue redelivers the batch later and dead-letters
      // it after its last retry, rather than the intents being dropped here.
      console.error(JSON.stringify({event:"mail.unavailable",reason:setup.reason,messages:batch.messages.length}));
      batch.retryAll({delaySeconds:UNAVAILABLE_RETRY_SECONDS});
      return;
    }
    const result=await handleMailBatch(batch.messages,Date.now(),setup.services);
    console.log(JSON.stringify({event:"mail.batch",queue:batch.queue,...result}));
  },

  async scheduled(_controller:ScheduledController,env:MailWorkerEnv):Promise<void> {
    // Mail first: verification and reset mail must never wait behind the
    // automatic review, which may take minutes (review of #156, finding 2).
    try { await drainMail(env); }
    catch { console.error(JSON.stringify({event:"mail.scheduled.failed"})); }
    // The automatic review of new company applications runs here, where a run
    // may take minutes, independently of whether mail is switched on. An
    // approval's mail is sent by the next minute's drain.
    if(env.DB) {
      try {
        // Cloudflare's own Workers AI, and only that: the privacy policy
        // names one AI processor, and a key for another one must not be able to
        // change where the data goes (independent review of #158, finding 4).
        const swept=await sweepAutoReview(env.DB as unknown as Database,Date.now,autoReviewMode(env.AUTO_REVIEW),
          workersAiJudge(env.AI));
        if(swept.reviewed>0)console.log(JSON.stringify({event:"auto_review.sweep",...swept}));
      } catch { console.error(JSON.stringify({event:"auto_review.sweep.failed"})); }
      // Accounts whose deletion grace period has passed (lib/auth/erasure.ts), independent of mail.
      try {
        const erasure=await eraseDueAccounts(env.DB as unknown as Database,Date.now());
        if(erasure.erased||erasure.blocked)console.log(JSON.stringify({event:"account.erasure",...erasure}));
      } catch { console.error(JSON.stringify({event:"account.erasure.failed"})); }
    }
  },
} satisfies ExportedHandler<MailWorkerEnv>;

async function drainMail(env:MailWorkerEnv):Promise<void> {
  const setup=await mailWorkerSetup(env);
  if(!setup.ready) {
    // Switched off is the normal state until the launch gates are met, so the
    // minute-by-minute drain says nothing about it.
    if(setup.reason!=="mail is switched off")
      console.error(JSON.stringify({event:"mail.unavailable",reason:setup.reason}));
    return;
  }
  // Independent passes: account mail failing must not keep application mail
  // waiting, or the other way round. Each reports its own counts.
  const now=Date.now();
  try {
    const drain=await drainAuthMail(now,setup.services);
    console.log(JSON.stringify({event:"mail.drain",...drain}));
  } catch { console.error(JSON.stringify({event:"mail.drain.failed"})); }
  try {
    const drain=await drainApplicationMail(now,setup.services);
    console.log(JSON.stringify({event:"mail.application_drain",...drain}));
  } catch { console.error(JSON.stringify({event:"mail.application_drain.failed"})); }
  try {
    const drain=await drainWaitlistMail(now,setup.services);
    console.log(JSON.stringify({event:"mail.waitlist_drain",...drain}));
  } catch { console.error(JSON.stringify({event:"mail.waitlist_drain.failed"})); }
  try {
    const drain=await drainPaymentMail(now,setup.services);
    console.log(JSON.stringify({event:"mail.payment_drain",...drain}));
  } catch { console.error(JSON.stringify({event:"mail.payment_drain.failed"})); }
  try {
    const drain=await drainRankingMail(now,setup.services);
    console.log(JSON.stringify({event:"mail.ranking_drain",...drain}));
  } catch { console.error(JSON.stringify({event:"mail.ranking_drain.failed"})); }
  try {
    const db=env.DB as unknown as Database;
    const projected=await projectListingNotices(db,now);
    const sent=await deliverListingNotices(db,now,listingNoticeSender(env));
    if(projected||sent.delivered||sent.failed||sent.cancelled)console.log(JSON.stringify({event:"mail.listing_notice",projected,...sent}));
  } catch { console.error(JSON.stringify({event:"mail.listing_notice.failed"})); }
  try {
    const db=env.DB as unknown as Database;
    const projected=await projectModerationNotices(db,now);
    const sent=await deliverModerationNotices(db,now,moderationNoticeSender(env));
    if(projected||sent.delivered||sent.failed||sent.cancelled)console.log(JSON.stringify({event:"mail.moderation_notice",projected,...sent}));
  } catch { console.error(JSON.stringify({event:"mail.moderation_notice.failed"})); }
  try {
    const db=env.DB as unknown as Database;
    const projected=await projectWeeklyRecaps(db,now);
    const sent=await deliverWeeklyRecaps(db,now,weeklyRecapSender(env));
    if(projected||sent.delivered||sent.failed||sent.cancelled)console.log(JSON.stringify({event:"mail.weekly_recap",projected,...sent}));
  } catch { console.error(JSON.stringify({event:"mail.weekly_recap.failed"})); }
  try {
    const alert=await runOpsAlert(env.DB as unknown as Database,now,opsAlertSender(env));
    if(alert.status!=="healthy"&&alert.status!=="already_sent")console.log(JSON.stringify({event:"ops.alert",...alert}));
  } catch { console.error(JSON.stringify({event:"ops.alert.failed"})); }
}

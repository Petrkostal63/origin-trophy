import { AccountService } from "../../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../../lib/auth/secret-protector.ts";
import { BusinessOnboardingService } from "../../lib/business/onboarding.ts";
import { createApplicationMailSender } from "../../lib/email/application-mail.ts";
import { createAuthMailSender } from "../../lib/email/auth-mail-sender.ts";
import { createWaitlistMailSender } from "../../lib/waitlist/mail.ts";
import { SqlMailRequestStore } from "../../lib/email/provider-requests.ts";
import { readMailConfig } from "../../lib/email/config.ts";
import type { TransactionalMessage } from "../../lib/email/delivery.ts";
import {
  drainApplicationMail, drainAuthMail, drainWaitlistMail, handleMailBatch, type MailServices,
} from "../../lib/email/mail-consumer.ts";
import type { Database } from "../../lib/preseason/repository.ts";
import type { MailWorkerEnv } from "./index.ts";

/**
 * The mail Worker for LOCAL DEVELOPMENT ONLY (vite.config.ts wires it in under
 * `vite dev`; it is never built or deployed). It is the real consumer with the
 * capture provider: delivery.ts accepts capture only for `.test` recipients and
 * refuses it in production, so nothing can leave the machine. Each captured
 * message is printed to the dev server's log between DEV-MAIL markers, which is
 * how a local end-to-end run reads its verification links.
 *
 * Local dev has no cron, so after every queue batch it also runs the drains the
 * deployed Worker runs once a minute.
 */
async function capture(message:Readonly<TransactionalMessage>) {
  console.log(`DEV-MAIL >>> ${JSON.stringify({to:message.to,subject:message.subject,text:message.text})} <<< DEV-MAIL`);
}

async function services(env:MailWorkerEnv):Promise<MailServices|null> {
  if(!env.DB||!env.AUTH_MAIL_ENVELOPE_KEY||!env.AUTH_MAIL_ENVELOPE_KEY_ID)return null;
  const config=readMailConfig(env);
  if(config.MAIL_ENABLED!=="true"||config.MAIL_PROVIDER!=="capture")return null;
  const protector=await AesGcmSecretProtector.fromBase64Key(env.AUTH_MAIL_ENVELOPE_KEY_ID,env.AUTH_MAIL_ENVELOPE_KEY);
  const db=env.DB as unknown as Database;
  const requests=new SqlMailRequestStore(db,protector);
  return {
    db,accounts:new AccountService(db),onboarding:new BusinessOnboardingService(db),protector,
    sender:createAuthMailSender(env,{requests,capture}),
    applicationSender:createApplicationMailSender(env,{requests,capture}),
    waitlistSender:createWaitlistMailSender(env,{requests,capture}),
  };
}

export default {
  async queue(batch:MessageBatch<unknown>,env:MailWorkerEnv):Promise<void> {
    const ready=await services(env);
    if(!ready){console.error("DEV-MAIL unavailable: check the local mail vars");batch.retryAll();return;}
    const now=Date.now();
    console.log(JSON.stringify({event:"dev.mail.batch",...await handleMailBatch(batch.messages,now,ready)}));
    console.log(JSON.stringify({event:"dev.mail.drain",
      auth:await drainAuthMail(now,ready),application:await drainApplicationMail(now,ready),waitlist:await drainWaitlistMail(now,ready)}));
  },
} satisfies ExportedHandler<MailWorkerEnv>;

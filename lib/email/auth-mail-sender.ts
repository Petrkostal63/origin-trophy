import { PermanentMailRejection, type AuthMailPurpose, type AuthMailSender } from "../auth/accounts.ts";
import { mailAppUrl, type MailEnvironment } from "./config.ts";
import { deliverTransactional, MailDeliveryError, type TransactionalMessage } from "./delivery.ts";
import { renderMail } from "./templates.ts";

/**
 * The provider side of the reviewed auth outbox (`AccountService
 * .deliverPendingAuthMail`): turns one pending outbox row into one rendered
 * message and hands it to the transactional adapter.
 *
 * - The template and the link are chosen from the explicit `purpose`, never by
 *   parsing `deliveryKey`.
 * - `deliveryKey` is passed through unchanged as the provider idempotency key,
 *   so a retry after an uncertain response cannot become a second message.
 * - The message is rendered from the row alone (purpose, token, expiry) plus
 *   the configured locale and origin, never from the clock, so a retry repeats
 *   the first request byte for byte. Resend honours a reused key only for the
 *   same body; a changed body would be refused instead of deduplicated.
 * - A message is reported as sent only when the provider accepted it (or, in
 *   tests, when the capture sink took it), together with the template version
 *   it was rendered from, which the outbox stores with the row. Mail switched
 *   off is an error, never a quiet success, so the outbox row stays pending
 *   instead of being marked delivered for a message nobody sent.
 * - A refusal of this exact message - a provider 4xx that is not about
 *   throttling, an in-flight duplicate or our own account and configuration,
 *   or a message our own validation will not send - is permanent and surfaces
 *   as `PermanentMailRejection`, so the outbox parks the row instead of
 *   retrying it for ever. Throttling, provider outages, configuration faults and
 *   unknown errors stay retryable (see `failureOf` in delivery.ts).
 * - Nothing here logs or throws a recipient, token or link.
 */

/** Where each auth mail's link lands. The page reads the token and posts it. */
export const AUTH_MAIL_PATHS:Readonly<Record<AuthMailPurpose,string>>=Object.freeze({
  email_verification:"/verify-email",
  password_reset:"/reset-password",
  work_email_verification:"/join/business/verify",
});

const TOKEN=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

/** The single-use link for one auth mail, on the configured trusted origin. */
export function authMailLink(env:MailEnvironment,purpose:AuthMailPurpose,token:string):string {
  const path=AUTH_MAIL_PATHS[purpose];
  if(!path||typeof token!=="string"||!TOKEN.test(token))throw new MailDeliveryError("rejected");
  try { return mailAppUrl(env,`${path}?token=${encodeURIComponent(token)}`); }
  catch { throw new MailDeliveryError("configuration"); }
}

export type AuthMailSenderOptions={
  /** Locale of the rendered mail; English unless a caller knows better. */
  locale?:string;
  transport?:typeof fetch;
  capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>;
};

export function createAuthMailSender(env:MailEnvironment,options:AuthMailSenderOptions={}):AuthMailSender {
  return {
    async send({purpose,deliveryKey,email,token,expiresAt,locale}) {
      try {
        const link=authMailLink(env,purpose,token);
        const rendered=renderMail(purpose,locale??options.locale,{link,expiresAt});
        const result=await deliverTransactional(env,{to:email,subject:rendered.subject,text:rendered.text,
          html:rendered.html,idempotencyKey:deliveryKey},options.transport,options.capture);
        if(result.status==="accepted")
          return {providerMessageId:result.providerId,templateVersion:rendered.templateVersion};
        if(result.status==="captured")
          return {providerMessageId:`captured:${deliveryKey}`,templateVersion:rendered.templateVersion};
        throw new MailDeliveryError("configuration");
      } catch(error) {
        // "rejected" is the adapter's word for "this exact message will never
        // be accepted"; everything else may succeed on a later attempt.
        if(error instanceof MailDeliveryError&&error.code==="rejected")throw new PermanentMailRejection();
        throw error;
      }
    },
  };
}

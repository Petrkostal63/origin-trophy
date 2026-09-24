import type { AuthMailPurpose, AuthMailSender } from "../auth/accounts.ts";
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
 * - A message is reported as sent only when the provider accepted it (or, in
 *   tests, when the capture sink took it). Mail switched off is an error, never
 *   a quiet success, so the outbox row stays pending instead of being marked
 *   delivered for a message nobody sent.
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
  /** Clock for the "expires in" wording. */
  now?:()=>number;
  /** Locale of the rendered mail; English unless a caller knows better. */
  locale?:string;
  transport?:typeof fetch;
  capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>;
};

export function createAuthMailSender(env:MailEnvironment,options:AuthMailSenderOptions={}):AuthMailSender {
  return {
    async send({purpose,deliveryKey,email,token,expiresAt}) {
      const link=authMailLink(env,purpose,token);
      const rendered=renderMail(purpose,options.locale,{link,expiresAt,now:(options.now??Date.now)()});
      const result=await deliverTransactional(env,{to:email,subject:rendered.subject,text:rendered.text,
        html:rendered.html,idempotencyKey:deliveryKey},options.transport,options.capture);
      if(result.status==="accepted")return {providerMessageId:result.providerId};
      if(result.status==="captured")return {providerMessageId:`captured:${deliveryKey}`};
      throw new MailDeliveryError("configuration");
    },
  };
}

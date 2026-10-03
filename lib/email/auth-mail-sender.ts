import { PermanentMailRejection, type AuthMailPurpose, type AuthMailSender } from "../auth/accounts.ts";
import { mailAppUrl, type MailEnvironment } from "./config.ts";
import { deliverPreparedTransactional, prepareProviderRequest, ensureDeliveryEnabled, MailDeliveryError, type TransactionalMessage } from "./delivery.ts";
import { renderMail } from "./templates.ts";
import { renderMail as renderLegacyMail } from "./legacy-v1/templates.ts";
import { MailRequestError, type MailRequestStore } from "./provider-requests.ts";

/** A durable, encrypted wire request owns its key across crashes and deploys. */
export const AUTH_MAIL_PATHS:Readonly<Record<AuthMailPurpose,string>>=Object.freeze({
  email_verification:"/verify-email",password_reset:"/reset-password",work_email_verification:"/join/business/verify",
});
const TOKEN=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
export function authMailLink(env:MailEnvironment,purpose:AuthMailPurpose,token:string):string {
  const path=AUTH_MAIL_PATHS[purpose];
  if(!path||typeof token!=="string"||!TOKEN.test(token))throw new MailDeliveryError("rejected");
  try {return mailAppUrl(env,`${path}?token=${encodeURIComponent(token)}`);}
  catch {throw new MailDeliveryError("configuration");}
}
export type AuthMailSenderOptions={
  /** Legacy v1 only: retain the original sending configuration.
   * Current messages use their per-message locale, defaulting to English. */
  locale?:string;
  /** Required for durable delivery; no implicit in-memory fallback. */
  requests?:MailRequestStore;
  transport?:typeof fetch;
  capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>;
};
export function createAuthMailSender(env:MailEnvironment,options:AuthMailSenderOptions={}):AuthMailSender {
  return {
    async send({purpose,deliveryKey,email,token,expiresAt,locale}) {
      try {
        const link=authMailLink(env,purpose,token);
        ensureDeliveryEnabled(env);
        if(!options.requests)throw new MailDeliveryError("configuration");
        const request=await options.requests.resolve(deliveryKey,purpose,email,version=>{
          const rendered=(version==="v1"?renderLegacyMail:renderMail)(purpose,version==="v1"?options.locale:(locale??"en"),{link,expiresAt});
          return prepareProviderRequest(env,{to:email,subject:rendered.subject,text:rendered.text,
            html:rendered.html,idempotencyKey:deliveryKey},rendered.templateVersion);
        });
        const result=await deliverPreparedTransactional(env,deliveryKey,request,options.transport,options.capture);
        if(result.status==="accepted")return {providerMessageId:result.providerId,templateVersion:request.templateVersion};
        if(result.status==="captured")return {providerMessageId:`captured:${deliveryKey}`,templateVersion:request.templateVersion};
        throw new MailDeliveryError("configuration");
      } catch(error) {
        if((error instanceof MailDeliveryError||error instanceof MailRequestError)&&error.code==="rejected")
          throw new PermanentMailRejection();
        if(error instanceof MailRequestError)throw new MailDeliveryError(error.code);
        throw error;
      }
    },
  };
}

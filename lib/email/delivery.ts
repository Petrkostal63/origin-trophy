// Server-side integration boundary. No public send endpoint or auth bypass.
import { z } from "zod";

export type MailEnvironment = {
  MAIL_PROVIDER?: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  MAIL_REPLY_TO?: string;
};
const address = z.string().trim().email().max(254).refine(s=>!/[\r\n]/.test(s));
const messageSchema = z.object({
  to: address,
  subject: z.string().min(1).max(180).refine(s=>!/[\r\n]/.test(s)),
  text: z.string().min(1).max(40_000),
  html: z.string().min(1).max(80_000),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9:_-]{8,128}$/),
}).strict();
export type TransactionalMessage = z.infer<typeof messageSchema>;
export type DeliveryResult = {status:"disabled"} | {status:"accepted";providerId:string};
export class MailDeliveryError extends Error {
  readonly code:"configuration"|"retryable"|"rejected"|"unknown";
  constructor(code:MailDeliveryError["code"]) { super("Mail delivery: "+code); this.code=code; }
}

/**
 * Acceptance is not delivery and never verifies a mailbox.
 * Call only from a trusted, rate-limited auth/workflow outbox. Reuse the same
 * key and payload after an uncertain response; never log bodies or auth URLs.
 */
export async function deliverTransactional(
  env:MailEnvironment,
  input:TransactionalMessage,
  transport:typeof fetch=fetch,
):Promise<DeliveryResult> {
  if(!env.MAIL_PROVIDER||env.MAIL_PROVIDER==="disabled")return {status:"disabled"};
  if(env.MAIL_PROVIDER!=="resend"||!env.RESEND_API_KEY?.trim())throw new MailDeliveryError("configuration");
  const from=address.safeParse(env.MAIL_FROM);
  const reply=env.MAIL_REPLY_TO?address.safeParse(env.MAIL_REPLY_TO):undefined;
  if(!from.success||(reply&&!reply.success))throw new MailDeliveryError("configuration");
  const message=messageSchema.parse(input);
  let response:Response;
  try {
    response=await transport("https://api.resend.com/emails",{
      method:"POST",redirect:"error",signal:AbortSignal.timeout(8000),
      headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":message.idempotencyKey},
      body:JSON.stringify({from:from.data,to:[message.to],subject:message.subject,text:message.text,html:message.html,...(reply?.success?{reply_to:reply.data}:{})}),
    });
  } catch { throw new MailDeliveryError("unknown"); }
  if(!response.ok)throw new MailDeliveryError(response.status===429||response.status>=500?"retryable":"rejected");
  // Never include a provider error body, recipient or token in thrown errors.
  const data=await response.json().catch(()=>null) as {id?:unknown}|null;
  if(!data||typeof data.id!=="string"||!data.id||data.id.length>200)throw new MailDeliveryError("unknown");
  return {status:"accepted",providerId:data.id};
}

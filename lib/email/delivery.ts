// Server-side integration boundary. No public send endpoint or auth bypass.
import { z } from "zod";
import { readMailConfig, type MailEnvironment } from "./config.ts";
import { MARK_REFERENCE } from "./layout.ts";
import { MAIL_MARK } from "./mark.ts";
export type { MailEnvironment } from "./config.ts";

/**
 * The orbit mark travels inside the message, an inline attachment the HTML
 * names by Content-ID, so showing it loads nothing from anywhere. It goes only
 * with a message that shows it, and it is the same bytes every time, so a
 * retried request repeats the first one exactly.
 */
function attachmentsFor(html:string) {
  return html.includes(MARK_REFERENCE)
    ?{attachments:[{filename:MAIL_MARK.filename,content:MAIL_MARK.base64,content_type:MAIL_MARK.contentType,content_id:MAIL_MARK.contentId}]}
    :{};
}
const address = z.string().trim().email().max(254).refine(s=>!/[\r\n]/.test(s));
const messageSchema = z.object({
  to: address,
  subject: z.string().min(1).max(180).refine(s=>!/[\r\n]/.test(s)),
  text: z.string().min(1).max(40_000),
  html: z.string().min(1).max(80_000),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9:_-]{8,128}$/),
}).strict();
export type TransactionalMessage = z.infer<typeof messageSchema>;
export type DeliveryResult = {status:"disabled"} | {status:"captured"} | {status:"accepted";providerId:string};
export class MailDeliveryError extends Error {
  readonly code:"configuration"|"retryable"|"rejected"|"unknown";
  constructor(code:MailDeliveryError["code"]) { super("Mail delivery: "+code); this.code=code; }
}

/**
 * What a refused request means. Throttling (429), provider errors (5xx) and a
 * 409 - Resend's answer while a request under the same idempotency key is still
 * in flight - pass. 401, 403, 404 and 405 are about this deployment (the API
 * key, the sending domain, the endpoint), not the message: once the
 * configuration is fixed, the same message can go out. Any other 4xx refuses
 * this exact message, and sending it again cannot change that.
 */
function failureOf(status:number):MailDeliveryError["code"] {
  if(status===429||status===409||status>=500)return "retryable";
  if(status===401||status===403||status===404||status===405)return "configuration";
  return "rejected";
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
  capture?: (message: Readonly<TransactionalMessage>) => void | Promise<void>,
):Promise<DeliveryResult> {
  let config;
  try { config=readMailConfig(env); } catch { throw new MailDeliveryError("configuration"); }
  if(config.MAIL_ENABLED!=="true")return {status:"disabled"};
  const parsed=messageSchema.safeParse(input);
  if(!parsed.success)throw new MailDeliveryError("rejected");
  const message=parsed.data;
  if(config.MAIL_PROVIDER==="capture") {
    // Capture never calls the network, logs payloads or accepts real-domain recipients.
    if(!capture||!message.to.toLowerCase().endsWith(".test"))throw new MailDeliveryError("configuration");
    try { await capture(Object.freeze({...message})); } catch { throw new MailDeliveryError("unknown"); }
    return {status:"captured"};
  }
  let response:Response;
  try {
    response=await transport("https://api.resend.com/emails",{
      // A redirect is never followed: the bearer token must not be replayed to
      // whatever host a redirect names, and this API does not redirect in normal
      // operation. Workers refuses `redirect:"error"` outright ("won't be
      // implemented since it does not make sense at the edge"), and that TypeError
      // is thrown before the request is built, so every send failed there and no
      // request ever reached the provider. "manual" hands the 3xx back instead,
      // and the status check below is what refuses it.
      method:"POST",redirect:"manual",signal:AbortSignal.timeout(8000),
      headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":message.idempotencyKey},
      body:JSON.stringify({from:config.MAIL_FROM_NAME+" <"+config.MAIL_FROM+">",to:[message.to],subject:message.subject,text:message.text,html:message.html,reply_to:config.MAIL_REPLY_TO,...attachmentsFor(message.html)}),
    });
  } catch { throw new MailDeliveryError("unknown"); }
  // An unexpected redirect is our endpoint being wrong, not the message being
  // wrong, so it is classified like the other setup faults rather than as a
  // refusal that would park the row for ever. `response.ok` is false for a 3xx
  // anyway; this only gives it the right classification.
  if(response.status>=300&&response.status<400)throw new MailDeliveryError("configuration");
  if(!response.ok)throw new MailDeliveryError(failureOf(response.status));
  // Never include a provider error body, recipient or token in thrown errors.
  const data=await response.json().catch(()=>null) as {id?:unknown}|null;
  if(!data||typeof data.id!=="string"||!data.id||data.id.length>200)throw new MailDeliveryError("unknown");
  return {status:"accepted",providerId:data.id};
}

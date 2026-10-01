// Internal provider boundary. Only trusted outbox services call the sender.
import { z } from "zod";
import { readMailConfig, type MailEnvironment } from "./config.ts";
import { MARK_REFERENCE } from "./layout.ts";
import { MAIL_MARK } from "./mark.ts";
import type { ProviderRequest } from "./provider-requests.ts";
export type { MailEnvironment } from "./config.ts";

const address=z.string().trim().email().max(254).refine(s=>!/[\r\n]/.test(s));
const messageSchema=z.object({
  to:address,subject:z.string().min(1).max(180).refine(s=>!/[\r\n]/.test(s)),
  text:z.string().min(1).max(40_000),html:z.string().min(1).max(80_000),
  idempotencyKey:z.string().regex(/^[A-Za-z0-9:_-]{8,128}$/),
}).strict();
export type TransactionalMessage=z.infer<typeof messageSchema>;
export type DeliveryResult={status:"disabled"}|{status:"captured"}|{status:"accepted";providerId:string};
export class MailDeliveryError extends Error {
  readonly code:"configuration"|"retryable"|"rejected"|"unknown";
  constructor(code:MailDeliveryError["code"]) {super("Mail delivery: "+code);this.code=code;}
}
const providerSchema=z.object({
  from:z.string().max(350).regex(/^[^<>\r\n]+ <[^<>\r\n]+@mail\.origintrophy\.com>$/),
  to:z.array(address).length(1),subject:messageSchema.shape.subject,
  text:messageSchema.shape.text,html:messageSchema.shape.html,
  reply_to:z.enum(["support@origintrophy.com","billing@origintrophy.com","legal@origintrophy.com","hello@origintrophy.com"]),
  attachments:z.array(z.object({
    filename:z.literal("origin-trophy.png"),content:z.string().min(1).max(12_000).regex(/^[A-Za-z0-9+/]+=*$/),
    content_type:z.literal("image/png"),content_id:z.literal("ot-mark"),
  }).strict()).max(1).optional(),
}).strict();

function configFor(env:MailEnvironment) {
  try {return readMailConfig(env);} catch {throw new MailDeliveryError("configuration");}
}
export function ensureDeliveryEnabled(env:MailEnvironment):void {
  if(configFor(env).MAIL_ENABLED!=="true")throw new MailDeliveryError("configuration");
}
/** Freeze every byte sent to the provider, excluding runtime credentials. */
export function prepareProviderRequest(env:MailEnvironment,input:TransactionalMessage,templateVersion:string):ProviderRequest {
  const config=configFor(env);
  const parsed=messageSchema.safeParse(input);
  if(!parsed.success)throw new MailDeliveryError("rejected");
  const message=parsed.data;
  const attachments=message.html.includes(MARK_REFERENCE)
    ?{attachments:[{filename:MAIL_MARK.filename,content:MAIL_MARK.base64,
      content_type:MAIL_MARK.contentType,content_id:MAIL_MARK.contentId}]}:{};
  return {templateVersion,body:JSON.stringify({
    from:config.MAIL_FROM_NAME+" <"+config.MAIL_FROM+">",to:[message.to],
    subject:message.subject,text:message.text,html:message.html,reply_to:config.MAIL_REPLY_TO,...attachments,
  })};
}

/** Raw primitive; outbox senders MUST persist the prepared request before this. */
export async function deliverPreparedTransactional(env:MailEnvironment,key:string,request:ProviderRequest,
  transport:typeof fetch=fetch,capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>):Promise<DeliveryResult> {
  const config=configFor(env);
  if(config.MAIL_ENABLED!=="true")return {status:"disabled"};
  let payload;
  try {payload=providerSchema.safeParse(JSON.parse(request.body));} catch {throw new MailDeliveryError("rejected");}
  if(!payload.success||!messageSchema.shape.idempotencyKey.safeParse(key).success)
    throw new MailDeliveryError("rejected");
  const message={to:payload.data.to[0],subject:payload.data.subject,text:payload.data.text,
    html:payload.data.html,idempotencyKey:key};
  if(config.MAIL_PROVIDER==="capture") {
    if(!capture||!message.to.toLowerCase().endsWith(".test"))throw new MailDeliveryError("configuration");
    try {await capture(Object.freeze(message));} catch {throw new MailDeliveryError("unknown");}
    return {status:"captured"};
  }
  let response:Response;
  try {
    response=await transport("https://api.resend.com/emails",{
      method:"POST",redirect:"manual",signal:AbortSignal.timeout(8000),
      headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":key},
      body:request.body,
    });
  } catch {throw new MailDeliveryError("unknown");}
  if(response.status>=300&&response.status<400)throw new MailDeliveryError("configuration");
  if(!response.ok) {
    if(response.status===409) {
      // Inspect only the allowlisted machine category, never echo a provider
      // message/body. Payload mismatches cannot be repaired by retrying.
      const data=await response.json().catch(()=>null) as {name?:unknown}|null;
      throw new MailDeliveryError(data?.name==="invalid_idempotent_request"?"rejected":"retryable");
    }
    if(response.status===429||response.status>=500)throw new MailDeliveryError("retryable");
    if([401,403,404,405].includes(response.status))throw new MailDeliveryError("configuration");
    throw new MailDeliveryError("rejected");
  }
  const data=await response.json().catch(()=>null) as {id?:unknown}|null;
  if(!data||typeof data.id!=="string"||!data.id||data.id.length>200)throw new MailDeliveryError("unknown");
  return {status:"accepted",providerId:data.id};
}

/** Unversioned adapter primitive retained for callers/tests of transport policy. */
export async function deliverTransactional(env:MailEnvironment,input:TransactionalMessage,
  transport:typeof fetch=fetch,capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>):Promise<DeliveryResult> {
  if(configFor(env).MAIL_ENABLED!=="true")return {status:"disabled"};
  return deliverPreparedTransactional(env,input.idempotencyKey,
    prepareProviderRequest(env,input,"unversioned.v1"),transport,capture);
}

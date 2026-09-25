import { z } from "zod";
import type { Database } from "../preseason/repository.ts";
import { recordDeliveryEvent, type DeliveryEvent } from "./delivery-events.ts";

/**
 * The Resend webhook (P0.4 slice 4): `POST /api/webhooks/resend`.
 *
 * Resend signs every delivery the Svix way. The signed content is
 * `<svix-id>.<svix-timestamp>.<raw body>`, the key is the base64 part of the
 * `whsec_` secret, the algorithm is HMAC-SHA256, and `svix-signature` carries
 * one or more space-separated `v1,<base64>` signatures. So:
 *
 * - the signature is checked on the raw bytes, before anything parses them;
 * - a timestamp more than five minutes from our clock is refused, so a captured
 *   delivery cannot be replayed later;
 * - signatures are compared in constant time;
 * - an authentic delivery of the same event again (Resend retries for about a
 *   day, and the dashboard can replay) changes nothing, because each event is
 *   kept once under its `svix-id`.
 *
 * Answers: 200 for anything authentic, including events this code does not
 * read (so Resend does not retry them for a day); 401 for a bad signature or
 * timestamp; 413 over 256 KiB; 400 for a body that is not UTF-8; 503 while the
 * secret or the database is missing, or when storing fails (Resend retries).
 */

export const WEBHOOK_TOLERANCE_SECONDS=300;
export const MAX_WEBHOOK_BYTES=262_144;

export class WebhookSignatureError extends Error {
  constructor() { super("Webhook signature rejected"); this.name="WebhookSignatureError"; }
}

const EVENT_ID=/^[A-Za-z0-9_-]{1,128}$/;
const TIMESTAMP=/^\d{1,12}$/;

function fromBase64(value:string):Uint8Array|null {
  try {
    const binary=atob(value);
    const bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    return bytes;
  } catch { return null; }
}

/** Same length and same bytes, with no early exit. */
function equalBytes(a:Uint8Array,b:Uint8Array):boolean {
  if(a.length!==b.length)return false;
  let difference=0;
  for(let i=0;i<a.length;i++)difference|=a[i]^b[i];
  return difference===0;
}

/**
 * Verifies one delivery. Returns the event id and timestamp, or throws
 * WebhookSignatureError without saying which check failed.
 */
export async function verifyResendSignature(raw:string,
  headers:{id:string|null;timestamp:string|null;signature:string|null},secret:string,nowMs:number):
  Promise<{id:string;timestamp:number}> {
  const refuse=():never=>{ throw new WebhookSignatureError(); };
  if(!secret.startsWith("whsec_"))refuse();
  const key=fromBase64(secret.slice("whsec_".length));
  if(!key||key.length<16)refuse();
  const id=headers.id??"";
  const timestamp=headers.timestamp??"";
  if(!EVENT_ID.test(id)||!TIMESTAMP.test(timestamp))refuse();
  const seconds=Number(timestamp);
  if(Math.abs(nowMs/1000-seconds)>WEBHOOK_TOLERANCE_SECONDS)refuse();
  const cryptoKey=await crypto.subtle.importKey("raw",key as BufferSource,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const expected=new Uint8Array(await crypto.subtle.sign("HMAC",cryptoKey,
    new TextEncoder().encode(`${id}.${timestamp}.${raw}`)));
  let matched=false;
  // At most a handful are offered (one per active signing secret). Every one
  // is compared, so the time taken does not say which one matched.
  for(const offered of (headers.signature??"").split(" ").filter(Boolean).slice(0,8)) {
    const comma=offered.indexOf(",");
    if(comma<0||offered.slice(0,comma)!=="v1")continue;
    const bytes=fromBase64(offered.slice(comma+1));
    if(bytes&&equalBytes(bytes,expected))matched=true;
  }
  if(!matched)refuse();
  return {id,timestamp:seconds};
}

const eventSchema=z.object({
  type:z.string().min(1).max(64),
  created_at:z.string().max(64).optional(),
  data:z.object({
    email_id:z.string().min(1).max(200).optional(),
    bounce:z.object({type:z.string().max(64).optional(),subType:z.string().max(64).optional()}).passthrough().optional(),
  }).passthrough().optional(),
}).passthrough();

/**
 * Reads what this code uses from an authentic event, or null when the body is
 * not an event at all. Unknown types are fine: they are recorded and change
 * nothing.
 */
export function parseResendEvent(raw:string):DeliveryEvent|null {
  let json:unknown;
  try { json=JSON.parse(raw); } catch { return null; }
  const parsed=eventSchema.safeParse(json);
  if(!parsed.success)return null;
  const {type,created_at,data}=parsed.data;
  const occurredAt=created_at===undefined?Number.NaN:Date.parse(created_at);
  return {
    type,
    occurredAt:Number.isFinite(occurredAt)?occurredAt:null,
    providerMessageId:data?.email_id??null,
    bounce:data?.bounce?{type:data.bounce.type??null,subType:data.bounce.subType??null}:null,
  };
}

/** The body as text, or why not: over the limit, or not UTF-8. Never buffers more than the limit. */
async function readBody(request:Request):Promise<{text:string}|{error:"too_large"|"not_utf8"|"missing"}> {
  if(Number(request.headers.get("content-length")??0)>MAX_WEBHOOK_BYTES)return {error:"too_large"};
  const reader=request.body?.getReader();
  if(!reader)return {error:"missing"};
  const chunks:Uint8Array[]=[];
  let size=0;
  for(;;) {
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.length;
    if(size>MAX_WEBHOOK_BYTES) { await reader.cancel(); return {error:"too_large"}; }
    chunks.push(value);
  }
  const bytes=new Uint8Array(size);
  let offset=0;
  for(const chunk of chunks) { bytes.set(chunk,offset); offset+=chunk.length; }
  try { return {text:new TextDecoder("utf-8",{fatal:true}).decode(bytes)}; }
  catch { return {error:"not_utf8"}; }
}

export type WebhookDependencies={db?:Database;secret?:string;now:number};

export async function handleResendWebhook(request:Request,deps:WebhookDependencies):Promise<Response> {
  const reply=(body:Record<string,string>,status:number)=>
    Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
  if(!deps.secret||!deps.db)return reply({error:"webhook_unavailable"},503);
  const body=await readBody(request);
  if("error" in body)return body.error==="too_large"?reply({error:"payload_too_large"},413):reply({error:"bad_body"},400);
  let id:string;
  try {
    ({id}=await verifyResendSignature(body.text,{id:request.headers.get("svix-id"),
      timestamp:request.headers.get("svix-timestamp"),signature:request.headers.get("svix-signature")},
      deps.secret,deps.now));
  } catch { return reply({error:"invalid_signature"},401); }
  const event=parseResendEvent(body.text);
  // Authentic, but not an event this code can read: accepted, so Resend does
  // not keep retrying it for a day.
  if(!event)return reply({status:"ignored"},200);
  try {
    const outcome=await recordDeliveryEvent(deps.db,id,event,deps.now);
    return reply({status:outcome.status},200);
  } catch {
    console.error(JSON.stringify({event:"mail.webhook.store_failed"}));
    return reply({error:"storage_unavailable"},503);
  }
}

import type { Database } from "./repository.ts";
import type { CheckoutMode } from "../business/checkout.ts";
import { reconcileTestEvent, recordWebhook, stripeFor, verifyTestWebhook, type StripeReader } from "./stripe-test.ts";

/**
 * Stripe's webhook, for one mode. The test endpoint (/api/payments/stripe-test)
 * and the live one (/api/payments/stripe) are the same handler with different
 * secrets, so the live path is exactly the path the test suites and the
 * preview have exercised.
 *
 * Verified, then recorded, then reconciled: the order is brought up to what
 * Stripe holds now. A transient failure answers 503, so Stripe delivers the
 * event again; a disagreement is left to an operator and answered 200. An
 * event of the other mode never gets past the signature check.
 */
export type WebhookConfig={db:Database|null;mode:CheckoutMode;
  /** The endpoint's whsec_ signing secret. */
  signingSecret:string|null;
  /** The API key reconciliation reads Stripe's state with. */
  apiSecret:string|null};

export const MAX_WEBHOOK_BYTES=262144;
const reply=(message:string,status:number)=>Response.json({message},{status,headers:{"Cache-Control":"no-store"}});

export async function handleStripeWebhook(request:Request,config:WebhookConfig,now:()=>number=Date.now):Promise<Response> {
  const label=config.mode==="live"?"Payment":"Test";
  if(!config.signingSecret||!config.db)return reply(`${label} webhook is not configured`,503);
  if(Number(request.headers.get("content-length")??0)>MAX_WEBHOOK_BYTES)return reply("Payload too large",413);
  const reader=request.body?.getReader();if(!reader)return reply("Missing body",400);
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;
    if(size>MAX_WEBHOOK_BYTES){await reader.cancel();return reply("Payload too large",413);}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  let event;
  try {
    event=await verifyTestWebhook(new TextDecoder("utf-8",{fatal:true}).decode(bytes),request.headers.get("stripe-signature")??"",
      config.signingSecret,undefined,config.mode);
  } catch { return reply(`Invalid ${config.mode} event signature or mode`,400); }
  try { await recordWebhook(config.db,event,config.mode); }
  catch { console.error(JSON.stringify({event:"stripe_inbox_failed",mode:config.mode})); return reply("Event storage unavailable",503); }
  if(!config.apiSecret)return reply(`${label} event recorded; reconciliation is not configured`,503);
  try {
    const outcome=await reconcileTestEvent(config.db,stripeFor(config.apiSecret,config.mode) as unknown as StripeReader,event,now(),
      undefined,config.mode);
    return reply(outcome==="failed"?`${label} event recorded; an operator must reconcile it`:`${label} event ${outcome}`,200);
  } catch {
    console.error(JSON.stringify({event:"stripe_reconcile_failed",mode:config.mode}));
    return reply(`${label} event recorded; reconciliation will be retried`,503);
  }
}

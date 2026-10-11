import { env } from "cloudflare:workers";
import { reconcileTestEvent, recordWebhook, testStripe, verifyTestWebhook, type StripeReader } from "@/lib/preseason/stripe-test";
import { stripeTestSecret } from "@/lib/business/checkout-runtime";
import type { Database } from "@/lib/preseason/repository";
export const dynamic="force-dynamic";
const reply=(message:string,status:number)=>Response.json({message},{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request) {
  const config=env as {DB?:D1Database;STRIPE_TEST_WEBHOOK_SECRET?:string};
  if(!config.STRIPE_TEST_WEBHOOK_SECRET||!config.DB)return reply("Test webhook is not configured",503);
  if(Number(request.headers.get("content-length")??0)>262144)return reply("Payload too large",413);
  const reader=request.body?.getReader();if(!reader)return reply("Missing body",400);
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return reply("Payload too large",413);}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  let event;
  try {event=await verifyTestWebhook(new TextDecoder("utf-8",{fatal:true}).decode(bytes),request.headers.get("stripe-signature")??"",config.STRIPE_TEST_WEBHOOK_SECRET);}
  catch {return reply("Invalid test event signature or mode",400);}
  try {await recordWebhook(config.DB as unknown as Database,event);}
  catch {console.error("stripe_test_inbox_failed");return reply("Event storage unavailable",503);}
  // Recorded first, then reconciled: the order is brought up to what Stripe
  // holds now. A transient failure answers 503, so Stripe delivers the event
  // again; a disagreement is left to an operator and answered 200.
  const secret=stripeTestSecret();
  if(!secret)return reply("Test event recorded; reconciliation is not configured",503);
  try {
    const outcome=await reconcileTestEvent(config.DB as unknown as Database,testStripe(secret) as unknown as StripeReader,event,Date.now());
    return reply(outcome==="failed"?"Test event recorded; an operator must reconcile it":`Test event ${outcome}`,200);
  } catch {console.error("stripe_test_reconcile_failed");return reply("Test event recorded; reconciliation will be retried",503);}
}

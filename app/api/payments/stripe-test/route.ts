import { env } from "cloudflare:workers";
import { handleStripeWebhook } from "@/lib/preseason/stripe-webhook";
import { stripeTestSecret } from "@/lib/business/checkout-runtime";
import type { Database } from "@/lib/preseason/repository";
export const dynamic="force-dynamic";
/** Stripe's TEST environment webhook: the preview's endpoint. */
export async function POST(request:Request) {
  const config=env as {DB?:D1Database;STRIPE_TEST_WEBHOOK_SECRET?:string;CHECKOUT_MODE?:string};
  // Preview and production are one Worker with the same secrets: on a live
  // deployment test events are not ours to record (review of #162, finding 4).
  if(config.CHECKOUT_MODE!=="test")return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  return handleStripeWebhook(request,{db:(config.DB as unknown as Database)??null,mode:"test",
    signingSecret:config.STRIPE_TEST_WEBHOOK_SECRET??null,apiSecret:stripeTestSecret()});
}

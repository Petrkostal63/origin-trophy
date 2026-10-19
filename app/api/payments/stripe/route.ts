import { env } from "cloudflare:workers";
import { handleStripeWebhook } from "@/lib/preseason/stripe-webhook";
import { stripeLiveSecret } from "@/lib/business/checkout-runtime";
import type { Database } from "@/lib/preseason/repository";
export const dynamic="force-dynamic";
/**
 * Stripe's LIVE webhook: real payments, refunds and disputes. It works whether
 * or not new checkouts may open, because a refund or a chargeback of money
 * already taken must still remove its ranking credit.
 */
export async function POST(request:Request) {
  const config=env as {DB?:D1Database;STRIPE_LIVE_WEBHOOK_SECRET?:string};
  return handleStripeWebhook(request,{db:(config.DB as unknown as Database)??null,mode:"live",
    signingSecret:config.STRIPE_LIVE_WEBHOOK_SECRET??null,apiSecret:stripeLiveSecret()});
}

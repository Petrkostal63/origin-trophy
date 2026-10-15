import { env } from "cloudflare:workers";
import { createTestCheckout } from "../preseason/stripe-test.ts";
import type { CheckoutProvider } from "./checkout.ts";

/**
 * The payment provider for this deployment, or null when its test credentials
 * are not configured - then no checkout can open, and the page says so.
 *
 * Only Stripe's TEST secret is read: `createTestCheckout` refuses anything that
 * is not an `sk_test_` key, so a live key set by mistake opens nothing. The
 * secret lives in the platform's secret store and never reaches the browser.
 * The origin the provider returns to is the configured application origin,
 * never the request's Host header.
 */
export function stripeTestSecret():string|null {
  // Test checkout belongs to the preview alone (deploy/cloudflare.preview.json
  // sets CHECKOUT_MODE=test). Production carries the same Worker secrets, so
  // without this a public visitor could be offered a test-card payment.
  if((env as {CHECKOUT_MODE?:string}).CHECKOUT_MODE!=="test")return null;
  const secret=(env as {STRIPE_TEST_SECRET_KEY?:string}).STRIPE_TEST_SECRET_KEY;
  return typeof secret==="string"&&secret.startsWith("sk_test_")?secret:null;
}

export function checkoutProvider(appOrigin:string):CheckoutProvider|null {
  const secret=stripeTestSecret();
  if(!secret)return null;
  // The provider returns to an HTTPS origin only; checked here, before any
  // order is written, rather than after.
  let origin:URL;
  try { origin=new URL(appOrigin); } catch { return null; }
  if(origin.protocol!=="https:"||origin.username||origin.password||origin.pathname!=="/")return null;
  return {create:order=>createTestCheckout(secret,order,appOrigin)};
}

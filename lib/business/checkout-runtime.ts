import { env } from "cloudflare:workers";
import { createTestCheckout, keyFitsMode } from "../preseason/stripe-test.ts";
import { checkoutSecretFor, deploymentModeOf, type CheckoutMode, type CheckoutProvider } from "./checkout.ts";
import { BUSINESS_PAYMENT_TERMS_FINAL } from "./payment-terms.ts";

/**
 * The payment provider for this deployment, or null - then no checkout can
 * open, and the page says so.
 *
 * Two kinds of deployment, and the descriptor's CHECKOUT_MODE decides which:
 *
 * - the preview ("test"): Stripe's test environment, the STRIPE_TEST_SECRET_KEY
 *   secret, an sk_test_ key only;
 * - everything else: real money, the STRIPE_LIVE_SECRET_KEY secret, an
 *   sk_live_/rk_live_ key only - and only when the descriptor says "live" in
 *   so many words AND the payment terms are final. Taking real money under
 *   draft terms is refused here rather than remembered elsewhere
 *   (lib/business/payment-terms.ts).
 *
 * A key of the wrong mode opens nothing, so a test key set on production, or
 * a live one on the preview, fails closed. The secrets live in the platform's
 * secret store and never reach the browser. The origin the provider returns to
 * is the configured application origin, never the request's Host header.
 */
type PaymentEnv={CHECKOUT_MODE?:string;STRIPE_TEST_SECRET_KEY?:string;STRIPE_LIVE_SECRET_KEY?:string};

/** Which money this deployment handles (reads follow it even with no checkout open). */
export const deploymentMode=():CheckoutMode=>deploymentModeOf(env as PaymentEnv);

/** The test secret, on the preview only. */
export function stripeTestSecret():string|null {
  const config=env as PaymentEnv;
  // Test checkout belongs to the preview alone (deploy/cloudflare.preview.json
  // sets CHECKOUT_MODE=test). Production carries the same Worker secrets, so
  // without this a public visitor could be offered a test-card payment.
  if(config.CHECKOUT_MODE!=="test")return null;
  const secret=config.STRIPE_TEST_SECRET_KEY;
  return typeof secret==="string"&&keyFitsMode(secret,"test")?secret:null;
}

/**
 * The live secret, for reading Stripe's state of payments already taken -
 * refunds and disputes keep arriving after checkout is closed, so this does
 * not depend on whether new checkouts may open, only on the deployment being
 * a live one.
 */
export function stripeLiveSecret():string|null {
  const config=env as PaymentEnv;
  // "live" exactly, as for new checkouts: a dropped variable must not start
  // reconciling real money (independent review of #162, finding 5).
  if(config.CHECKOUT_MODE!=="live")return null;
  const secret=config.STRIPE_LIVE_SECRET_KEY;
  return typeof secret==="string"&&keyFitsMode(secret,"live")?secret:null;
}

export function checkoutProvider(appOrigin:string):CheckoutProvider|null {
  const mode=deploymentMode();
  const secret=checkoutSecretFor(mode,env as PaymentEnv,BUSINESS_PAYMENT_TERMS_FINAL,
    {test:stripeTestSecret(),live:stripeLiveSecret()});
  if(!secret)return null;
  // The provider returns to an HTTPS origin only; checked here, before any
  // order is written, rather than after.
  let origin:URL;
  try { origin=new URL(appOrigin); } catch { return null; }
  if(origin.protocol!=="https:"||origin.username||origin.password||origin.pathname!=="/")return null;
  return {mode,create:order=>{
    if(order.mode!==mode)return Promise.reject(new Error("Order of the other mode"));
    return createTestCheckout(secret,order,appOrigin);
  }};
}

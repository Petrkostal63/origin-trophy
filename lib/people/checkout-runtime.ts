import { createTestCheckout } from "../preseason/stripe-test.ts";
import { checkoutSecretFor } from "../business/checkout.ts";
import { deploymentMode, stripeLiveSecret, stripeTestSecret } from "../business/checkout-runtime.ts";
import { env } from "cloudflare:workers";
import { PERSON_PAYMENT_TERMS_FINAL } from "./payment-terms.ts";
import type { PersonCheckoutProvider } from "./checkout.ts";

/**
 * The provider for People checkout: the same Stripe account and mode rules as
 * company checkout, but real money opens only once the People payment terms
 * are final (lib/people/payment-terms.ts). Until then only the preview's test
 * environment can open a checkout.
 */
export function personCheckoutProvider(appOrigin:string):PersonCheckoutProvider|null {
  const mode=deploymentMode();
  const secret=checkoutSecretFor(mode,env as {CHECKOUT_MODE?:string},PERSON_PAYMENT_TERMS_FINAL,
    {test:stripeTestSecret(),live:stripeLiveSecret()});
  if(!secret)return null;
  let origin:URL;
  try { origin=new URL(appOrigin); } catch { return null; }
  if(origin.protocol!=="https:"||origin.username||origin.password||origin.pathname!=="/")return null;
  return {mode,create:order=>{
    if(order.mode!==mode)return Promise.reject(new Error("Order of the other mode"));
    return createTestCheckout(secret,order,appOrigin);
  }};
}

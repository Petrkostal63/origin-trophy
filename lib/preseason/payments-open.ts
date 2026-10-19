import { BUSINESS_PAYMENT_TERMS_FINAL } from "../business/payment-terms.ts";

/**
 * Whether a public page may show a price as an offer to buy. Not a switch
 * someone can flip: it is false while the payment terms are a draft, because
 * no real money may be taken under them (lib/business/checkout-runtime.ts
 * refuses a live checkout until they are final).
 *
 * It is deliberately not tied to the live keys being present: those are set
 * by the founder before the terms are published, so by the time this turns
 * true a checkout can open. If they were missing, the checkout endpoint says
 * so plainly rather than charging anything.
 */
export const paymentsOpen=BUSINESS_PAYMENT_TERMS_FINAL;

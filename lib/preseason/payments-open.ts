import { PAYMENT_PLATFORM_GAPS } from "../business/payment-step.ts";

/**
 * Whether visitors can actually pay yet. It is derived from the platform's own
 * list of missing payment pieces rather than a switch someone can flip: while
 * checkout or the payment terms are missing, no page may show a price as an
 * offer to buy.
 */
export const paymentsOpen=(PAYMENT_PLATFORM_GAPS as readonly string[]).length===0;

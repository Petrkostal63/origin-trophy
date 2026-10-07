/**
 * The payment terms a company accepts before a checkout.
 *
 * A DRAFT, written from the master plan's rules for counsel to review, and used
 * for test-mode payments only. `BUSINESS_PAYMENT_TERMS_FINAL` stays false until
 * a founder-approved, counsel-reviewed version replaces this one, and live mode
 * must not be enabled before it is true. Today live payments are refused
 * independently: only an `sk_test_` key opens a checkout (lib/business/
 * checkout-runtime.ts, lib/preseason/stripe-test.ts), and the screen
 * says that these are draft terms for test payments.
 *
 * English only, like the rest of the Business onboarding flow: legal wording is
 * not machine-translated into nineteen languages without a native reviewer.
 */
export const BUSINESS_PAYMENT_TERMS_VERSION="2026-10-05-draft";
export const BUSINESS_PAYMENT_TERMS_FINAL=false;

export const BUSINESS_PAYMENT_TERMS_STATEMENT=
  "I have read the payment terms and I am authorised to pay on behalf of this company.";

export const BUSINESS_PAYMENT_TERMS={
  summary:[
    "You are paying for sponsored visibility on the Origin Trophy board: a higher confirmed support total gives a higher sponsored position. It is not an award, a quality rating or a result in any future Games, and no Games result or trophy can be bought.",
    "Your place appears only after our payment provider confirms the payment. Coming back to this site after paying is not a confirmation.",
    "You choose the amount, at least the minimum shown for your entry tier. Prices are in euro, and the whole amount counts as support for your company's position.",
    "If a payment is refunded or reversed, for example by a chargeback, the support it gave is removed and the board is recalculated.",
    "The first ten companies whose payments are confirmed keep a permanent Founding Ten badge. It marks the order in which they joined and gives no extra ranking credit.",
    "These terms are a draft for legal review and apply to test payments only. No live payment is taken until the final terms are published.",
  ],
} as const;

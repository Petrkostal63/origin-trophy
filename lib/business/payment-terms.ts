/**
 * The payment terms a company accepts before a checkout.
 *
 * The version proposed for real payments (2026-10-19): the draft's rules, plus
 * who sells, the invoice and VAT position, and the refund policy they rest on.
 * `BUSINESS_PAYMENT_TERMS_FINAL` turns true only on the founder's written
 * approval of this text - recorded in the pull request that flips it - and a
 * live checkout cannot open before it is true (lib/business/checkout.ts
 * checkoutSecretFor). Counsel's review is recommended to the founder; whether
 * to wait for it is the founder's decision, not this file's.
 *
 * English only, like the rest of the Business onboarding flow: legal wording is
 * not machine-translated into nineteen languages without a native reviewer.
 * The policies it points to exist in Czech, which prevails, and English.
 */
export const BUSINESS_PAYMENT_TERMS_VERSION="2026-10-19";
export const BUSINESS_PAYMENT_TERMS_FINAL=false;

export const BUSINESS_PAYMENT_TERMS_STATEMENT=
  "I have read the payment terms and I am authorised to pay on behalf of this company.";

export const BUSINESS_PAYMENT_TERMS={
  summary:[
    "You are buying from Petr Košťál, a sole trader, company ID 09724184, Kněžská 28, 580 01 Šlapanov, Czech Republic, who operates Origin Trophy.",
    "You are paying for sponsored visibility on the Origin Trophy board: a higher confirmed support total gives a higher sponsored position. It is not an award, a quality rating or a result in any future Games, and no Games result or trophy can be bought.",
    "Your place appears only after our payment provider confirms the payment. Coming back to this site after paying is not a confirmation.",
    "You choose the amount, at least the minimum shown for your entry tier. Prices are in euro, and the whole amount counts as support for your company's position.",
    "If you choose to pay in another currency at checkout, our payment provider converts the price and charges its own conversion fee of about 2 to 4 percent; the order and the invoice stay in euro. Paying in euro avoids that fee.",
    "You receive an invoice by e-mail after paying. The seller is not registered for VAT in Czechia; a business customer elsewhere in the EU accounts for VAT itself under the reverse charge. Enter your company's VAT ID at checkout if it has one.",
    "This is a purchase by a business, so the 14-day withdrawal right of consumers does not apply. A payment made by mistake or twice, or one affected by our own error, is refunded in full; see the refund policy.",
    "If a payment is refunded or reversed, for example by a chargeback, the support it gave is removed and the board is recalculated. While a bank dispute is open, that support does not count.",
    "The first ten companies whose payments are confirmed keep a permanent Founding Ten badge. It marks the order in which they joined and gives no extra ranking credit.",
    "The commercial terms and the refund policy at origintrophy.com/policies also apply. Their Czech version prevails.",
  ],
} as const;

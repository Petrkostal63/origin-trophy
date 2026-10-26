/**
 * The payment terms a company accepts before a checkout.
 *
 * Final-candidate text (2026-10-25, v3: broader liability with a per-payment
 * cap, force majeure, content, dispute and final provisions at the founder's request), written to match what the code enforces:
 * entry tiers (lib/preseason/rules.ts launchPricing), the business top-up
 * minimum (BUSINESS_TOPUP_MINIMUM_MINOR), the daily top-up cap
 * (lib/business/topup-cap.ts), the refund policy (lib/legal/policies.ts) and
 * the founding place removed on a full refund or lost dispute
 * (lib/preseason/reconcile.ts). `BUSINESS_PAYMENT_TERMS_FINAL` stays false
 * until the founder approves this version; live mode must not be enabled
 * before it is true. Until then only an `sk_test_` key opens a checkout
 * (lib/business/checkout-runtime.ts, lib/preseason/stripe-test.ts), and the
 * payment step declares that the terms are not final.
 *
 * English only, like the rest of the Business onboarding flow: legal wording is
 * not machine-translated into nineteen languages without a native reviewer.
 * Any change to the text below needs a new version id: an accepted version is
 * recorded per order.
 */
export const BUSINESS_PAYMENT_TERMS_VERSION="2026-10-26-v5";
export const BUSINESS_PAYMENT_TERMS_FINAL=false;

export const BUSINESS_PAYMENT_TERMS_STATEMENT=
  "I have read the payment terms and I am authorised to pay on behalf of this company.";

export const BUSINESS_PAYMENT_TERMS={
  summary:[
    "Parties. These terms are between Petr Košťál, sole trader, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Czech Republic, operator of Origin Trophy (\"we\"), and the company on whose behalf you pay (\"the company\"). Origin Trophy is a business-to-business service: you confirm that you act for the company in the course of its business, not as a consumer.",
    "Service. You pay for sponsored visibility on the Origin Trophy board: a higher confirmed support total gives a higher sponsored position. It is commercial visibility, not an award, a quality rating or a result in any future Games, and no Games result or trophy can be bought. Positions follow the published pre-season rules.",
    "Price. The entry price depends on the order of confirmed entry: €25 for the 1st to 10th company, €50 for the 11th to 100th, €100 from the 101st. You may pay more than the minimum shown, and later top up with at least €10, at most three top-ups in 24 hours. The whole amount paid, excluding any VAT, counts as support for the company's position.",
    "Taxes and invoice. Prices are in euro. We are not registered as a VAT payer in the Czech Republic, so no Czech VAT is added. For a company in another EU country the service is subject to the reverse charge: the company accounts for VAT in its own country. For a company outside the EU, no Czech VAT applies. Each confirmed payment receives an electronic invoice.",
    "Payment and start of service. Payment is processed by Stripe. Your place appears only after Stripe confirms the payment; coming back to this site after paying is not a confirmation. The service starts immediately after confirmation, and as a business purchase there is no 14-day consumer withdrawal period.",
    "Refunds. A payment made by mistake or twice is refunded in full if you write to office@origintrophy.com within 14 days, and an error on our side is refunded in full. Any other request is considered individually. Refunds go back through Stripe.",
    "Refunds, chargebacks and the board. A refunded or charged-back amount is removed from support and the board is recalculated. If the entry payment is refunded in full or a dispute is lost, the company leaves the board and loses its place among the first entries, including the Founding Ten badge; it may enter again.",
    "Founding Ten. The first ten companies whose entry is confirmed receive a Founding Ten badge. It marks the order of entry, gives no ranking credit and stays while the entry stands.",
    "Liability. We provide the board as published and promise no commercial result from visibility, such as customers, sales or reach. As far as the law allows: our liability for a claim is limited to the amount of the payment the claim relates to; we are not liable for lost profit, lost business or other indirect loss; and we are not liable for outages or errors of services we do not control, such as Stripe, the company's bank or the internet. This does not limit liability that the law does not allow to be limited, in particular for intent or gross negligence.",
    "Force majeure. Neither party is liable for a delay or failure caused by events outside its reasonable control, such as natural disasters, war, power or network failures, or acts of authorities. Our obligations resume when the event ends.",
    "The company's content. The company is responsible for the name, logo, texts and links it submits and confirms that it may use them. If a third party claims that this content infringes its rights, the company bears the costs of that claim, and we may hide the content until it is resolved.",
    "Changes. We may change these terms for future payments and announce a change on the site in advance. A change never applies retroactively: each confirmed payment is governed by the version accepted with it.",
    "Law and disputes. These terms and every payment under them are governed by Czech law, in particular the Civil Code (Act No. 89/2012 Coll.), excluding the UN Convention on Contracts for the International Sale of Goods and conflict-of-law rules. Please first write to office@origintrophy.com; we answer within 30 days. A dispute that is not settled is decided by the court of the Czech Republic competent for our place of business.",
    "Final provisions. If a provision is invalid, the rest remains valid and the invalid one is replaced by a valid one closest to its purpose. These terms, together with the published pre-season rules, refund policy and privacy policy, are the whole agreement on payments. For a company outside the Czech Republic the English text of all documents forming this agreement prevails. For a Czech company the Czech text of the published policies prevails, and these payment terms, published in English only, apply in English. Any other translation is for information only.",
    "Contact. Questions, refunds and complaints: office@origintrophy.com.",
  ],
} as const;

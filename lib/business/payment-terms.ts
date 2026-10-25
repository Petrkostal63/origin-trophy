/**
 * The payment terms a company accepts before a checkout.
 *
 * The version proposed for real payments (2026-10-20): the draft's rules, plus
 * who sells, the invoice and VAT position, the refund rules, the contract terms
 * in the commercial disclosure, and the fixes from an AI legal review of
 * 2026-10-19 (not a licensed advocate's opinion). `BUSINESS_PAYMENT_TERMS_FINAL`
 * turns true only on the founder's written approval of this text - recorded in
 * the pull request that flips it - and a live checkout cannot open before it is
 * true (lib/business/checkout.ts checkoutSecretFor). Counsel's review is
 * recommended to the founder; whether to wait for it is the founder's decision,
 * not this file's.
 *
 * English only, like the rest of the Business onboarding flow: legal wording is
 * not machine-translated into nineteen languages without a native reviewer.
 * The policies it points to exist in Czech, which prevails, and English.
 */
export const BUSINESS_PAYMENT_TERMS_VERSION="2026-10-20";
/*
 * Founder approval, 20 October 2026, in chat: "jestli platební podmínky prošly
 * přes právníka, tak je schval, ale vždy to musí být výhodné pro nás". The AI
 * legal review returned "lze schválit" after two fixes in the operator's
 * favour, both applied (version 2026-10-20). It stays false until the live
 * Stripe key is set and the founder's Stripe identity check is complete:
 * turning it on also turns on every public offer to buy (payments-open.ts).
 */
export const BUSINESS_PAYMENT_TERMS_FINAL=false;

/**
 * What the company confirms by ticking the box: acceptance, not only reading,
 * of every document the contract consists of, the payer's authority, and that
 * the company buys for its business - on which excluding the consumer
 * withdrawal right rests.
 */
export const BUSINESS_PAYMENT_TERMS_STATEMENT=
  "I accept these payment terms, the commercial disclosure, the pre-season rules and the refund policy. I am authorised to pay on behalf of this company, and it is buying for its business.";

export const BUSINESS_PAYMENT_TERMS={
  summary:[
    "You are buying from Petr Košťál, a sole trader registered in the Czech Trade Register (Municipal Office of Havlíčkův Brod), company ID (IČO) 09724184, Kněžská 28, 580 01 Šlapanov, Czech Republic, office@origintrophy.com, who operates Origin Trophy.",
    "You are paying for sponsored visibility on the Origin Trophy board: a higher confirmed support total gives a higher sponsored position. It is not an award, a quality rating or a result in any future Games, and no Games result or trophy can be bought.",
    "Your place appears only after our payment provider confirms the payment. Coming back to this site after paying is not a confirmation.",
    "You choose the amount, at least the minimum shown for your entry tier. Prices are in euro, and the whole amount counts as support for your company's position.",
    "Each payment secures your display for 183 days from its confirmation, unless we remove the company under the contract terms (for example for untrue details). If we end the board earlier, we refund the unused days of that period pro rata. After 183 days you stay on the board while it runs, without a refund right.",
    "If you choose to pay in another currency at checkout, our payment provider converts the price and charges its own conversion fee of about 2 to 4 percent; the exact rate and fee are shown at checkout before you pay. The order and the invoice stay in euro. Paying in euro avoids that fee.",
    "You receive an invoice by e-mail after paying. The seller is not registered for VAT in Czechia; a business customer elsewhere in the EU accounts for VAT itself under the reverse charge. Enter your company's VAT ID at checkout if it has one.",
    "This is a purchase by a business, so the 14-day withdrawal right of consumers does not apply. If you are in fact a consumer, you may withdraw within 14 days and receive a full refund. A payment made by mistake or twice is refunded in full if you tell us within 14 days. If your company does not appear on the board at all after a confirmed payment and we cannot fix it, we refund that payment in full. Other errors are handled under the contract terms (correction or extension); see the refund policy.",
    "If a payment is refunded or reversed, for example by a chargeback, the support it gave is removed and the board is recalculated. While a bank dispute is open, that support does not count, but a founding place is kept until the dispute is decided. If the dispute is lost by us, the support is removed for good and the company can pay again only after we approve it.",
    "The first ten companies whose entry payments are confirmed receive a Founding Ten badge. It stays for as long as Origin Trophy runs the board, unless the entry payment is refunded in full or a bank dispute about it is lost; the place then passes to the next company. It marks the order of entry and gives no ranking credit.",
    "The commercial disclosure (including the contract terms: Czech law, Czech courts, limited liability and a one-year limitation period), the pre-season rules and the refund policy at origintrophy.com/policies form part of this contract. If they conflict, these payment terms prevail. Where a policy exists in Czech and English, the Czech version prevails.",
  ],
} as const;

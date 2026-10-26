import { flows, type FlowMessages } from "@/lib/i18n/flows-en";
import type { PaymentStepView } from "@/lib/business/payment-step";
import type { TopupQuote } from "@/lib/business/topup";
import { BUSINESS_PAYMENT_TERMS_VERSION, paymentTermsFor } from "@/lib/business/payment-terms";
import { TopupForm } from "./topup-form";
import { checkoutTime } from "./checkout-form";
import type { PaymentReturn } from "./payment-step-panel";

/** How many new top-ups the daily cap still allows today, as the server counted them. */
export const leftToday=(left:number,t:FlowMessages=flows):string=>left<=0?t.topupLeftNone:left===1?t.topupLeftOne:t.topupLeftMany.replace("{n}",String(left));

/**
 * The company's top-up section. It renders a decision the SERVER made: the
 * form appears only when the company's step is unlocked, this member may pay,
 * the site can open a checkout and the server quoted top-up terms; everything
 * else is said plainly. `null` for the quote means the server did not answer,
 * which is said as that - never as "no entry" or "closed".
 *
 * Rendered only for a company whose step is unlocked; before the entry is
 * confirmed it says there is nothing to add to yet.
 */
export function TopupPanel({companyId,payment,quote,returned=null,messages=flows,pass=null,czech=false}:
  {companyId:string|null;payment:PaymentStepView|null;quote:TopupQuote|null;returned?:PaymentReturn;messages?:FlowMessages;
  pass?:{rank:number;minor:number}|null;
  /** Shows the Czech payment terms (they prevail for a Czech company). */
  czech?:boolean}) {
  const t=messages;
  if(!companyId||!payment?.unlocked)return null;
  const payable=payment.roleMayPay&&payment.checkoutAvailable&&quote?.status==="quotable";
  const hasTopup=quote?.status==="quotable"&&quote.pending!==null||quote?.status==="settling";
  return <section className="flow-panel">
    <h2>{t.topupTitle}</h2>
    {quote===null&&<p className="flow-note" role="status">{t.topupUnavailable}</p>}
    {quote?.status==="no_entry"&&<p className="flow-note">{t.topupNoEntry}</p>}
    {quote?.status==="topups_disabled"&&<p className="flow-note">{t.topupDisabled}</p>}
    {quote?.status==="campaign_closed"&&<p className="flow-note">{t.topupClosed}</p>}
    {quote?.status==="reentry_needs_approval"&&<p className="flow-message flow-warn" role="status">{t.checkoutErrorReentry}</p>}
    {quote?.status==="dispute_open"&&<p className="flow-message flow-warn" role="status">{t.topupDisputeOpen}</p>}
    {quote?.status==="topup_daily_cap"&&<p className="flow-message flow-warn" role="status">{t.topupDailyCap}</p>}
    {quote?.status==="pricing_missing"&&<p className="flow-note">{t.topupPricingMissing}</p>}
    {quote?.status==="settling"&&<p className="flow-note" role="status">{t.topupSettling} {checkoutTime(quote.until)}.</p>}
    {quote&&quote.status!=="no_entry"&&quote.status!=="topups_disabled"&&quote.status!=="campaign_closed"&&quote.status!=="pricing_missing"&&quote.status!=="dispute_open"&&quote.status!=="topup_daily_cap"&&quote.status!=="reentry_needs_approval"
      &&<p className="flow-note">{t.topupIntro}</p>}
    {quote?.status==="quotable"&&<p className="flow-note" role="status">{leftToday(quote.dailyLeft,t)}</p>}
    {returned==="processing"&&hasTopup&&<p className="flow-message flow-success" role="status">{t.topupProcessing}</p>}
    {returned==="cancelled"&&quote?.status==="quotable"&&quote.pending&&<p className="flow-message" role="status">{t.topupCancelled}</p>}
    {quote?.status==="quotable"&&!payment.roleMayPay&&<p className="flow-note">{t.topupViewerOnly}</p>}
    {quote?.status==="quotable"&&payment.roleMayPay&&!payment.checkoutAvailable&&<p className="flow-note">{t.checkoutErrorUnavailable}</p>}
    {payable&&quote.status==="quotable"&&<TopupForm companyId={companyId} quote={quote} messages={t} pass={pass}
      terms={{version:BUSINESS_PAYMENT_TERMS_VERSION,...paymentTermsFor(czech)}}/>}
  </section>;
}

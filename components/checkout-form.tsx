"use client";
import { useState, type FormEvent } from "react";
import { apiPost } from "@/lib/client/api";
import { flows, type FlowMessages } from "@/lib/i18n/flows-en";
import type { EntryQuote } from "@/lib/business/checkout";
import { euroToMinor, formatEuro } from "@/lib/money";

type Quotable=Extract<EntryQuote,{status:"quotable"}>;

const errorsFor=(t:FlowMessages):Record<string,string>=>({
  amount_below_minimum:t.checkoutErrorBelowMinimum,amount_too_large:t.checkoutErrorTooLarge,
  terms_required:t.checkoutErrorTerms,terms_version_stale:t.checkoutErrorStale,
  quote_changed:t.checkoutErrorQuoteChanged,provider_unavailable:t.checkoutErrorProvider,
  checkout_unavailable:t.checkoutErrorUnavailable,forbidden:t.checkoutErrorForbidden,
  entered:t.checkoutErrorEntered,campaign_closed:t.checkoutClosed,pricing_missing:t.checkoutPricingMissing,
  rate_limited:t.checkoutErrorRateLimited,too_many_attempts:t.checkoutErrorTooMany,payment_settling:t.checkoutErrorSettling,
  reentry_needs_approval:t.checkoutErrorReentry,
});
/** One time for server and browser alike, so the page hydrates as it rendered. */
export const checkoutTime=(at:number)=>new Intl.DateTimeFormat("en",{hour:"2-digit",minute:"2-digit",timeZone:"UTC",timeZoneName:"short"}).format(at);

const tierNamesFor=(t:FlowMessages):Record<string,string>=>({"founding-ten":t.checkoutTierFoundingTen,"early-founders":t.checkoutTierEarlyFounders,
  standard:t.checkoutTierStandard});

/**
 * The entry checkout: the tier and its minimum as the server quoted them, the
 * amount, the payment terms, and one button to the provider's secure page.
 * The browser decides nothing: the server checks the amount, the terms and who
 * may pay again, and only an address it returns is followed.
 */
export function CheckoutForm({companyId,quote,terms,messages=flows}:{companyId:string;quote:Quotable;
  terms:{version:string;statement:string;summary:readonly string[]};messages?:FlowMessages}) {
  const t=messages;
  const errors=errorsFor(t),tierNames=tierNamesFor(t);
  const [current,setCurrent]=useState(quote);
  const [amount,setAmount]=useState(String(quote.minimumMinor/100));
  const [accepted,setAccepted]=useState(false);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const resume=current.pending!==null;

  async function submit(event:FormEvent) {
    event.preventDefault();
    setError(null);
    const minor=resume?current.pending!.amountMinor:euroToMinor(amount);
    if(minor===null){ setError(t.checkoutErrorAmount); return; }
    if(!accepted){ setError(t.checkoutErrorTerms); return; }
    setWorking(true);
    const result=await apiPost<{url?:string}>("/api/business/checkout",
      {companyId,amountMinor:minor,termsAccepted:true,termsVersion:terms.version});
    if(result.ok&&typeof result.data.url==="string"&&result.data.url.startsWith("https://")){
      location.assign(result.data.url);
      return;
    }
    setWorking(false);
    if(!result.ok){
      const quoted=(result.data as {quote?:EntryQuote}|undefined)?.quote;
      if(quoted?.status==="quotable"){ setCurrent(quoted); if(!quoted.pending)setAmount(String(quoted.minimumMinor/100)); }
      setError(errors[result.error]??t.checkoutErrorGeneric);
    } else setError(t.checkoutErrorGeneric);
  }

  return <form className="checkout-form" onSubmit={submit} noValidate>
    <h3 className="flow-subhead">{t.checkoutTitle}</h3>
    <dl className="checkout-quote">
      <div><dt>{tierNames[current.pricingTierId]??current.pricingTierId}</dt><dd>{t.checkoutMinimum}: <strong>{formatEuro(current.minimumMinor)}</strong></dd></div>
      <div><dt>{t.checkoutFoundingOpen}</dt><dd><strong>{current.foundingPlacesOpen}</strong></dd></div>
    </dl>
    {resume
      ?<p className="flow-note" role="status">{t.checkoutResume} {checkoutTime(current.pending!.expiresAt)}: <strong>{formatEuro(current.pending!.amountMinor)}</strong></p>
      :<label className="flow-field">
        <span>{t.checkoutAmountLabel}</span>
        <input inputMode="decimal" autoComplete="off" value={amount} onChange={event=>setAmount(event.target.value)}
          aria-describedby="checkout-amount-hint" required/>
        <small id="checkout-amount-hint">{t.checkoutAmountHint}</small>
      </label>}
    <h4 className="flow-subhead">{t.checkoutTermsTitle}</h4>
    <ul className="flow-list">{terms.summary.map(line=><li key={line}>{line}</li>)}</ul>
    <label className="flow-check">
      <input type="checkbox" checked={accepted} onChange={event=>setAccepted(event.target.checked)}/>
      <span>{terms.statement}</span>
    </label>
    {error&&<p className="flow-message flow-error" role="alert">{error}</p>}
    <button className="flow-primary" type="submit" disabled={working} aria-busy={working}>
      {working?t.checkoutWorking:resume?t.checkoutResumeCta:t.checkoutPay}
    </button>
    <p className="flow-note">{t.checkoutMethods}</p>
  </form>;
}

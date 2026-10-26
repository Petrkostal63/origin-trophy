"use client";
import { useEffect, useState, type FormEvent } from "react";
import { apiPost } from "@/lib/client/api";
import { flows, type FlowMessages } from "@/lib/i18n/flows-en";
import type { TopupQuote } from "@/lib/business/topup";
import type { ProvisionalRankEffect } from "@/lib/preseason/rules";
import { BUSINESS_TOPUP_PRESETS_MINOR, BUSINESS_TOPUP_SUGGESTED_MINOR } from "@/lib/business/topup-presets";
import { euroToMinor, formatEuro } from "@/lib/money";
import { checkoutTime } from "./checkout-form";

type Quotable=Extract<TopupQuote,{status:"quotable"}>;

const errorsFor=(t:FlowMessages):Record<string,string>=>({
  amount_below_minimum:t.topupErrorBelowMinimum,amount_too_large:t.checkoutErrorTooLarge,
  terms_required:t.checkoutErrorTerms,terms_version_stale:t.checkoutErrorStale,
  quote_changed:t.topupErrorQuoteChanged,provider_unavailable:t.checkoutErrorProvider,
  checkout_unavailable:t.checkoutErrorUnavailable,forbidden:t.checkoutErrorForbidden,
  no_entry:t.topupErrorNoEntry,topups_disabled:t.topupErrorDisabled,campaign_closed:t.topupClosed,
  pricing_missing:t.topupPricingMissing,rate_limited:t.checkoutErrorRateLimited,
  too_many_attempts:t.topupErrorTooMany,payment_settling:t.checkoutErrorSettling,
  dispute_open:t.topupErrorDisputeOpen,topup_daily_cap:t.topupErrorDailyCap,reentry_needs_approval:t.checkoutErrorReentry,
});

/**
 * The one-click amounts: 25 / 50 / 100 / 250 EUR, never below the SERVER's
 * minimum (a raised minimum drops the presets under it), and the suggested one
 * (EUR 50) is preselected - or, when the minimum is above it, the smallest
 * preset that is allowed, or else the minimum itself. Presentation only: the
 * server validates the amount whatever is chosen here.
 */
export function topupPresets(minimumMinor:number):{presets:number[];suggested:number|null;initialMinor:number} {
  const presets=BUSINESS_TOPUP_PRESETS_MINOR.filter(preset=>preset>=minimumMinor);
  const suggested=presets.includes(BUSINESS_TOPUP_SUGGESTED_MINOR)?BUSINESS_TOPUP_SUGGESTED_MINOR:null;
  return {presets,suggested,initialMinor:suggested??presets[0]??minimumMinor};
}

/**
 * What the form shows after the server refused a top-up. A refusal that carries
 * a quote replaces the form's terms; when that quote holds an open top-up of
 * ANOTHER amount than the one typed (a stale tab, a second member), the form
 * flips to that top-up's own amount and says so, rather than leaving the typed
 * amount on screen as if it would be charged. Continuing is then explicit.
 */
export function refusalView(error:string,quoted:TopupQuote|undefined,typed:string,t:FlowMessages=flows):
  {quote:Quotable|null;amount:string;message:string} {
  const quote=quoted?.status==="quotable"?quoted:null;
  const pendingDiffers=error==="quote_changed"&&quote?.pending!=null;
  return {quote,
    amount:quote&&!quote.pending?String(topupPresets(quote.minimumMinor).initialMinor/100):typed,
    message:pendingDiffers?t.topupErrorPendingDiffers:(errorsFor(t)[error]??t.checkoutErrorGeneric)};
}

const place=(rank:number|null,t:FlowMessages)=>rank===null?t.topupNoPosition:`#${rank}`;

/**
 * The top-up: the company's current support, the amount, the server's
 * PROVISIONAL rank effect for that amount, the payment terms, and one button
 * to the provider's secure page. The browser decides nothing: the effect, the
 * minimum, who may pay and the daily limit are all the server's, and only an
 * address it returns is followed.
 */
export function TopupForm({companyId,quote,terms,messages=flows,pass=null}:{companyId:string;quote:Quotable;
  terms:{version:string;statement:string;summary:readonly string[]};messages?:FlowMessages;
  /** What it takes to pass the company one place up (lib/rankings/view.ts passGap): offered first and prefilled. */
  pass?:{rank:number;minor:number}|null}) {
  const t=messages;
  const [current,setCurrent]=useState(quote);
  const passMinor=pass?Math.max(pass.minor,quote.minimumMinor):null;
  const [amount,setAmount]=useState(String((passMinor??topupPresets(quote.minimumMinor).initialMinor)/100));
  const [accepted,setAccepted]=useState(false);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState<string|null>(null);
  // The server's answer for one amount; shown only while the amount still matches it.
  const [preview,setPreview]=useState<{minor:number;effect:ProvisionalRankEffect|null}|null>(null);
  const resume=current.pending!==null;
  const minor=euroToMinor(amount);
  const {presets,suggested}=topupPresets(current.minimumMinor);
  const askable=!resume&&minor!==null&&minor>=current.minimumMinor;
  const answered=askable&&preview?.minor===minor?preview:null;
  const previewing=askable&&answered===null;
  const effect=answered?.effect??null;
  const previewFailed=answered!==null&&answered.effect===null;

  // Ask the server what this amount would do, a moment after the typing stops.
  useEffect(()=>{
    if(!askable)return;
    let live=true;
    const timer=setTimeout(async()=>{
      const result=await apiPost<{effect?:ProvisionalRankEffect}>("/api/business/topup/preview",{companyId,amountMinor:minor});
      if(live)setPreview({minor,effect:result.ok&&result.data.effect?result.data.effect:null});
    },300);
    return ()=>{ live=false; clearTimeout(timer); };
  },[companyId,minor,askable]);

  async function submit(event:FormEvent) {
    event.preventDefault();
    setError(null);
    const chosen=resume?current.pending!.amountMinor:minor;
    if(chosen===null){ setError(t.checkoutErrorAmount); return; }
    if(!accepted){ setError(t.checkoutErrorTerms); return; }
    setWorking(true);
    const result=await apiPost<{url?:string}>("/api/business/topup",
      {companyId,amountMinor:chosen,termsAccepted:true,termsVersion:terms.version});
    if(result.ok&&typeof result.data.url==="string"&&result.data.url.startsWith("https://")){
      location.assign(result.data.url);
      return;
    }
    setWorking(false);
    if(!result.ok){
      const view=refusalView(result.error,(result.data as {quote?:TopupQuote}|undefined)?.quote,amount);
      if(view.quote){ setCurrent(view.quote); setAmount(view.amount); }
      setError(view.message);
    } else setError(t.checkoutErrorGeneric);
  }

  return <form className="checkout-form" onSubmit={submit} noValidate>
    <h3 className="flow-subhead">{t.topupTitle}</h3>
    <dl className="checkout-quote">
      <div><dt>{t.topupCurrent}</dt><dd><strong>{formatEuro(current.standing.currentSupportMinor)}</strong></dd></div>
      <div><dt>{t.topupCurrentRank}</dt><dd><strong>{current.standing.listable?place(current.standing.currentRank,t):t.topupNotListed}</strong></dd></div>
      <div><dt>{t.topupMinimum}</dt><dd><strong>{formatEuro(current.minimumMinor)}</strong></dd></div>
    </dl>
    {resume
      ?<p className="flow-note" role="status">{t.topupResume} {checkoutTime(current.pending!.expiresAt)}: <strong>{formatEuro(current.pending!.amountMinor)}</strong></p>
      :<>
      {(presets.length>0||passMinor!==null)&&<fieldset className="topup-presets">
        <legend>{t.topupPresetsLabel}</legend>
        {pass&&passMinor!==null&&<button type="button" className={`topup-preset topup-preset-pass${passMinor===minor?" topup-preset-selected":""}`}
          aria-pressed={passMinor===minor} onClick={()=>setAmount(String(passMinor/100))}>
          <strong><bdi>↑ #{pass.rank}</bdi></strong><small><bdi>+{formatEuro(passMinor)}</bdi></small>
        </button>}
        {presets.map(preset=><button type="button" key={preset}
          className={`topup-preset${preset===suggested?" topup-preset-suggested":""}${preset===minor?" topup-preset-selected":""}`}
          data-suggested={preset===suggested?"true":undefined} aria-pressed={preset===minor}
          onClick={()=>setAmount(String(preset/100))}>
          <strong>{formatEuro(preset)}</strong>
          {preset===suggested&&<small>{t.topupSuggested}</small>}
        </button>)}
      </fieldset>}
      <label className="flow-field">
        <span>{t.topupAmountLabel}</span>
        <input inputMode="decimal" autoComplete="off" value={amount} onChange={event=>setAmount(event.target.value)}
          aria-describedby="topup-amount-hint" required/>
        <small id="topup-amount-hint">{t.topupAmountHint}</small>
      </label></>}
    {!resume&&<div className="checkout-quote" aria-live="polite">
      <h4 className="flow-subhead">{t.topupPreviewTitle}</h4>
      {previewing&&<p className="flow-note">{t.topupPreviewWorking}</p>}
      {previewFailed&&<p className="flow-note">{t.topupPreviewUnavailable}</p>}
      {effect&&<>
        <dl>
          <div><dt>{t.topupProposed}</dt><dd><strong>{formatEuro(effect.amountMinor)}</strong></dd></div>
          <div><dt>{t.topupAfter}</dt><dd><strong>{formatEuro(effect.projectedSupportMinor)}</strong></dd></div>
          {effect.listable
            ?<><div><dt>{t.topupRankNow}</dt><dd><strong>{place(effect.currentRank,t)}</strong></dd></div>
              <div><dt>{t.topupRankAfter}</dt><dd><strong>{place(effect.projectedRank,t)}</strong></dd></div></>
            :<div><dd>{t.topupNotListed}</dd></div>}
        </dl>
        <p className="flow-note">{t.topupProvisional}</p>
      </>}
    </div>}
    <h4 className="flow-subhead">{t.checkoutTermsTitle}</h4>
    <ul className="flow-list">{terms.summary.map(line=><li key={line}>{line}</li>)}</ul>
    <label className="flow-check">
      <input type="checkbox" checked={accepted} onChange={event=>setAccepted(event.target.checked)}/>
      <span>{terms.statement}</span>
    </label>
    {error&&<p className="flow-message flow-error" role="alert">{error}</p>}
    <button className="flow-primary" type="submit" disabled={working} aria-busy={working}>
      {working?t.checkoutWorking:resume?t.topupResumeCta:t.topupPay}
    </button>
    <p className="flow-note">{t.checkoutMethods}</p>
  </form>;
}

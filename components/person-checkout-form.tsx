"use client";
import { useState } from "react";
import { apiPost } from "@/lib/client/api";
import { personProfileCopy } from "@/lib/i18n/person-profile";

/**
 * Paying for a People entry (lib/people/checkout.ts). The server decides the
 * minimum, eligibility and limits; the browser only goes to Stripe's page.
 */
export function PersonCheckoutForm({locale,terms,returned,standing=null}:{locale:string;standing?:{rank:number;passMinor:number|null}|null;
  terms:{version:string;final:boolean;statement:string;summary:readonly string[]};returned:"processing"|"cancelled"|null}) {
  const {copy,lang}=personProfileCopy(locale);
  // Prefilled with what passes the person above, never below the EUR 10 minimum.
  const [euros,setEuros]=useState(String(Math.max(10,standing?.passMinor?Math.ceil(standing.passMinor/100):10)));
  const money=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"});
  const [accepted,setAccepted]=useState(false);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState<string|null>(null);
  async function pay(event:React.FormEvent) {
    event.preventDefault();
    if(working)return;
    const whole=/^\d{1,7}$/.test(euros.trim())?Number(euros.trim()):NaN;
    if(!Number.isSafeInteger(whole)){setError(copy.payErrors.invalid_request);return;}
    setWorking(true);setError(null);
    const result=await apiPost<{url:string}>("/api/people/checkout",{amountMinor:whole*100,termsAccepted:accepted,termsVersion:terms.version});
    if(result.ok){window.location.assign(result.data.url);return;}
    setWorking(false);
    const errors=copy.payErrors as Record<string,string>;
    setError(errors[result.error??""]??copy.payErrors.other);
  }
  return <section className="reservation-card person-pay" lang={lang} aria-labelledby="person-pay-title">
    <h2 id="person-pay-title">{copy.payTitle}</h2>
    {returned==="processing"&&<p className="flow-message flow-success" role="status">{copy.payProcessing}</p>}
    {returned==="cancelled"&&<p className="flow-message" role="status">{copy.payCancelled}</p>}
    {standing&&<p className="rank-own" role="status">{standing.rank===1?copy.standingTop:copy.standing.replace("{n}",String(standing.rank))}{" "}
      {standing.passMinor===null?"":copy.standingPass.replace("{x}",money.format(standing.passMinor/100)).replace("{m}",String(standing.rank-1))}</p>}
    <p className="flow-intro">{copy.payLead}</p>
    <form className="flow-form" onSubmit={pay} noValidate>
      <label className="flow-field"><span>{copy.payAmount}</span>
        <input inputMode="numeric" value={euros} onChange={e=>setEuros(e.target.value)} disabled={working} required/></label>
      <details><summary>{copy.payTerms}</summary><ol>{terms.summary.map(line=><li key={line.slice(0,40)}>{line}</li>)}</ol></details>
      {!terms.final&&<p className="flow-note">{copy.payDraft}</p>}
      <label className="flow-check"><input type="checkbox" checked={accepted} disabled={working} onChange={e=>setAccepted(e.target.checked)}/><span>{terms.statement}</span></label>
      {error&&<p className="flow-message flow-error" role="alert">{error}</p>}
      <button type="submit" className="nav-cta" disabled={working}>{working?copy.paySending:copy.payButton}</button>
    </form>
  </section>;
}

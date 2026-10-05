"use client";

import { useState } from "react";
import { apiPost } from "@/lib/client/api";
import { SiteLink } from "@/components/site-link";

export type WaitlistCopy={
  title:string;desc:string;email:string;kind:string;kindCompany:string;kindPerson:string;company:string;
  consent:string;privacy:string;submit:string;sending:string;thanks:string;invalidEmail:string;
  consentNeeded:string;failed:string;busy:string;note:string;
};

type State={kind:"idle"}|{kind:"working"}|{kind:"done"}|{kind:"error";message:string};

/** Shape only. The server decides what a valid address is; this just saves a round trip. */
const LOOKS_LIKE_EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The launch waitlist form. It collects an address, whether it is a company or
 * an individual, an optional company name, and one explicit, unticked consent
 * checkbox that links to the privacy text.
 *
 * What it will not do: show a count, say whether an address is already on the
 * list, or send anything without the box ticked. A valid request always gets the
 * same thank-you, which is the server's own answer as well (202 for every
 * address), so this page cannot be used to learn who has signed up. There is no
 * public waitlist count until it is real and the founder approves showing it.
 */
export function WaitlistForm({copy,locale,idPrefix}:{copy:WaitlistCopy;locale:string;idPrefix:string}) {
  const [email,setEmail]=useState("");
  const [kind,setKind]=useState<"company"|"individual">("company");
  const [companyName,setCompanyName]=useState("");
  const [consent,setConsent]=useState(false);
  const [state,setState]=useState<State>({kind:"idle"});
  const working=state.kind==="working";
  const errorId=`${idPrefix}-error`;

  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if(working)return;
    if(!LOOKS_LIKE_EMAIL.test(email.trim())) { setState({kind:"error",message:copy.invalidEmail}); return; }
    if(!consent) { setState({kind:"error",message:copy.consentNeeded}); return; }
    setState({kind:"working"});
    const result=await apiPost("/api/waitlist",{email:email.trim(),kind,
      companyName:kind==="company"?companyName:undefined,consent:true,locale});
    if(result.ok) { setState({kind:"done"}); return; }
    const message=result.error==="rate_limited"?copy.busy
      :result.error==="invalid_email"?copy.invalidEmail
      :result.error==="consent_required"?copy.consentNeeded:copy.failed;
    setState({kind:"error",message});
  }

  if(state.kind==="done")return <div className="waitlist-box">
    <p className="flow-message flow-success" role="status">{copy.thanks}</p>
  </div>;

  const failed=state.kind==="error";
  return <div className="waitlist-box">
    <h2 id={`${idPrefix}-title`}>{copy.title}</h2>
    <p className="waitlist-desc">{copy.desc}</p>
    <form className="flow-form waitlist-form" onSubmit={submit} noValidate aria-labelledby={`${idPrefix}-title`}>
      <label className="flow-field">
        <span>{copy.email}</span>
        <input type="email" name="email" value={email} autoComplete="email" inputMode="email" maxLength={254}
          disabled={working} required aria-invalid={failed||undefined} aria-describedby={failed?errorId:undefined}
          onChange={event=>{setEmail(event.target.value);if(failed)setState({kind:"idle"});}}/>
      </label>
      <fieldset className="waitlist-kind" disabled={working}>
        <legend>{copy.kind}</legend>
        <label><input type="radio" name={`${idPrefix}-kind`} value="company" checked={kind==="company"}
          onChange={()=>setKind("company")}/> <span>{copy.kindCompany}</span></label>
        <label><input type="radio" name={`${idPrefix}-kind`} value="individual" checked={kind==="individual"}
          onChange={()=>setKind("individual")}/> <span>{copy.kindPerson}</span></label>
      </fieldset>
      {kind==="company"&&<label className="flow-field">
        <span>{copy.company}</span>
        <input name="companyName" value={companyName} maxLength={120} autoComplete="organization" disabled={working}
          onChange={event=>setCompanyName(event.target.value)}/>
      </label>}
      {/* Unticked by default and never pre-ticked: consent has to be an act. */}
      <label className="waitlist-consent">
        <input type="checkbox" name="consent" checked={consent} disabled={working}
          onChange={event=>{setConsent(event.target.checked);if(failed)setState({kind:"idle"});}}/>
        <span>{copy.consent} <SiteLink href="/policies/privacy">{copy.privacy}</SiteLink></span>
      </label>
      {state.kind==="error"&&<p id={errorId} className="flow-message flow-error" role="alert">{state.message}</p>}
      <button type="submit" className="flow-primary" disabled={working}>{working?copy.sending:copy.submit}</button>
      <p className="waitlist-note">{copy.note}</p>
    </form>
  </div>;
}

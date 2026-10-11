"use client";

import { useState } from "react";
import { apiPost } from "@/lib/client/api";
import { SiteLink } from "@/components/site-link";

type State={kind:"idle"}|{kind:"working"}|{kind:"done";unsubscribeToken?:string}|{kind:"error";message:string};

/**
 * One click that spends a waitlist token: the double opt-in confirmation or the
 * unsubscribe. It is a button, not an automatic request on page load, so a mail
 * scanner that opens every link cannot confirm or unsubscribe anybody. Every bad
 * token (malformed, unknown, expired, used) gets the one failure message.
 *
 * After a confirmation it offers the unsubscribe link for that address, so the
 * way out is on the page the person has just said yes on.
 */
export function WaitlistTokenAction({path,token,cta,working:workingLabel,done,failed,generic,busy,unsubscribeLabel}:{
  path:string;token:string;cta:string;working:string;done:string;failed:string;generic:string;busy:string;
  /** Present only on the confirmation page. */
  unsubscribeLabel?:string;
}) {
  const [state,setState]=useState<State>({kind:"idle"});
  const working=state.kind==="working";

  async function run() {
    if(working||token==="")return;
    setState({kind:"working"});
    const result=await apiPost<{unsubscribeToken?:string}>(path,{token});
    if(result.ok) {
      const issued=result.data.unsubscribeToken;
      setState({kind:"done",unsubscribeToken:typeof issued==="string"?issued:undefined});
      return;
    }
    setState({kind:"error",message:result.error==="invalid_token"?failed:result.error==="rate_limited"?busy:generic});
  }

  if(token==="")return <p className="flow-message flow-error" role="alert">{failed}</p>;
  if(state.kind==="done")return <div className="flow-panel">
    <p className="flow-message flow-success" role="status">{done}</p>
    {unsubscribeLabel&&state.unsubscribeToken&&<p>
      <SiteLink href={`/waitlist/unsubscribe?token=${encodeURIComponent(state.unsubscribeToken)}`}>{unsubscribeLabel}</SiteLink>
    </p>}
  </div>;
  return <div className="flow-panel">
    {state.kind==="error"&&<p className="flow-message flow-error" role="alert">{state.message}</p>}
    <button type="button" className="flow-primary" disabled={working} onClick={run}>{working?workingLabel:cta}</button>
  </div>;
}

"use client";

import { useState } from "react";
import { apiPost } from "@/lib/client/api";
import { flows, type FlowMessages } from "@/lib/i18n/flows-en";

type State={kind:"idle"}|{kind:"working"}|{kind:"done"}|{kind:"error";message:string};

/**
 * Consuming a single-use token, for both the generic account-email confirmation
 * and the Business work-email claim.
 *
 * The token is prefilled from the link when there is one and stays editable, so
 * a person whose mail client mangled the URL can paste the code by hand. Every
 * failure - malformed, unknown, expired, already used, wrong purpose - comes
 * back from the server as one indistinguishable refusal, and this shows that one
 * message rather than guessing which of them it was.
 *
 * The field carries its own `label`. It used to be rendered with `cta`, the
 * submit button's text, so the input's accessible name was the name of an action
 * rather than of the thing typed into it - and on the Business work-email page,
 * where the button reads "Confirm work email", the field still announced itself
 * as "Confirm email", naming the wrong mailbox on the one screen where the two
 * are deliberately different proofs.
 */
export function TokenConsumer({path,initialToken,label,cta,doneMessage,failedMessage,doneHref,doneCta,messages=flows}:{
  path:string; initialToken:string; label:string; cta:string;
  doneMessage:string; failedMessage:string;
  doneHref?:string; doneCta?:string;
  /** The shared strings (working, offline, rate limit); the specific ones arrive as props. */
  messages?:FlowMessages;
}) {
  const t=messages;
  const [token,setToken]=useState(initialToken);
  const [state,setState]=useState<State>({kind:"idle"});
  const working=state.kind==="working";

  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if(working||token.trim()==="")return;
    setState({kind:"working"});
    const result=await apiPost(path,{token:token.trim()});
    if(result.ok) { setState({kind:"done"}); return; }
    if(result.status===0) { setState({kind:"error",message:t.offline}); return; }
    if(result.error==="rate_limited") { setState({kind:"error",message:t.rateLimited}); return; }
    setState({kind:"error",message:failedMessage});
  }

  if(state.kind==="done")return <div className="flow-panel">
    <p className="flow-message flow-success" role="status">{doneMessage}</p>
    {doneHref&&doneCta&&<a className="flow-primary-link" href={doneHref}>{doneCta}</a>}
  </div>;

  const failed=state.kind==="error";
  const errorId="token-error";
  return <form className="flow-form" onSubmit={submit} noValidate>
    <label className={failed?"flow-field flow-field-invalid":"flow-field"}>
      <span>{label}</span>
      <input name="token" value={token} disabled={working} autoCapitalize="none" spellCheck={false}
        aria-invalid={failed||undefined} aria-describedby={failed?errorId:undefined}
        onChange={event=>{setToken(event.target.value);if(failed)setState({kind:"idle"});}} required/>
    </label>
    {state.kind==="error"&&<p id={errorId} className="flow-message flow-error" role="alert">{state.message}</p>}
    <button type="submit" className="flow-primary" disabled={working||token.trim()===""}>
      {working?t.submitting:cta}
    </button>
  </form>;
}

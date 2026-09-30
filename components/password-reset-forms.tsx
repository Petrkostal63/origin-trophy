"use client";

import { useRef, useState } from "react";
import { apiPost } from "@/lib/client/api";
import { PASSWORD_MIN_LENGTH } from "@/lib/client/credentials";
import { resetCompleteOutcome, resetRequestOutcome } from "@/lib/client/password-reset";
import { authFlows, type AuthFlowMessages } from "@/lib/i18n/auth-flows";
import { recoveryFlows, type RecoveryFlowMessages } from "@/lib/i18n/recovery-flows";

type State={kind:"idle"}|{kind:"working"}|{kind:"error";message:string;field?:"email"|"token"|"password";invalidLink?:boolean}
  |{kind:"done"};

/**
 * Asking for a reset link. The answer is the same for every address, so the
 * success message never says whether one has an account; when no mail can be
 * sent at all, that is said instead of promising a link.
 */
export function ForgotPasswordForm({auth=authFlows.en,recovery=recoveryFlows.en}:{auth?:AuthFlowMessages;recovery?:RecoveryFlowMessages}={}) {
  const [email,setEmail]=useState("");
  const [state,setState]=useState<State>({kind:"idle"});
  const emailRef=useRef<HTMLInputElement>(null);
  const working=state.kind==="working";
  const errorId="forgot-error";

  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if(working)return;
    if(email.trim()==="") {
      setState({kind:"error",message:auth.emailRequired,field:"email"});
      emailRef.current?.focus();
      return;
    }
    setState({kind:"working"});
    const outcome=resetRequestOutcome(await apiPost("/api/auth/password-reset/request",{email:email.trim()}));
    if(outcome==="sent") { setState({kind:"done"}); return; }
    setState({kind:"error",message:outcome==="unavailable"?auth.mailDeferred:outcome==="rate_limited"?auth.rateLimited
      :outcome==="offline"?auth.offline:auth.genericFailure});
  }

  if(state.kind==="done")return <div className="flow-panel">
    <p className="flow-message flow-success" role="status">{recovery.resetRequested}</p>
    <a className="flow-primary-link" href="/sign-in">{auth.signInCta}</a>
  </div>;

  const failed=state.kind==="error";
  const emailInvalid=failed&&state.field==="email";
  return <form className="flow-form" onSubmit={submit} noValidate>
    <label className={emailInvalid?"flow-field flow-field-invalid":"flow-field"}>
      <span>{auth.email}</span>
      <input ref={emailRef} name="email" type="email" autoComplete="email" value={email} disabled={working}
        aria-invalid={emailInvalid||undefined} aria-describedby={failed?errorId:undefined}
        onChange={event=>{setEmail(event.target.value);if(failed)setState({kind:"idle"});}} required/>
    </label>
    {state.kind==="error"&&<p id={errorId} className="flow-message flow-error" role="alert">{state.message}</p>}
    <button type="submit" className="flow-primary" disabled={working}>{working?auth.submitting:recovery.forgotCta}</button>
  </form>;
}

/**
 * Choosing the new password from a reset link. The code comes prefilled from
 * the link and stays editable for a mangled URL. A used, expired or superseded
 * link comes back as one refusal, answered with a way to ask for a new link.
 */
export function ResetPasswordForm({initialToken,auth=authFlows.en,recovery=recoveryFlows.en}:{initialToken:string;auth?:AuthFlowMessages;recovery?:RecoveryFlowMessages}) {
  const [token,setToken]=useState(initialToken);
  const [password,setPassword]=useState("");
  const [state,setState]=useState<State>({kind:"idle"});
  const tokenRef=useRef<HTMLInputElement>(null);
  const passwordRef=useRef<HTMLInputElement>(null);
  const working=state.kind==="working";
  const errorId="reset-error";

  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if(working)return;
    if(token.trim()==="") {
      setState({kind:"error",message:recovery.resetInvalid,field:"token",invalidLink:true});
      tokenRef.current?.focus();
      return;
    }
    if(password.length<PASSWORD_MIN_LENGTH) {
      setState({kind:"error",message:auth.passwordTooShort,field:"password"});
      passwordRef.current?.focus();
      return;
    }
    setState({kind:"working"});
    const outcome=resetCompleteOutcome(await apiPost("/api/auth/password-reset/complete",
      {token:token.trim(),password}));
    if(outcome==="reset") { setState({kind:"done"}); return; }
    if(outcome==="invalid_link") { setState({kind:"error",message:recovery.resetInvalid,invalidLink:true}); return; }
    setState({kind:"error",message:outcome==="rate_limited"?auth.rateLimited:outcome==="offline"?auth.offline:auth.genericFailure});
  }

  if(state.kind==="done")return <div className="flow-panel">
    <p className="flow-message flow-success" role="status">{recovery.resetDone}</p>
    <a className="flow-primary-link" href="/sign-in">{auth.signInCta}</a>
  </div>;

  const failed=state.kind==="error";
  const edit=()=>{ if(failed)setState({kind:"idle"}); };
  return <form className="flow-form" onSubmit={submit} noValidate>
    <label className={failed&&state.field==="token"?"flow-field flow-field-invalid":"flow-field"}>
      <span>{recovery.resetCodeLabel}</span>
      <input ref={tokenRef} name="token" value={token} disabled={working} autoCapitalize="none" spellCheck={false}
        aria-invalid={(failed&&state.field==="token")||undefined} aria-describedby={failed?errorId:undefined}
        onChange={event=>{setToken(event.target.value);edit();}} required/>
    </label>
    <label className={failed&&state.field==="password"?"flow-field flow-field-invalid":"flow-field"}>
      <span>{recovery.newPassword}</span>
      <input ref={passwordRef} name="password" type="password" autoComplete="new-password" value={password}
        disabled={working} minLength={PASSWORD_MIN_LENGTH}
        aria-invalid={(failed&&state.field==="password")||undefined}
        aria-describedby={failed?`${errorId} reset-hint`:"reset-hint"}
        onChange={event=>{setPassword(event.target.value);edit();}} required/>
      <small id="reset-hint">{auth.passwordHint}</small>
    </label>
    {state.kind==="error"&&<p id={errorId} className="flow-message flow-error" role="alert">{state.message}
      {state.invalidLink&&<> <a href="/forgot-password">{recovery.resetRequestAgain}</a></>}</p>}
    <button type="submit" className="flow-primary" disabled={working}>{working?auth.submitting:recovery.resetCta}</button>
  </form>;
}

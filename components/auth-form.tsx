"use client";

import Link from "next/link";
import { useState } from "react";
import { apiPost, forgetCsrfToken } from "@/lib/client/api";
import { flows as t } from "@/lib/i18n/flows-en";

type Mode="sign-in"|"sign-up";
type State={kind:"idle"}|{kind:"working"}|{kind:"error";message:string}|{kind:"done";message:string};

/**
 * Sign-in and sign-up share one form because they differ only in the endpoint
 * and in what success means. Both report exactly what the reviewed API returns
 * and invent nothing: sign-up is answered the same way for a new and an existing
 * address, so the copy says "check your inbox" either way and explains why.
 */
export function AuthForm({mode}:{mode:Mode}) {
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [state,setState]=useState<State>({kind:"idle"});
  const working=state.kind==="working";

  const errorFor=(code:string,status:number)=>{
    if(status===0)return t.offline;
    if(code==="rate_limited")return t.rateLimited;
    if(code==="invalid_credentials")return t.invalidCredentials;
    if(code==="delivery_unavailable")return t.mailDeferred;
    return t.genericFailure;
  };

  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if(working)return;
    setState({kind:"working"});
    const path=mode==="sign-in"?"/api/auth/sign-in":"/api/auth/sign-up";
    const result=await apiPost<{status?:string}>(path,{email,password});
    if(!result.ok) { setState({kind:"error",message:errorFor(result.error,result.status)}); return; }
    // The session identity just changed, so the token bound to the old one is
    // worthless; dropping it now avoids one guaranteed retry on the next action.
    forgetCsrfToken();
    if(mode==="sign-up") { setState({kind:"done",message:t.signUpAccepted}); return; }
    // A full navigation, so the server re-renders the header with the new
    // session instead of the client guessing at it.
    window.location.assign("/account");
  }

  return <form className="flow-form" onSubmit={submit} noValidate>
    <label className="flow-field">
      <span>{t.email}</span>
      <input name="email" type="email" inputMode="email" autoComplete="email" required
        autoCapitalize="none" spellCheck={false} value={email} disabled={working}
        onChange={event=>setEmail(event.target.value)}/>
    </label>
    <label className="flow-field">
      <span>{t.password}</span>
      <input name="password" type="password" required minLength={12}
        autoComplete={mode==="sign-in"?"current-password":"new-password"}
        value={password} disabled={working} onChange={event=>setPassword(event.target.value)}/>
      {mode==="sign-up"&&<small>{t.passwordHint}</small>}
    </label>

    {state.kind==="error"&&<p className="flow-message flow-error" role="alert">{state.message}</p>}
    {state.kind==="done"&&<p className="flow-message flow-success" role="status">{state.message}</p>}
    {mode==="sign-up"&&state.kind==="done"&&<p className="flow-note">{t.signUpNeutral}</p>}

    <button type="submit" className="flow-primary" disabled={working}>
      {working?t.submitting:(mode==="sign-in"?t.signInCta:t.signUpCta)}
    </button>

    <p className="flow-note">
      {mode==="sign-in"
        ?<>{t.noAccount} <Link href="/sign-up">{t.signUp}</Link></>
        :<>{t.haveAccount} <Link href="/sign-in">{t.signIn}</Link></>}
    </p>
  </form>;
}

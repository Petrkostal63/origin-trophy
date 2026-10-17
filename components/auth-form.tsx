"use client";

import { SiteLink } from "@/components/site-link";
import { useRef, useState } from "react";
import { apiPost, forgetCsrfToken } from "@/lib/client/api";
import {
  authErrorMessage, credentialProblem, feedbackAfterEditing, PASSWORD_MIN_LENGTH,
  type AuthMode, type CredentialProblem,
} from "@/lib/client/credentials";
import { flows } from "@/lib/i18n/flows-en";
import type { AuthCopy } from "@/lib/i18n/auth-copy";
import type { HumanCheckCopy } from "@/lib/i18n/human-check";
import { TurnstileWidget } from "@/components/turnstile-widget";

// Compatibility default for isolated existing callers; both public pages pass
// complete server-resolved copy. Catalogs are never imported by this client.
const englishAuthCopy:AuthCopy={...flows,
  localeSaveFailed:"You are signed in, but your email language could not be saved.",
  continueAccount:"continue to your account",retryLocaleSave:"Retry saving language",
  serviceUnavailable:flows.genericFailure,
};

type Mode=AuthMode;
type State={kind:"locale-error"}|{kind:"idle"}|{kind:"working"}|{kind:"error";message:string}|{kind:"done";message:string};

/**
 * Sign-in and sign-up share one form because they differ only in the endpoint
 * and in what success means. Both report exactly what the reviewed API returns
 * and invent nothing: sign-up is answered the same way for a new and an existing
 * address, so the copy says "check your inbox" either way and explains why.
 */
export function AuthForm({mode,locale="en",copy:t=englishAuthCopy,turnstileSiteKey=null,humanCheck}:{mode:Mode;locale?:string;copy?:AuthCopy;
  /** Sign-up only: the Turnstile site key when the human check is on (lib/auth/turnstile.ts). */
  turnstileSiteKey?:string|null;humanCheck?:HumanCheckCopy}) {
  const checking=mode==="sign-up"&&turnstileSiteKey!==null;
  const [humanToken,setHumanToken]=useState("");
  const [humanReset,setHumanReset]=useState(0);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [state,setState]=useState<State>({kind:"idle"});
  const [problem,setProblem]=useState<CredentialProblem|null>(null);
  // Only ever turned on by the server answering that a code is wanted, never
  // guessed from the identifier: the form must not say which accounts have one.
  const [secondFactor,setSecondFactor]=useState(false);
  const [totpCode,setTotpCode]=useState("");
  const emailRef=useRef<HTMLInputElement>(null);
  const passwordRef=useRef<HTMLInputElement>(null);
  const working=state.kind==="working";
  const errorId=`${mode}-error`;

  /**
   * Editing a field answers the client-side refusal that named it, so the flag
   * and the sentence go together - `aria-describedby` must never point at a
   * message that is no longer there, and the message must never outlive the
   * flag. A refusal the server sent names no field and is left alone.
   */
  function edit(field:"email"|"password",value:string) {
    if(field==="email")setEmail(value); else setPassword(value);
    const next=feedbackAfterEditing(
      {problem,message:state.kind==="error"?state.message:null},field);
    if(next.problem===problem)return;
    setProblem(next.problem);
    setState(next.message===null?{kind:"idle"}:{kind:"error",message:next.message});
  }

  async function saveSignInLanguage() {
    setState({kind:"working"});
    const saved=await apiPost("/api/account/locale",{locale});
    // The shared guest can sign in but may never persist account preferences.
    if(!saved.ok&&saved.error!=="read_only_role") {setState({kind:"locale-error"});return;}
    window.location.assign("/account");
  }

  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if(working)return;
    if(state.kind==="locale-error") {await saveSignInLanguage();return;}
    // The form is `noValidate`, so `required` and `minLength` below are inert
    // and nothing stopped an empty or too-short credential from being sent and
    // answered with a message that could not name the field. This says which
    // field it is and puts the cursor in it.
    const found=credentialProblem(mode,email,password,t);
    setProblem(found);
    if(found) {
      setState({kind:"error",message:found.message});
      (found.field==="email"?emailRef:passwordRef).current?.focus();
      return;
    }
    if(checking&&!humanToken) {
      setState({kind:"error",message:humanCheck?.humanCheckWaiting??t.genericFailure});
      return;
    }
    setState({kind:"working"});
    const path=mode==="sign-in"?"/api/auth/sign-in":"/api/auth/sign-up";
    const result=await apiPost<{status?:string}>(path,
      secondFactor?{email,password,totpCode}:checking?{email,password,turnstileToken:humanToken}:{email,password});
    // A Turnstile token is single-use: whatever the answer, draw a fresh one.
    if(checking)setHumanReset(count=>count+1);
    if(!result.ok) {
      // The server asks for a code only when the password was right, so this is
      // the one refusal that reveals the next step rather than hiding it. The
      // field appears because the server asked, never because the identifier
      // looked like an account that might have one.
      if(result.error==="second_factor_required") {
        setSecondFactor(true);
        setState({kind:"error",message:t.secondFactorWanted});
        return;
      }
      setState({kind:"error",message:authErrorMessage(result.error,result.status,{...t,humanCheckFailed:humanCheck?.humanCheckFailed})});
      return;
    }
    // The session identity just changed, so the token bound to the old one is
    // worthless; dropping it now avoids one guaranteed retry on the next action.
    forgetCsrfToken();
    if(mode==="sign-up") { setState({kind:"done",message:t.signUpAccepted}); return; }
    // A full navigation, so the server re-renders the header with the new
    // session instead of the client guessing at it.
    await saveSignInLanguage();
  }

  return <form className="flow-form" onSubmit={submit} noValidate>
    <label className="flow-field">
      <span>{t.email}</span>
      <input ref={emailRef} name="email" type={mode==="sign-in"?"text":"email"}
        inputMode={mode==="sign-in"?"text":"email"} autoComplete={mode==="sign-in"?"username":"email"} required
        autoCapitalize="none" spellCheck={false} value={email} disabled={working}
        aria-invalid={problem?.field==="email"||undefined}
        aria-describedby={problem?.field==="email"?errorId:undefined}
        onChange={event=>edit("email",event.target.value)}/>
    </label>
    <label className="flow-field">
      <span>{t.password}</span>
      <input ref={passwordRef} name="password" type="password" required minLength={PASSWORD_MIN_LENGTH}
        autoComplete={mode==="sign-in"?"current-password":"new-password"}
        value={password} disabled={working}
        aria-invalid={problem?.field==="password"||undefined}
        aria-describedby={problem?.field==="password"?errorId:undefined}
        onChange={event=>edit("password",event.target.value)}/>
      {mode==="sign-up"&&<small>{t.passwordHint}</small>}
    </label>

    {secondFactor&&<label className="flow-field">
      <span>{t.secondFactor}</span>
      <input name="totpCode" type="text" inputMode="numeric" autoComplete="one-time-code"
        pattern="[0-9]*" maxLength={6} required value={totpCode} disabled={working}
        onChange={event=>setTotpCode(event.target.value.replace(/[^0-9]/g,""))}/>
      <small>{t.secondFactorHint}</small>
    </label>}

    {checking&&state.kind!=="done"&&<TurnstileWidget siteKey={turnstileSiteKey} locale={locale} onToken={setHumanToken} resetKey={humanReset}/>}

    {state.kind==="error"&&<p id={errorId} className="flow-message flow-error" role="alert">{state.message}</p>}
    {state.kind==="locale-error"&&<p className="flow-message flow-error" role="alert">{t.localeSaveFailed} <SiteLink href="/account">{t.continueAccount}</SiteLink></p>}
    {state.kind==="done"&&<p className="flow-message flow-success" role="status">{state.message}</p>}
    {mode==="sign-up"&&state.kind==="done"&&<p className="flow-note">{t.signUpNeutral}</p>}

    <button type="submit" className="flow-primary" disabled={working}>
      {working?t.submitting:(state.kind==="locale-error"?t.retryLocaleSave:mode==="sign-in"?t.signInCta:t.signUpCta)}
    </button>

    <p className="flow-note">
      {mode==="sign-in"
        ?<>{t.noAccount} <SiteLink href="/sign-up">{t.signUp}</SiteLink></>
        :<>{t.haveAccount} <SiteLink href="/sign-in">{t.signIn}</SiteLink></>}
    </p>
  </form>;
}

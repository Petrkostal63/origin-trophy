"use client";

import { useState } from "react";
import { apiPost } from "@/lib/client/api";
import { authFlows, type AuthFlowMessages } from "@/lib/i18n/auth-flows";
import { recoveryFlows, type RecoveryFlowMessages } from "@/lib/i18n/recovery-flows";

type State={kind:"idle"}|{kind:"working"}|{kind:"sent"}|{kind:"deferred"}|{kind:"error";message:string};

/**
 * Asking for a new account-email confirmation.
 *
 * The 503 that the reviewed route returns when no durable mail path is
 * configured is shown as exactly what it is - delivery is not switched on yet -
 * rather than as a failure the person could fix by trying again. Sending mail is
 * P0.4 work; this control is honest about that instead of pretending.
 */
export function VerifyEmailPanel({auth=authFlows.en,recovery=recoveryFlows.en}:{auth?:AuthFlowMessages;recovery?:RecoveryFlowMessages}={}) {
  const [state,setState]=useState<State>({kind:"idle"});
  const working=state.kind==="working";

  async function request() {
    if(working)return;
    setState({kind:"working"});
    const result=await apiPost("/api/auth/request-verification",{});
    if(result.ok) { setState({kind:"sent"}); return; }
    if(result.status===503) { setState({kind:"deferred"}); return; }
    if(result.status===0) { setState({kind:"error",message:auth.offline}); return; }
    if(result.error==="rate_limited") { setState({kind:"error",message:auth.rateLimited}); return; }
    setState({kind:"error",message:auth.genericFailure});
  }

  return <section className="flow-panel">
    <h2>{recovery.verifyEmailTitle}</h2>
    <p className="flow-note">{recovery.verifyEmailPending}</p>
    {state.kind==="sent"&&<p className="flow-message flow-success" role="status">{recovery.verifyEmailIntro}</p>}
    {state.kind==="deferred"&&<p className="flow-message flow-warn" role="status">{auth.mailDeferred}</p>}
    {state.kind==="error"&&<p className="flow-message flow-error" role="alert">{state.message}</p>}
    <button type="button" className="flow-secondary" onClick={request} disabled={working}>
      {working?auth.submitting:recovery.verifyEmailResend}
    </button>
  </section>;
}

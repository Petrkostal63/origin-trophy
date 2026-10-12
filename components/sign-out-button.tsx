"use client";

import { useState } from "react";
import { apiPost, forgetCsrfToken } from "@/lib/client/api";
import { flows, type FlowMessages } from "@/lib/i18n/flows-en";

/**
 * Signing out is a mutation, not a link: it revokes the session server-side and
 * clears the cookie. Clearing the cookie alone would leave a live session behind
 * and prove nothing, so this always goes through the reviewed endpoint.
 */
export function SignOutButton({className,messages=flows}:{className?:string;messages?:FlowMessages}) {
  const t=messages;
  const [working,setWorking]=useState(false);
  async function signOut() {
    if(working)return;
    setWorking(true);
    await apiPost("/api/auth/sign-out",{});
    forgetCsrfToken();
    // Reload from the server so every cached server-rendered fragment that named
    // the old session is replaced, rather than trusting the client to tidy up.
    window.location.assign("/");
  }
  return <button type="button" className={className??"flow-secondary"} onClick={signOut} disabled={working}>
    {working?t.submitting:t.signOut}
  </button>;
}

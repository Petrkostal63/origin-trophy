"use client";
import { useState } from "react";
import { apiPost } from "@/lib/client/api";

/**
 * A reviewer's takedown for a company's own profile text and links
 * (lib/business/profile.ts setHidden). Shown only to reviewers; the server
 * decides whether it may act.
 */
export function ProfileModeration({companyId,hidden,copy}:{companyId:string;hidden:boolean;
  copy:{hide:string;restore:string;reason:string;done:string;failed:string}}) {
  const [reason,setReason]=useState("");
  const [state,setState]=useState<"idle"|"working"|"done"|"failed">("idle");
  async function act() {
    setState("working");
    const result=await apiPost("/api/business/profile/visibility",{companyId,hidden:!hidden,reason});
    setState(result.ok?"done":"failed");
    if(result.ok)window.location.reload();
  }
  return <div className="profile-moderation">
    {!hidden&&<input aria-label={copy.reason} placeholder={copy.reason} value={reason} maxLength={500} onChange={event=>setReason(event.target.value)}/>}
    <button type="button" className="flow-secondary" disabled={state==="working"||(!hidden&&reason.trim().length<5)} onClick={act}>
      {hidden?copy.restore:copy.hide}</button>
    {state==="failed"&&<span role="alert">{copy.failed}</span>}
  </div>;
}

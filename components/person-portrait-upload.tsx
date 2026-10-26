"use client";
import { useState } from "react";
import { apiPost } from "@/lib/client/api";
import { personProfileCopy } from "@/lib/i18n/person-profile";

type Portrait={id:string;state:"pending"|"approved"|"rejected";reviewReason:string|null};

/** The optional portrait for a People entry (lib/people/portrait.ts). The server checks the bytes and a reviewer the picture. */
export function PersonPortraitUpload({locale,initial}:{locale:string;initial:Portrait|null}) {
  const {copy,lang}=personProfileCopy(locale);
  const [portrait,setPortrait]=useState(initial);
  const [rights,setRights]=useState(false);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState<string|null>(null);
  async function upload(file:File) {
    if(!rights){setError(copy.photoRightsRequired);return;}
    setWorking(true);setError(null);
    const bytes=new Uint8Array(await file.arrayBuffer());
    let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);
    const result=await apiPost<{portrait:Portrait}>("/api/people/portrait",{image:btoa(binary),rights:true});
    setWorking(false);
    if(result.ok)setPortrait(result.data.portrait);
    else setError(result.error==="rights_required"?copy.photoRightsRequired:copy.photoFailed.replace("{code}",result.error??"error"));
  }
  return <div className="flow-form person-photo" lang={lang}>
    <p><strong>{copy.photo}</strong></p>
    <p className="flow-note">{copy.photoHelp}</p>
    {portrait&&<p role="status">{/* eslint-disable-next-line @next/next/no-img-element -- the owner's own picture from our hardened route */}
      <img className="person-portrait" src={`/api/people/portrait/${portrait.id}`} alt="" width={40} height={40}/>
      {copy.photoStates[portrait.state]}{portrait.reviewReason?` ${portrait.reviewReason}`:""}</p>}
    <label className="flow-check"><input type="checkbox" checked={rights} disabled={working} onChange={e=>setRights(e.target.checked)}/><span>{copy.photoRights}</span></label>
    <label className="flow-field"><span>{working?copy.photoUploading:copy.photoUpload}</span>
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={working}
        onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value="";}}/></label>
    {error&&<p className="flow-message flow-error" role="alert">{error}</p>}
  </div>;
}

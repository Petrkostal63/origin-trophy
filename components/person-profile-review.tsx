"use client";
import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/client/api";
import { personProfileCopy } from "@/lib/i18n/person-profile";
import type { ReviewablePersonProfile } from "@/lib/people/profile-shared";

/** The reviewer's People queue on /review. The server re-checks the role, the revision and the daily cap. */
export function PersonProfileReview({locale}:{locale:string}) {
  const {copy,lang}=personProfileCopy(locale);
  const [data,setData]=useState<{profiles:ReviewablePersonProfile[];approvedToday:number;cap:number}|null>(null);
  const [reasons,setReasons]=useState<Record<string,string>>({});
  const [message,setMessage]=useState<string|null>(null);
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    let current=true;
    apiGet<{profiles:ReviewablePersonProfile[];approvedToday:number;cap:number}>("/api/people/review").then(result=>{
      if(current&&result.ok)setData(result.data);
    });
    return ()=>{current=false;};
  },[reload]);
  if(!data)return null;
  async function decide(profile:ReviewablePersonProfile,decision:"approve"|"reject"|"verify") {
    const result=await apiPost("/api/people/review/decision",{accountId:profile.accountId,revision:profile.revision,decision,reason:reasons[profile.accountId]??""});
    setMessage(result.ok?copy.decided:copy.reviewFailed.replace("{code}",result.error??"error"));
    setReload(n=>n+1);
  }
  return <section className="flow-section" lang={lang} aria-labelledby="person-review-title">
    <h2 id="person-review-title">{copy.reviewTitle}</h2>
    <p>{copy.today.replace("{n}",String(data.approvedToday)).replace("{m}",String(data.cap))}</p>
    {message&&<p role="status">{message}</p>}
    {!data.profiles.length?<p>{copy.reviewEmpty}</p>:<ul className="review-list">{data.profiles.map(p=><li key={p.accountId}>
      <p><strong><bdi>{p.displayName}</bdi></strong> · {p.country} · {copy.categories[p.category]} · {copy.states[p.state]}</p>
      <label className="flow-field"><span>{copy.reasonLabel}</span>
        <textarea rows={2} maxLength={500} value={reasons[p.accountId]??""} onChange={e=>setReasons(r=>({...r,[p.accountId]:e.target.value}))}/></label>
      <div className="flow-actions">
        <button type="button" className="nav-cta" onClick={()=>decide(p,"approve")}>{copy.approve}</button>
        <button type="button" onClick={()=>decide(p,"verify")}>{copy.verify}</button>
        <button type="button" onClick={()=>decide(p,"reject")}>{copy.reject}</button>
      </div>
    </li>)}</ul>}
  </section>;
}

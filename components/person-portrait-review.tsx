"use client";
import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/client/api";
import { personProfileCopy } from "@/lib/i18n/person-profile";

type Item={id:string;accountId:string;displayName:string;checksum:string};

/** The reviewer's People photo queue on /review: approve, or reject with a reason the person sees. */
export function PersonPortraitReview({locale}:{locale:string}) {
  const {copy,lang}=personProfileCopy(locale);
  const [items,setItems]=useState<Item[]|null>(null);
  const [reasons,setReasons]=useState<Record<string,string>>({});
  const [message,setMessage]=useState<string|null>(null);
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    let current=true;
    apiGet<{portraits:Item[]}>("/api/people/review/portraits").then(r=>{if(current&&r.ok)setItems(r.data.portraits);});
    return ()=>{current=false;};
  },[reload]);
  if(!items)return null;
  async function decide(item:Item,decision:"approve"|"reject") {
    const r=await apiPost("/api/people/review/portrait",{portraitId:item.id,checksum:item.checksum,decision,reason:reasons[item.id]??""});
    setMessage(r.ok?copy.decided:copy.reviewFailed.replace("{code}",r.error??"error"));setReload(n=>n+1);
  }
  return <section className="flow-section" lang={lang} aria-labelledby="person-photo-review-title">
    <h2 id="person-photo-review-title">{copy.photoReviewTitle}</h2>
    {message&&<p role="status">{message}</p>}
    {!items.length?<p>{copy.photoReviewEmpty}</p>:<ul className="review-list">{items.map(item=><li key={item.id}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a pending picture, served only to reviewers */}
      <img src={`/api/people/portrait/${item.id}`} alt="" width={160} height={160} style={{objectFit:"cover"}}/>
      <p><bdi>{item.displayName}</bdi></p>
      <label className="flow-field"><span>{copy.reasonLabel}</span>
        <textarea rows={2} maxLength={500} value={reasons[item.id]??""} onChange={e=>setReasons(r=>({...r,[item.id]:e.target.value}))}/></label>
      <div className="flow-actions">
        <button type="button" className="nav-cta" onClick={()=>decide(item,"approve")}>{copy.approve}</button>
        <button type="button" onClick={()=>decide(item,"reject")}>{copy.reject}</button>
      </div>
    </li>)}</ul>}
  </section>;
}

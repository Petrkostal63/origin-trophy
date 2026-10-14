"use client";
import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/client/api";
import { reviewCopy } from "@/lib/i18n/review";
import type { ReviewableBrandAsset } from "@/lib/business/brand-assets";

/**
 * The reviewer's logo queue on /review. The logic and authorization already
 * existed (lib/business/brand-assets.ts, /api/business/review/brand-asset[s]);
 * there was no screen, so a submitted logo could never be approved and the
 * board showed names only (found in the preview payment run of 2026-10-14).
 *
 * The image is the reviewer-only content path, which the server serves to a
 * reviewer while the logo is pending. A decision carries the checksum and
 * revision the reviewer saw, so a logo replaced in the meantime is refused
 * rather than approved unseen.
 */
export function BrandAssetReview({locale}:{locale:string}) {
  const t=reviewCopy(locale);
  const [assets,setAssets]=useState<ReviewableBrandAsset[]|null>(null);
  const [failed,setFailed]=useState(false);
  const [notes,setNotes]=useState<Record<string,string>>({});
  const [busy,setBusy]=useState<string|null>(null);
  const [message,setMessage]=useState<{id:string;text:string;ok:boolean}|null>(null);

  const [reload,setReload]=useState(0);
  useEffect(()=>{
    let current=true;
    apiGet<{assets:ReviewableBrandAsset[]}>("/api/business/review/brand-assets").then(result=>{
      if(!current)return;
      if(result.ok){setAssets(result.data.assets);setFailed(false);}else setFailed(true);
    });
    return ()=>{current=false;};
  },[reload]);

  async function decide(asset:ReviewableBrandAsset,decision:"approve"|"reject") {
    setBusy(asset.id);setMessage(null);
    const result=await apiPost("/api/business/review/brand-asset",{assetId:asset.id,checksum:asset.checksum,
      expectedRevision:asset.revision,decision,notes:notes[asset.id]??""});
    setBusy(null);
    if(result.ok){setMessage({id:asset.id,text:t.logoDone,ok:true});setReload(n=>n+1);return;}
    const reason=(result.data as {reason?:string}|undefined)?.reason??result.error;
    const text=reason==="notes_required"?t.logoNotesHelp:reason==="revision_conflict"||reason==="asset_replaced"?t.conflict
      :reason==="forbidden"||reason==="own_company"?t.forbidden:t.generic;
    setMessage({id:asset.id,text,ok:false});
  }

  return <section className="logo-review" aria-labelledby="logo-review-title">
    <h2 id="logo-review-title">{t.logos}</h2>
    {failed&&<p className="flow-message flow-error" role="alert">{t.unavailable}</p>}
    {assets===null&&!failed&&<p>{t.loading}</p>}
    {assets?.length===0&&<p>{t.logosEmpty}</p>}
    {message&&!assets?.some(a=>a.id===message.id)&&<p className={"flow-message "+(message.ok?"flow-success":"flow-error")} role="status">{message.text}</p>}
    {assets?.map(asset=><article key={asset.id} className="logo-review-item">
      <div className="logo-review-image">
        {/* eslint-disable-next-line @next/next/no-img-element -- reviewer-only, sandboxed image route */}
        <img src={asset.contentPath} alt="" width={asset.width} height={asset.height}/>
      </div>
      <div className="logo-review-body">
        <h3>{asset.companyName}</h3>
        <p className="logo-review-meta">{asset.domain} · {t.logoSize}: {asset.width}×{asset.height} px · {Math.round(asset.byteSize/1024)} KB · {asset.mimeType}</p>
        <label className="flow-field"><span>{t.notes}</span>
          <textarea value={notes[asset.id]??""} maxLength={1000} rows={2} disabled={busy===asset.id}
            onChange={event=>setNotes({...notes,[asset.id]:event.target.value})}/>
          <small>{t.logoNotesHelp}</small>
        </label>
        {message?.id===asset.id&&<p className={"flow-message "+(message.ok?"flow-success":"flow-error")} role="status">{message.text}</p>}
        <div className="flow-actions">
          <button type="button" className="nav-cta" disabled={busy!==null||!(notes[asset.id]??"").trim()} onClick={()=>decide(asset,"approve")}>{busy===asset.id?t.working:t.logoApprove}</button>
          <button type="button" className="flow-secondary" disabled={busy!==null||(notes[asset.id]??"").trim().length<20} onClick={()=>decide(asset,"reject")}>{t.logoReject}</button>
        </div>
      </div>
    </article>)}
  </section>;
}

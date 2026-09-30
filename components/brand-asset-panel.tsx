"use client";

import { useEffect, useState } from "react";
import { apiPost } from "@/lib/client/api";
import { brandAssetUi, type BrandAssetUi } from "@/lib/i18n/brand-asset-ui";
import { authFlows, type AuthFlowMessages } from "@/lib/i18n/auth-flows";
import type { LegalPresentation } from "@/lib/i18n/legal-presentations";
import {
  BRAND_ASSET_LIMITS, BRAND_ASSET_PERMISSION_DISCLOSURE, BRAND_ASSET_PERMISSION_STATEMENT,
  BRAND_ASSET_PERMISSION_VERSION,
  type BrandAssetState, type BrandAssetStatus, type BrandAssetView,
} from "@/lib/business/brand-assets";

/**
 * The company logo, as the applicant sees it.
 *
 * It reports what the server decided and offers only what the server actually
 * supports. The three states a person can be in - nothing submitted, waiting for
 * a reviewer, refused with a reason - are all rendered, and an approved logo
 * says plainly that it may now be shown publicly, because that is the only thing
 * approval means.
 *
 * Every rule shown here comes from the server's own exported constants rather
 * than from a second copy: the size and dimension limits, the permission wording
 * and its version. The client checks a file against them before uploading purely
 * so the answer is immediate; the server re-decides everything from the bytes.
 */
type Upload={kind:"idle"}|{kind:"working"}|{kind:"done"}|{kind:"error";message:string};

/** Fast, local, and not authoritative - the server sniffs the bytes itself. */
const ACCEPT=BRAND_ASSET_LIMITS.mimeTypes.join(",");

/** Base64 without building one enormous argument list, which blows the stack. */
function toBase64(bytes:Uint8Array):string {
  let binary="";
  for(let index=0;index<bytes.length;index+=8192)
    binary+=String.fromCharCode(...bytes.subarray(index,index+8192));
  return btoa(binary);
}

/**
 * What the panel's own state becomes after the server accepts an upload.
 *
 * When nothing had been submitted before, there is no prior `BrandAssetStatus`
 * to spread - one has to be built from the same exported constants the rest of
 * the panel already renders from, so what is shown after the first submission
 * is exactly as truthful as what is shown after a replacement.
 */
export function afterUpload(companyId:string,prior:BrandAssetStatus|null,asset:BrandAssetView):BrandAssetStatus {
  if(prior===null)return {
    companyId, current:asset, approved:null,
    permissionVersion:BRAND_ASSET_PERMISSION_VERSION,
    permissionStatement:BRAND_ASSET_PERMISSION_STATEMENT,
    permissionDisclosure:BRAND_ASSET_PERMISSION_DISCLOSURE,
    limits:BRAND_ASSET_LIMITS,
  };
  return {...prior,current:asset};
}

function AssetSummary({asset,copy}:{asset:BrandAssetView;copy:BrandAssetUi}) {
  return <div className="brand-preview">
    {/* eslint-disable-next-line @next/next/no-img-element --
        The bytes come from our own authorization-checked route, and a pending
        logo is only readable with this person's session cookie. Next's image
        optimizer refetches the URL server-side without that cookie, so it could
        not load this at all. */}
    <img src={asset.contentPath} alt={copy.previewAlt} width={asset.width} height={asset.height}/>
    <p className="flow-note">{asset.width}×{asset.height} · {Math.ceil(asset.byteSize/1024)} KB</p>
  </div>;
}

export function BrandAssetPanel({
  companyId,initial,legal,copy=brandAssetUi.en,system=authFlows.en,
}:{
  companyId:string|null;initial:BrandAssetStatus|null;
  legal?:{presentation:LegalPresentation;notice:string};
  copy?:BrandAssetUi;
  system?:Pick<AuthFlowMessages,"offline"|"rateLimited"|"genericFailure"|"submitting">;
}) {
  const [brand,setBrand]=useState<BrandAssetStatus|null>(initial);
  const permissionStatement=legal?.presentation.content.statement??BRAND_ASSET_PERMISSION_STATEMENT;
  const permissionDisclosure=legal?.presentation.content.disclosure??BRAND_ASSET_PERMISSION_DISCLOSURE;
  const permissionLocale=legal?.presentation.displayLocale??"en";
  const permissionFallback=legal?.presentation.status==="canonical_fallback";
  const permissionDir=permissionLocale==="ar"?"rtl":"ltr";
  const [file,setFile]=useState<File|null>(null);
  const [localPreview,setLocalPreview]=useState<{url:string;width:number|null;height:number|null;error:boolean}|null>(null);
  const [permitted,setPermitted]=useState(false);
  const [upload,setUpload]=useState<Upload>({kind:"idle"});
  const maxKb=Math.floor(BRAND_ASSET_LIMITS.maxBytes/1024);
  const stateLabels:Record<BrandAssetState,string>={
    pending:copy.statePending,approved:copy.stateApproved,
    rejected:copy.stateRejected,superseded:copy.stateSuperseded,
  };
  const failures:Record<string,string>={
    empty:copy.noFile,too_large:copy.tooLarge(maxKb),unsupported_type:copy.unsupported,
    malformed:copy.malformed,invalid_encoding:copy.malformed,
    too_small:copy.tooSmall(BRAND_ASSET_LIMITS.minPixels),
    too_large_pixels:copy.tooManyPixels(BRAND_ASSET_LIMITS.maxPixels),
    permission_required:copy.permissionRequired,permission_version_stale:copy.stale,
    conflict:copy.conflict,storage_unavailable:copy.storageDown,
  };

  // Local preview only: this improves the answer before upload, but never
  // replaces the server's byte-sniffing and dimension validation.
  useEffect(()=>{
    if(!file)return;
    const url=URL.createObjectURL(file);
    let active=true;
    const image=new Image();
    image.onload=()=>{
      if(!active)return;
      const width=image.naturalWidth,height=image.naturalHeight;
      setLocalPreview({url,width,height,error:false});
      if(width<BRAND_ASSET_LIMITS.minPixels||height<BRAND_ASSET_LIMITS.minPixels)
        setUpload({kind:"error",message:copy.tooSmall(BRAND_ASSET_LIMITS.minPixels)});
      else if(width>BRAND_ASSET_LIMITS.maxPixels||height>BRAND_ASSET_LIMITS.maxPixels)
        setUpload({kind:"error",message:copy.tooManyPixels(BRAND_ASSET_LIMITS.maxPixels)});
    };
    image.onerror=()=>{if(active){setLocalPreview({url,width:null,height:null,error:true});
      setUpload({kind:"error",message:copy.malformed});}};
    image.src=url;
    return ()=>{active=false;URL.revokeObjectURL(url);};
  },[file,copy]);


  // Before submission there is no company record for a logo to belong to. Said
  // plainly rather than shown as a control that would be refused.
  if(companyId===null)return <section className="flow-panel flow-future">
    <h2>{copy.notYetTitle}</h2>
    <p className="flow-note">{copy.notYet}</p>
  </section>;

  const confirmedCompanyId=companyId;
  const current=brand?.current??null;
  const approved=brand?.approved??null;
  const working=upload.kind==="working";
  const replacing=current!==null&&current.state!=="pending";
  const localDimensionsInvalid=Boolean(localPreview&&(
    localPreview.error||
    (localPreview.width!==null&&localPreview.height!==null&&(
      localPreview.width<BRAND_ASSET_LIMITS.minPixels||
      localPreview.height<BRAND_ASSET_LIMITS.minPixels||
      localPreview.width>BRAND_ASSET_LIMITS.maxPixels||
      localPreview.height>BRAND_ASSET_LIMITS.maxPixels
    ))
  ));

  async function send(event:React.FormEvent) {
    event.preventDefault();
    if(working)return;
    if(!file) { setUpload({kind:"error",message:copy.noFile}); return; }
    if(!permitted) { setUpload({kind:"error",message:copy.permissionRequired}); return; }
    if(file.size>BRAND_ASSET_LIMITS.maxBytes) { setUpload({kind:"error",message:copy.tooLarge(maxKb)}); return; }
    setUpload({kind:"working"});
    let data:string;
    try { data=toBase64(new Uint8Array(await file.arrayBuffer())); }
    catch { setUpload({kind:"error",message:copy.malformed}); return; }
    const result=await apiPost<{asset:BrandAssetView}>("/api/business/brand-asset",
      {companyId,data,permissionAccepted:true,permissionVersion:BRAND_ASSET_PERMISSION_VERSION});
    if(result.ok) {
      setBrand(state=>afterUpload(confirmedCompanyId,state,result.data.asset));
      setFile(null);setPermitted(false);setUpload({kind:"done"});
      return;
    }
    if(result.status===0) { setUpload({kind:"error",message:system.offline}); return; }
    if(result.error==="rate_limited") { setUpload({kind:"error",message:system.rateLimited}); return; }
    if(result.status===401||result.status===403) { setUpload({kind:"error",message:copy.unauthorized}); return; }
    if(result.status===413) { setUpload({kind:"error",message:copy.tooLarge(maxKb)}); return; }
    const reason=(result.data as {reason?:unknown})?.reason;
    setUpload({kind:"error",
      message:typeof reason==="string"&&reason in failures?failures[reason]:system.genericFailure});
  }

  return <section className="flow-panel">
    <h2>{copy.title} {current&&<span className={`state-pill ${current.state==="approved"?"state-ok":"state-warn"}`}>
      {stateLabels[current.state]}</span>}</h2>
    <p className="flow-note">{copy.intro}</p>

    {current===null&&<p className="flow-note">{copy.none}</p>}
    {current&&<AssetSummary asset={current} copy={copy}/>}
    {current?.state==="pending"&&<p className="flow-note">{copy.pendingNote}</p>}
    {current?.state==="approved"&&<p className="flow-message flow-success" role="status">{copy.approvedNote}</p>}
    {current?.state==="rejected"&&<>
      <p className="flow-message flow-warn" role="status">{copy.rejectedNote}</p>
      <h3 className="flow-subhead">{copy.rejectedLabel}</h3>
      <blockquote className="flow-quote">{current.reviewNotes}</blockquote>
    </>}
    {/* The published logo is not always the one just submitted: a replacement
        waiting for review must not take the approved one down. */}
    {approved&&current&&approved.id!==current.id&&<p className="flow-note">
      {copy.livePrefix} {copy.replacingNote}</p>}

    <form className="flow-form" onSubmit={send} noValidate>
      <label className="flow-field">
        <span>{copy.choose}</span>
        <input type="file" accept={ACCEPT} disabled={working}
          onChange={event=>{setFile(event.target.files?.[0]??null);setLocalPreview(null);setUpload({kind:"idle"});}}/>
        <small>{copy.limits(maxKb,BRAND_ASSET_LIMITS.minPixels,BRAND_ASSET_LIMITS.maxPixels)}</small>
        <small>{copy.recommended}</small>
      </label>
      {file&&<p className="flow-note">{copy.selected} {file.name} · {Math.ceil(file.size/1024)} KB
        {localPreview?.width!==null&&localPreview?.height!==null?` · ${localPreview.width}×${localPreview.height}px`:""}
      </p>}
      {file&&localPreview&&!localPreview.error&&<div className="brand-preview brand-preview-local">
        {/* Local object URL; never uploaded or persisted by rendering this preview. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={localPreview.url} alt={copy.previewAlt}/>
      </div>}

      <h3 className="flow-subhead">{copy.permissionLabel}</h3>
      {permissionFallback&&legal&&<p className="flow-note">{legal.notice}</p>}
      <label className="flow-check">
        <input type="checkbox" checked={permitted} disabled={working}
          onChange={event=>setPermitted(event.target.checked)}/>
        {/* The exact wording whose version is recorded on the asset. One source,
            so what is shown and what is stored cannot drift. It says what this
            person confirms about themselves and consents to once approved, and
            nothing more: it is not a licence, and it grants Origin Trophy no
            broader right. */}
        <span lang={permissionLocale} dir={permissionDir}>{permissionStatement}</span>
      </label>
      {/* What the product then does with it, from the same source: what a
          reviewer decides, what approval publishes, and - plainly - that no
          brand-use agreement exists yet for this to be mistaken for. */}
      <p className="flow-note" lang={permissionLocale} dir={permissionDir}>{permissionDisclosure}</p>

      {upload.kind==="done"&&<p className="flow-message flow-success" role="status">{copy.submitted}</p>}
      {upload.kind==="error"&&<p className="flow-message flow-error" role="alert">{upload.message}</p>}

      <button type="submit" className="flow-secondary" disabled={working||!file||!permitted||localDimensionsInvalid}>
        {working?system.submitting:(replacing||current?.state==="pending"?copy.replaceCta:copy.submitCta)}
      </button>
    </form>
  </section>;
}

"use client";
import { useState, useSyncExternalStore } from "react";

const noSubscribe=()=>()=>{};

/**
 * The company's badge for its own website: a preview, and the code to paste -
 * a link back to this profile around the badge image, in the page's language.
 * The code is built in the browser, from this site's own address.
 */
export function BadgeOffer({slug,locale,copy}:{slug:string;locale:string;copy:{title:string;help:string;copy:string;copied:string;alt:string}}) {
  const origin=useSyncExternalStore(noSubscribe,()=>location.origin,()=>"");
  const [copied,setCopied]=useState(false);
  const profile=`${origin}/companies/${encodeURIComponent(slug)}`;
  const image=`${origin}/api/badge/${encodeURIComponent(slug)}?lang=${encodeURIComponent(locale)}`;
  const code=`<a href="${profile}"><img src="${image}" alt="${copy.alt.replace(/"/g,"&quot;")}" height="64"></a>`;
  async function copyCode() {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(()=>setCopied(false),2400); } catch { /* the code stays selectable */ }
  }
  if(!origin)return null;
  return <details className="badge-offer">
    <summary>{copy.title}</summary>
    <p>{copy.help}</p>
    {/* eslint-disable-next-line @next/next/no-img-element -- the badge is an SVG from this site, shown exactly as it will be embedded */}
    <img src={image} alt={copy.alt} height={64}/>
    <textarea readOnly value={code} rows={3} onFocus={event=>event.currentTarget.select()} aria-label={copy.title}/>
    <button type="button" onClick={copyCode}>{copied?copy.copied:copy.copy}</button>
    <span className="share-bar-status" role="status">{copied?copy.copied:""}</span>
  </details>;
}

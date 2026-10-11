"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { shareCardPng } from "@/lib/share-download";
import { shareFlow, shareLinks } from "@/lib/share";

export type ShareCopy={share:string;copy:string;copied:string;newTab:string};

const noSubscribe=()=>()=>{};
/** The size social networks show a shared image at; small enough to prepare quickly. */
const CARD={width:1200,height:630};

/**
 * Sharing, the simplest way each device allows. On a phone, one button opens
 * the system's own share sheet - Instagram, TikTok, WhatsApp, anything that is
 * installed - with the page's card image when there is one; the image is
 * prepared in the background before the tap, because a share sheet must open
 * within the tap's brief permission. Everywhere, the networks' own share links
 * and the address to copy. The visitor shares; nothing is posted by Origin
 * Trophy.
 */
export function ShareBar({path,text,copy,card}:{path:`/${string}`;text:string;copy:ShareCopy;card?:`/${string}`}) {
  // The page's full address exists only in the browser; links appear once it does.
  const origin=useSyncExternalStore(noSubscribe,()=>location.origin,()=>"");
  const [copied,setCopied]=useState(false);
  const file=useRef<File|null>(null);
  const url=origin?new URL(path,origin).href:"";

  useEffect(()=>{
    if(!card||typeof navigator.canShare!=="function")return;
    let cancelled=false;
    const prepare=async()=>{
      try {
        const response=await fetch(card,{cache:"no-store"});
        if(!response.ok)return;
        const png=await shareCardPng(await response.blob(),CARD);
        if(!cancelled)file.current=new File([png],"origin-trophy.png",{type:"image/png"});
      } catch { /* the link is shared instead */ }
    };
    const idle=(window as {requestIdleCallback?:(callback:()=>void)=>number}).requestIdleCallback;
    const handle=idle?idle(()=>{void prepare();}):window.setTimeout(()=>{void prepare();},1200);
    return ()=>{ cancelled=true; if(!idle)window.clearTimeout(handle); };
  },[card]);

  async function copyLink() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(()=>setCopied(false),2400); } catch { /* the address stays visible to copy by hand */ }
  }
  async function share() {
    const outcome=await shareFlow(navigator,{file:file.current,title:"Origin Trophy",text,url});
    if(outcome==="unsupported")await copyLink();
  }
  if(!origin)return null;
  return <div className="share-bar">
    <button type="button" className="share-bar-main" onClick={share}>{copy.share} <span aria-hidden="true">↗</span></button>
    <ul className="share-bar-links" aria-label={copy.share}>
      {shareLinks(url,text).map(link=><li key={link.network}><a href={link.href} target="_blank" rel="noopener noreferrer" data-network={link.network}>
        {link.label}<span className="sr-only"> ({copy.newTab})</span></a></li>)}
      <li><button type="button" onClick={copyLink}>{copied?copy.copied:copy.copy}</button></li>
    </ul>
    <span className="share-bar-status" role="status">{copied?copy.copied:""}</span>
  </div>;
}

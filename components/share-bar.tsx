"use client";
import { useState, useSyncExternalStore } from "react";
import { shareCardPng } from "@/lib/share-download";
import { shareLinks } from "@/lib/share";

export type ShareCopy={share:string;copy:string;copied:string};

const noSubscribe=()=>()=>{};

/**
 * Sharing, the simplest way each device allows. On a phone, one button opens
 * the system's own share sheet - Instagram, TikTok, WhatsApp, anything that is
 * installed - with the page's card image when there is one. Everywhere, the
 * networks' own share links and the address to copy. The visitor shares;
 * nothing is posted by Origin Trophy.
 */
export function ShareBar({path,text,copy,card}:{path:`/${string}`;text:string;copy:ShareCopy;card?:`/${string}`}) {
  // The page's full address exists only in the browser; links appear once it does.
  const origin=useSyncExternalStore(noSubscribe,()=>location.origin,()=>"");
  const [copied,setCopied]=useState(false);
  const url=origin?new URL(path,origin).href:"";
  async function copyLink() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(()=>setCopied(false),2400); } catch { /* the address stays visible to copy by hand */ }
  }
  async function share() {
    try {
      if(card&&navigator.canShare){
        const response=await fetch(card,{cache:"no-store"});
        if(response.ok){
          const png=await shareCardPng(await response.blob());
          const files=[new File([png],"origin-trophy.png",{type:"image/png"})];
          if(navigator.canShare({files})){ await navigator.share({files,text:`${text} ${url}`}); return; }
        }
      }
      if(navigator.share){ await navigator.share({title:"Origin Trophy",text,url}); return; }
    } catch(error) {
      if(error instanceof DOMException&&error.name==="AbortError")return;
    }
    await copyLink();
  }
  if(!origin)return null;
  return <div className="share-bar">
    <button type="button" className="share-bar-main" onClick={share}>{copy.share} <span aria-hidden="true">↗</span></button>
    <ul className="share-bar-links">
      {shareLinks(url,text).map(link=><li key={link.network}><a href={link.href} target="_blank" rel="noopener noreferrer" data-network={link.network}>{link.label}</a></li>)}
      <li><button type="button" onClick={copyLink}>{copied?copy.copied:copy.copy}</button></li>
    </ul>
    <span className="share-bar-status" role="status">{copied?copy.copied:""}</span>
  </div>;
}

"use client";
import { useEffect, useRef } from "react";

type TurnstileApi={
  render:(element:HTMLElement,options:Record<string,unknown>)=>string;
  reset:(id?:string)=>void;
  remove:(id:string)=>void;
};
declare global { interface Window { turnstile?:TurnstileApi } }

const SCRIPT="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading:Promise<void>|null=null;
function loadScript():Promise<void> {
  if(window.turnstile)return Promise.resolve();
  loading??=new Promise((resolve,reject)=>{
    const tag=document.createElement("script");
    tag.src=SCRIPT; tag.async=true; tag.defer=true;
    tag.onload=()=>resolve(); tag.onerror=()=>{loading=null;reject(new Error("turnstile_unavailable"));};
    document.head.appendChild(tag);
  });
  return loading;
}

/**
 * The Cloudflare Turnstile human check (lib/auth/turnstile.ts). Usually it
 * passes on its own and shows only a small badge; only a doubtful visitor is
 * asked to tick a box. It reports a fresh token, or "" when the token expired
 * or failed, and `resetKey` draws a new one after the server used it.
 */
export function TurnstileWidget({siteKey,locale,onToken,resetKey}:{siteKey:string;locale:string;onToken:(token:string)=>void;resetKey:number}) {
  const boxRef=useRef<HTMLDivElement>(null);
  const widgetRef=useRef<string|null>(null);
  const reportRef=useRef(onToken);
  useEffect(()=>{reportRef.current=onToken;},[onToken]);

  useEffect(()=>{
    let cancelled=false;
    loadScript().then(()=>{
      if(cancelled||!boxRef.current||!window.turnstile)return;
      widgetRef.current=window.turnstile.render(boxRef.current,{
        sitekey:siteKey,theme:"dark",language:locale,size:"flexible",
        callback:(token:string)=>reportRef.current(token),
        "expired-callback":()=>reportRef.current(""),
        "error-callback":()=>reportRef.current(""),
      });
    }).catch(()=>reportRef.current(""));
    return ()=>{cancelled=true;if(widgetRef.current&&window.turnstile)window.turnstile.remove(widgetRef.current);widgetRef.current=null;};
  },[siteKey,locale]);

  useEffect(()=>{
    if(resetKey>0&&widgetRef.current&&window.turnstile){reportRef.current("");window.turnstile.reset(widgetRef.current);}
  },[resetKey]);

  return <div ref={boxRef} className="turnstile-box"/>;
}

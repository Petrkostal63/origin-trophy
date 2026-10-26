"use client";
import { useEffect, useRef, useState } from "react";
import { SiteLink } from "@/components/site-link";
import { ShareBar, type ShareCopy } from "@/components/share-bar";
import type { RankView } from "@/lib/business/rank-server";
import type { RevealCopy } from "@/lib/i18n/rank-reveal";

/**
 * The moment a company's confirmed entry puts it on the board (founder request,
 * 2026-10-14): hundreds of points of gold light gather from every edge of the
 * screen into one place, and the company's card forms there with its real
 * position, the real neighbours above and below it, its Founding Ten place and
 * its confirmed support. Nothing is invented: every number and name is the
 * server's (lib/business/rank-server.ts), and a test payment says so.
 *
 * It plays once per position and support (remembered on this device), and the
 * panel offers to show it again. Reduced motion shows the finished card.
 */
const PARTICLES=420;

export function RankReveal({companyId,companyName,rank,copy,locale,share=null}:{companyId:string;companyName:string;rank:RankView;copy:RevealCopy;locale:string;
  /** Offered right after the reveal, while the moment is fresh; live entries only. */
  share?:{path:`/${string}`;card:`/${string}`;text:string;copy:ShareCopy}|null}) {
  const key=`ot-rank-reveal:${companyId}:${rank.rank}:${rank.supportMinor}`;
  const [open,setOpen]=useState(false);
  const [phase,setPhase]=useState<"gather"|"card"|"done">("gather");
  const canvas=useRef<HTMLCanvasElement>(null);
  const number=(n:number)=>new Intl.NumberFormat(locale).format(n);
  const money=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"}).format(rank.supportMinor/100);

  useEffect(()=>{
    let seen=false;
    try{seen=localStorage.getItem(key)==="1";}catch{/* private mode: play it */}
    if(seen)return;
    const timer=setTimeout(()=>setOpen(true),400);
    return ()=>clearTimeout(timer);
  },[key]);

  useEffect(()=>{
    if(!open)return;
    try{localStorage.setItem(key,"1");}catch{/* nothing to remember with */}
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const node=canvas.current, ctx=node?.getContext("2d");
    if(reduced||!node||!ctx){setPhase("done");return;}
    setPhase("gather");
    const ratio=Math.min(devicePixelRatio||1,2), w=innerWidth, h=innerHeight;
    node.width=w*ratio; node.height=h*ratio; ctx.scale(ratio,ratio);
    const cx=w/2, cy=h*0.42;
    // Each point starts beyond an edge and lands on the outline of the card.
    const card={w:Math.min(420,w*0.82),h:150};
    const points=Array.from({length:PARTICLES},(_,i)=>{
      const angle=Math.random()*Math.PI*2, far=Math.hypot(w,h)*0.6*(0.8+Math.random()*0.5);
      const t=i/PARTICLES, side=Math.floor(t*4), along=(t*4)%1;
      const tx=side===0?cx-card.w/2+along*card.w:side===1?cx+card.w/2:side===2?cx+card.w/2-along*card.w:cx-card.w/2;
      const ty=side===0?cy-card.h/2:side===1?cy-card.h/2+along*card.h:side===2?cy+card.h/2:cy+card.h/2-along*card.h;
      return {sx:cx+Math.cos(angle)*far,sy:cy+Math.sin(angle)*far,tx,ty,delay:Math.random()*0.6,curve:(Math.random()-0.5)*0.9,size:0.8+Math.random()*1.8};
    });
    const start=performance.now(); let frame=0;
    const draw=(now:number)=>{
      const t=(now-start)/1000;
      ctx.clearRect(0,0,w,h);
      ctx.globalCompositeOperation="lighter";
      for(const p of points) {
        const k=Math.min(1,Math.max(0,(t-p.delay)/1.6)), e=1-Math.pow(1-k,3);
        // A gentle arc, not a straight line: the light swirls in.
        const mx=(p.sx+p.tx)/2+(p.ty-p.sy)*p.curve, my=(p.sy+p.ty)/2-(p.tx-p.sx)*p.curve;
        const x=(1-e)*(1-e)*p.sx+2*(1-e)*e*mx+e*e*p.tx, y=(1-e)*(1-e)*p.sy+2*(1-e)*e*my+e*e*p.ty;
        const glow=t>2.3?Math.max(0,1-(t-2.3)/0.8):1;
        ctx.fillStyle=`rgba(241,217,164,${0.85*glow})`;
        ctx.beginPath(); ctx.arc(x,y,p.size*(1+(1-e)*0.6),0,Math.PI*2); ctx.fill();
      }
      ctx.globalCompositeOperation="source-over";
      if(t>2.0)setPhase(prev=>prev==="gather"?"card":prev);
      if(t>3.2){setPhase("done");return;}
      frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(frame);
  },[open,key]);

  useEffect(()=>{
    if(!open)return;
    const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};
    document.addEventListener("keydown",onKey);
    return ()=>document.removeEventListener("keydown",onKey);
  },[open]);

  return <>
    <button type="button" className="flow-primary-link rank-reveal-replay" onClick={()=>setOpen(true)}>{copy.replay}</button>
    {open&&<div className={"rank-reveal rank-reveal-"+phase} role="dialog" aria-modal="true" aria-labelledby="rank-reveal-title">
      <canvas ref={canvas} className="rank-reveal-canvas" aria-hidden="true"/>
      <div className="rank-reveal-stage">
        <p className="rank-reveal-kicker">{copy.kicker}</p>
        <div className="rank-reveal-card">
          <span className="rank-reveal-rank" id="rank-reveal-title">{copy.place.replace("{n}",number(rank.rank))}</span>
          <span className="rank-reveal-name">{companyName}</span>
          <span className="rank-reveal-of">{copy.of.replace("{n}",number(rank.total))}</span>
        </div>
        <ol className="rank-reveal-rows">
          {rank.rows.map(row=><li key={row.rank} className={row.own?"own":undefined}>
            <span>#{number(row.rank)}</span><strong>{row.own?companyName:row.name}</strong><em>{new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"}).format(row.supportMinor/100)}</em>
          </li>)}
        </ol>
        <p className="rank-reveal-facts">
          {rank.foundingTen&&rank.foundingOrdinal!==null&&<span className="rank-reveal-badge">{copy.founding.replace("{n}",number(rank.foundingOrdinal))}</span>}
          <span>{copy.support}: <strong>{money}</strong></span>
        </p>
        {rank.test&&<p className="rank-reveal-test">{copy.test}</p>}
        <p className="rank-reveal-note">{copy.note}</p>
        <div className="flow-actions">
          {share&&<ShareBar path={share.path} card={share.card} text={share.text} copy={share.copy}/>}
          <SiteLink href="/rankings" className="nav-cta">{copy.board} ↗</SiteLink>
          <button type="button" className="flow-secondary" onClick={()=>setOpen(false)}>{copy.close}</button>
        </div>
      </div>
    </div>}
  </>;
}

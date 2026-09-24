"use client";
import { useEffect, useRef, useState } from "react";

export type WorldChoice={title:string;business:string;businessDesc:string;person:string;personDesc:string;later:string};
export type World="business"|"person"|"browse";

/**
 * The cookie that remembers which world a visitor chose. A company or an
 * individual is remembered for a year; "just looking" only for this visit, so
 * the question comes back next time rather than being lost.
 */
export function worldCookie(world:World,secure:boolean):string {
  return `ot-world=${world}; Path=/${world==="browse"?"":"; Max-Age=31536000"}; SameSite=Lax${secure?"; Secure":""}`;
}

/**
 * The intro, and on a first visit the question that follows it.
 *
 * A visitor who has not yet said whether they are here as a company or as an
 * individual is asked once the mark has drawn itself. The answer only decides
 * where they go. It is not an account and it grants nothing. A company stays on
 * this page, the companies' board. An individual goes to /people, a board of
 * their own that is never mixed with companies. "Just looking" closes the
 * question for this visit.
 *
 * While the question is open it is a real dialog: the page behind it is inert,
 * focus moves to the question once it appears, and Escape means "just looking".
 */
export function BrandIntro({skip,replay,choice}:{skip:string;replay:string;choice?:WorldChoice}) {
  const [iteration,setIteration]=useState(0);
  const [asking,setAsking]=useState(Boolean(choice));
  const overlay=useRef<HTMLDivElement>(null);
  const question=useRef<HTMLHeadingElement>(null);
  const dismiss=()=>overlay.current?.classList.add("intro-dismissed");

  const choose=(world:World)=>{
    document.cookie=worldCookie(world,location.protocol==="https:");
    setAsking(false);
    if(world==="person"){location.assign("/people");return;}
    dismiss();
  };

  useEffect(()=>{
    const own=overlay.current;
    if(!asking||!own)return;
    const behind=[...document.querySelectorAll("body > *, main > *")]
      .filter(element=>element!==own&&!element.contains(own)&&!own.contains(element));
    behind.forEach(element=>element.setAttribute("inert",""));
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer=setTimeout(()=>question.current?.focus(),reduced?100:2000);
    const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")choose("browse");};
    document.addEventListener("keydown",onKey);
    return ()=>{
      behind.forEach(element=>element.removeAttribute("inert"));
      clearTimeout(timer);
      document.removeEventListener("keydown",onKey);
    };
  // `choose` is recreated each render but only ever writes a cookie and state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[asking,iteration]);

  return <>
    <div key={iteration} ref={overlay}
      className={`brand-intro brand-intro-sequence${asking?" brand-intro-choice":""}`}
      role={asking?"dialog":undefined} aria-modal={asking?true:undefined}
      aria-labelledby={asking?"intro-choice-title":undefined}
      onAnimationEnd={e=>{if(!asking&&e.target===e.currentTarget)dismiss();}}>
      <div className="intro-world" aria-hidden="true"/>
      <div className="intro-art" aria-hidden="true">
        <svg className="intro-mark" viewBox="0 0 512 512">
          <g fill="none" stroke="currentColor" strokeWidth="2.5">
            <path pathLength="1" d="M311 126C247 64 143 95 107 173C60 274 117 379 211 385C246 388 273 378 298 357C275 370 251 376 222 374C134 368 83 277 117 186C146 109 236 82 292 126Z"/>
            <path pathLength="1" d="M326 151C361 198 370 287 322 332L322 349C382 304 389 215 326 151Z"/>
            <path pathLength="1" d="M155 136L377 136Q394 136 415 128L389 156Q385 143 360 143L309 143L309 366Q309 392 337 397L259 397Q287 392 287 366L287 172Q287 146 259 144Z"/>
            <circle cx="203" cy="249" r="14" pathLength="1"/>
          </g>
        </svg>
        <span className="intro-name" translate="no">ORIGIN TROPHY</span>
      </div>
      {asking&&choice
        ?<div className="intro-choice">
            <h2 id="intro-choice-title" ref={question} tabIndex={-1}>{choice.title}</h2>
            <div className="intro-choice-options">
              <button type="button" onClick={()=>choose("business")}>
                <strong>{choice.business}</strong><span>{choice.businessDesc}</span>
              </button>
              <button type="button" onClick={()=>choose("person")}>
                <strong>{choice.person}</strong><span>{choice.personDesc}</span>
              </button>
            </div>
            <button type="button" className="intro-choice-later" onClick={()=>choose("browse")}>{choice.later}</button>
          </div>
        :<button type="button" className="intro-skip" onClick={dismiss}>{skip} ↗</button>}
    </div>
    <button type="button" className="intro-replay" onClick={()=>setIteration(i=>i+1)}>{replay} ↻</button>
  </>;
}

"use client";
import { ArrivalSequence, type ArrivalCopy } from "./arrival-sequence";
import { useEffect, useRef, useState } from "react";
import { VisionSequence, type VisionCopy } from "./vision-sequence";

export type WorldChoice={title:string;business:string;businessDesc:string;person:string;personDesc:string;later:string};
export type World="business"|"person"|"browse";
/**
 * What the first-visit vision needs to say something true: whether the world's
 * first place on the companies' board is already taken (the board is one world
 * ranking), and the visitor's country name (from the request, never stored),
 * which is atmosphere only and never part of a claim. The individuals' board has
 * no listings yet, so for an individual first place is free.
 */
export type VisionFacts={copy:VisionCopy;locale:string;country:string|null;businessTaken:boolean};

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
 * individual is asked once the mark has drawn itself - or, with the arrival,
 * where the arrival lands, over the real Earth as the count reaches one,
 * rather than on a page of its own after it. The answer only decides
 * where they go. It is not an account and it grants nothing. A company or an
 * individual is then shown the vision - picture yourself at number one - and
 * from there goes on: a company to the join page or the companies' board, an
 * individual to account creation or /people. "Just looking" closes it all for
 * this visit.
 *
 * While the question or the vision is open it is a real dialog: the page
 * behind it is inert, focus moves to its heading once it appears, and Escape
 * means "just looking" or "continue".
 */
export function BrandIntro({skip,replay,choice,vision,arrival}:{skip:string;replay:string;choice?:WorldChoice;vision?:VisionFacts;arrival?:ArrivalCopy}) {
  const [iteration,setIteration]=useState(0);
  const [dismissed,setDismissed]=useState(false);
  const [stage,setStage]=useState<"arrival"|"ask"|"vision"|"done">(arrival?"arrival":choice?"ask":"done");
  const [world,setWorld]=useState<"business"|"person">("business");
  const overlay=useRef<HTMLDivElement>(null);
  const dismiss=()=>setDismissed(true);
  const open=stage!=="done"&&!dismissed;

  const proceed=(to:"business"|"person"=world)=>{
    setStage("done");
    if(to==="person"){location.assign("/people");return;}
    dismiss();
  };

  const finishArrival=()=>{if(choice)setStage("ask");else{setStage("done");dismiss();}};

  const choose=(chosen:World)=>{
    document.cookie=worldCookie(chosen,location.protocol==="https:");
    if(chosen==="browse"){setStage("done");dismiss();return;}
    if(vision&&!arrival){setWorld(chosen);setStage("vision");return;}
    proceed(chosen);
  };

  useEffect(()=>{
    const own=overlay.current;
    if(!open||!own)return;
    const previousFocus=document.activeElement;
    const previousOverflow=document.body.style.overflow;document.body.style.overflow="hidden";
    const behind=[...document.querySelectorAll("body > *, main > *")]
      .filter(element=>element!==own&&!element.contains(own)&&!own.contains(element));
    behind.forEach(element=>element.setAttribute("inert",""));
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const heading=stage==="arrival"?"arrival-title":stage==="ask"?"intro-choice-title":"intro-vision-title";
    const timer=setTimeout(()=>document.getElementById(heading)?.focus({preventScroll:true}),reduced||stage==="vision"||stage==="arrival"?100:2000);
    const onKey=(event:KeyboardEvent)=>{
      if(event.key!=="Escape")return;
      // An arrival carrying the question handles Escape itself (arrival-sequence.tsx).
      if(stage==="arrival"){if(!choice)finishArrival();}else if(stage==="ask")choose("browse");else proceed();
    };
    document.addEventListener("keydown",onKey);
    return ()=>{
      behind.forEach(element=>element.removeAttribute("inert"));
      document.body.style.overflow=previousOverflow;
      if(previousFocus instanceof HTMLElement&&previousFocus.isConnected)previousFocus.focus({preventScroll:true});
      clearTimeout(timer);
      document.removeEventListener("keydown",onKey);
    };
  // `choose` and `proceed` are recreated each render but only write a cookie,
  // state, or the location.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[stage,iteration,open]);

  return <>
    <noscript><style>{".brand-intro-sequence,.intro-replay{display:none!important}"}</style></noscript>
    <div key={iteration} ref={overlay}
      className={`brand-intro brand-intro-sequence${stage==="arrival"?" brand-intro-arrival":""}${dismissed?" intro-dismissed":""}${open?" brand-intro-choice":""}${stage==="vision"?" brand-intro-vision":""}`}
      role={open?"dialog":undefined} aria-modal={open?true:undefined}
      aria-labelledby={stage==="arrival"?"arrival-title":stage==="ask"?"intro-choice-title":stage==="vision"?"intro-vision-title":undefined}
      onAnimationEnd={e=>{if(!open&&e.target===e.currentTarget)dismiss();}}>
      <div className="intro-world" aria-hidden="true"/>
      <div className="intro-art" aria-hidden="true">
        <svg className="intro-mark" viewBox="0 0 200 200">
          {/* The orbit mark (public/brand/ot-mark.svg), drawn line by line. */}
          <defs>
            <mask id="intro-behind" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><rect width="200" height="200" fill="#fff"/><rect x="86" y="36" width="28" height="48" fill="#000"/></mask>
            <mask id="intro-before" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><rect width="200" height="200" fill="#fff"/><path d="M115.5 130.3 A80 34 -24 0 1 84.6 141.2" fill="none" stroke="#000" strokeWidth="18"/></mask>
          </defs>
          <g fill="none" stroke="currentColor" strokeLinecap="round">
            <path pathLength="1" strokeWidth="5" d="M26.9 132.5 A80 34 -24 0 1 173.1 67.5" mask="url(#intro-behind)"/>
            <g mask="url(#intro-before)"><path pathLength="1" strokeWidth="9" strokeLinecap="butt" d="M100 50 V166"/><path pathLength="1" strokeWidth="9" strokeLinecap="butt" d="M60 50 H140"/></g>
            <path pathLength="1" strokeWidth="5" d="M173.1 67.5 A80 34 -24 0 1 26.9 132.5"/>
          </g>
          <circle className="intro-mark-point" cx="169.6" cy="62.6" r="7" pathLength="1" fill="none" stroke="currentColor" strokeWidth="2"/>
        </svg>
        <span className="intro-name" translate="no">ORIGIN TROPHY</span>
      </div>
      {stage==="arrival"&&arrival?<ArrivalSequence key={iteration} copy={arrival} onProceed={finishArrival}
          choice={choice?{...choice,onChoose:choose}:undefined}/>:stage==="ask"&&choice
        ?<div className="intro-choice">
            <h2 id="intro-choice-title" tabIndex={-1}>{choice.title}</h2>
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
        :stage==="vision"&&vision
          ?<VisionSequence copy={vision.copy} locale={vision.locale} country={vision.country}
              taken={world==="business"&&vision.businessTaken}
              ctaHref={world==="business"?"/join":"/sign-up"} onProceed={()=>proceed()}/>
          :<button type="button" className="intro-skip" onClick={dismiss}>{skip} ↗</button>}
    </div>
    <button type="button" className="intro-replay" onClick={()=>{setDismissed(false);setIteration(i=>i+1);if(arrival)setStage("arrival");}}>{replay} ↻</button>
  </>;
}

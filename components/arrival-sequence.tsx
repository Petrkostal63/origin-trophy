"use client";
import { useEffect, useRef, useState } from "react";
import { CinematicFlight } from "./cinematic-flight";
import { createArrivalClock } from "@/lib/arrival-clock";
import { InterfaceAudio } from "@/lib/interface-audio";
import { arrivalFrame, ARRIVAL_DURATION_MS, POPULATION_ESTIMATE } from "@/lib/arrival-timeline";
export type ArrivalCopy = {
  locale:string; imagine:string; people:string; one:string; invitation:string;
  proceed:string; skip:string; pause:string; resume:string; disclosure:string; sound:string; unavailable:string;
};
/**
 * The question a first-time visitor answers where the arrival lands - company,
 * individual, or just looking (see BrandIntro). Asked over the real Earth at
 * the moment the count reaches one, instead of on a page of its own after it.
 */
export type ArrivalChoice={
  title:string; business:string; businessDesc:string; person:string; personDesc:string; later:string;
  onChoose(world:"business"|"person"|"browse"):void;
};
/** The longest the arrival waits for the sky to be able to draw its opening before starting without it. */
const SKY_WAIT_MS=1500;
/** A skippable artistic metaphor. Never a launch timer, reservation or site-member count. */
export function ArrivalSequence({copy,onProceed,choice}:{copy:ArrivalCopy;onProceed:()=>void;choice?:ArrivalChoice}) {
  const [frame,setFrame]=useState(()=>arrivalFrame(0));
  // Seconds into the arrival, for the sky's opening (lib/sky/origin.ts); Infinity once landed.
  const [originAt,setOriginAt]=useState(0);
  // Whether the sky can draw yet, and whether the clock has started.
  const [live,setLive]=useState(false),[running,setRunning]=useState(false);
  const [paused,setPaused]=useState(false);
  const clock=useRef<ReturnType<typeof createArrivalClock>|null>(null);
  const [sound,setSound]=useState(false),[soundError,setSoundError]=useState(false);
  const audio=useRef<InterfaceAudio|null>(null);
  const begin=useRef(()=>{}), land=useRef(()=>{});
  const question=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    const engine=new InterfaceAudio(()=>new AudioContext());audio.current=engine;
    let waiting=0,begun=false;
    const query=matchMedia("(prefers-reduced-motion: reduce)");
    const finish=()=>{
      begun=true;clearTimeout(waiting);setRunning(true);
      setFrame(arrivalFrame(ARRIVAL_DURATION_MS));setOriginAt(Infinity);engine.play("metal",performance.now(),!document.hidden);
    };
    const timer=createArrivalClock({requestFrame:requestAnimationFrame,cancelFrame:cancelAnimationFrame,
      onTick:elapsed=>{setFrame(arrivalFrame(elapsed));setOriginAt(elapsed/1000);},
      onFinish:finish});
    clock.current=timer;
    const change=()=>{if(query.matches)timer.finish();};
    // The clock starts once the sky can draw the opening, so a slow first load
    // never starts the story halfway through its bang - or, if the sky is slow
    // or cannot draw at all, after a short wait, without it.
    begin.current=()=>{if(begun)return;begun=true;clearTimeout(waiting);setRunning(true);timer.start();};
    land.current=()=>timer.finish();
    if(query.matches)timer.finish();else waiting=window.setTimeout(()=>begin.current(),SKY_WAIT_MS);
    const silence=()=>{if(document.hidden){engine.disable();setSound(false);}};
    query.addEventListener("change",change);document.addEventListener("visibilitychange",silence);
    return()=>{
      begin.current=()=>{};land.current=()=>{};timer.dispose();clock.current=null;clearTimeout(waiting);
      query.removeEventListener("change",change);document.removeEventListener("visibilitychange",silence);engine.dispose();audio.current=null;
    };
  },[]);
  useEffect(()=>{if(live)begin.current();},[live]);
  useEffect(()=>{clock.current?.setPaused(paused);},[paused]);
  const finished=frame.phase==="landed", asking=Boolean(choice);
  // The film speaks twice before it lands: "imagine" while the galaxy rises,
  // then "only one will be first" from the sunrise on (lib/sky/cinematic.ts).
  const act=finished||originAt>=5.4?2:originAt<4.6?1:0;
  // Where there is a question, skipping or Escape goes to it, never past it:
  // the first press lands the arrival and shows the question, and Escape at
  // the question means "just looking", as it did on its old page.
  const onChoose=choice?.onChoose;
  useEffect(()=>{
    if(!onChoose)return;
    const onKey=(event:KeyboardEvent)=>{if(event.key!=="Escape")return;if(finished)onChoose("browse");else land.current();};
    document.addEventListener("keydown",onKey);
    return()=>document.removeEventListener("keydown",onKey);
  },[onChoose,finished]);
  // Keyboard and screen-reader users are taken to the question when it
  // appears, unless they have already moved on to something else.
  useEffect(()=>{
    if(!finished||!asking)return;
    const active=document.activeElement;
    if(!active||active===document.body||active.id==="arrival-title")question.current?.focus({preventScroll:true});
  },[finished,asking]);
  async function toggleSound(){
    setSoundError(false);
    if(sound){audio.current?.disable();setSound(false);return;}
    const ready=await audio.current?.enable();setSound(Boolean(ready));setSoundError(!ready);
    if(ready)audio.current?.play("glass",performance.now());
  }
  return <div className={"arrival-sequence arrival-"+frame.phase+" arrival-cinematic arrival-act-"+act+(running?"":" arrival-waiting")+(live?" arrival-live":"")+(asking?" arrival-asking":"")+(paused?" arrival-paused":"")}>
    {/* The gold seed: a stand-in while the sky loads, and the whole opening where it cannot draw. */}
    <div className="origin-birth" aria-hidden="true"><span/><i/><b/></div>
    <CinematicFlight elapsed={originAt} pause={copy.pause} resume={copy.resume} onLive={setLive} onPauseChange={setPaused}/>
    <div className="arrival-content">
      <p className="arrival-brand" translate="no">ORIGIN TROPHY</p>
      <h2 id="arrival-title" tabIndex={-1}>{act===2?copy.one:copy.imagine}</h2>
      <p className="sr-only">{copy.people}: ≈ {new Intl.NumberFormat(copy.locale).format(POPULATION_ESTIMATE)}. {copy.one}</p>
      <div className="arrival-reveal" aria-hidden={!finished} inert={!finished}>
        <p className="arrival-invitation">{copy.invitation}</p>
        <p className="arrival-disclosure">{copy.disclosure}</p>
        {choice
          ?<div className="arrival-choice">
              <h3 id="intro-choice-title" className="arrival-choice-title" tabIndex={-1} ref={question}>{choice.title}</h3>
              <div className="arrival-choice-options" role="group" aria-labelledby="intro-choice-title">
                <button type="button" onClick={()=>choice.onChoose("business")}><strong>{choice.business}</strong><span>{choice.businessDesc}</span></button>
                <button type="button" onClick={()=>choice.onChoose("person")}><strong>{choice.person}</strong><span>{choice.personDesc}</span></button>
              </div>
              <button type="button" className="arrival-choice-later" onClick={()=>choice.onChoose("browse")}>{choice.later}</button>
            </div>
          :<button type="button" className="nav-cta" onClick={onProceed}>{copy.proceed}<span aria-hidden="true">↗</span></button>}
      </div>
    </div>
    {/* The count, small, under the film: eight billion people down to the one. */}
    <div className="arrival-count" aria-hidden="true">
      <p className="arrival-label">{finished?"\u00a0":copy.people}</p>
      <p className="arrival-number" dir="ltr">{frame.phase==="population"?"≈ ":""}{new Intl.NumberFormat(copy.locale).format(frame.value)}</p>
    </div>
    <a className="arrival-source" href="https://population.un.org/wpp/" target="_blank" rel="noreferrer">UN · 2024 · ≈ 8.2 × 10⁹</a>
    <div className="arrival-controls">
      <button type="button" data-audio-toggle aria-pressed={sound} onClick={toggleSound}>{sound?"♫":"♪"} {copy.sound}</button>
      {/* With a question waiting, skipping goes to it; once it is showing, its
          own "just looking" is the way out, so this one steps aside. */}
      {!(asking&&finished)&&<button type="button" onClick={asking?()=>land.current():onProceed}>{copy.skip} ↗</button>}
    </div>
    {soundError&&<p className="arrival-sound-error" role="status">{copy.unavailable}</p>}
  </div>;
}

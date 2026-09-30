"use client";
import { useEffect, useRef, useState } from "react";
import { OrbitalPlanet } from "./orbital-planet";
import { InterfaceAudio } from "@/lib/interface-audio";
import { arrivalApproach, arrivalFrame, ARRIVAL_DURATION_MS, POPULATION_ESTIMATE } from "@/lib/arrival-timeline";
export type ArrivalCopy = {
  locale:string; imagine:string; people:string; one:string; invitation:string;
  proceed:string; skip:string; pause:string; resume:string; disclosure:string; sound:string; unavailable:string;
};
/** The longest the arrival waits for the sky to be able to draw its opening before starting without it. */
const SKY_WAIT_MS=1500;
/** A skippable artistic metaphor. Never a launch timer, reservation or site-member count. */
export function ArrivalSequence({copy,onProceed}:{copy:ArrivalCopy;onProceed:()=>void}) {
  const [frame,setFrame]=useState(()=>arrivalFrame(0));
  const [approach,setApproach]=useState(0);
  // Seconds into the arrival, for the sky's opening (lib/sky/origin.ts); Infinity once landed.
  const [originAt,setOriginAt]=useState(0);
  // Whether the sky can draw yet, and whether the clock has started.
  const [live,setLive]=useState(false),[running,setRunning]=useState(false);
  const [sound,setSound]=useState(false),[soundError,setSoundError]=useState(false);
  const audio=useRef<InterfaceAudio|null>(null);
  const begin=useRef(()=>{});
  useEffect(()=>{
    const engine=new InterfaceAudio(()=>new AudioContext());audio.current=engine;
    let raf=0,start:number|undefined,waiting=0,begun=false;
    const query=matchMedia("(prefers-reduced-motion: reduce)");
    const finish=()=>{
      begun=true;cancelAnimationFrame(raf);clearTimeout(waiting);setRunning(true);
      setFrame(arrivalFrame(ARRIVAL_DURATION_MS));setApproach(1);setOriginAt(Infinity);engine.play("metal",performance.now(),!document.hidden);
    };
    const change=()=>{if(query.matches)finish();};
    const tick=(now:number)=>{
      start??=now;const elapsed=now-start,next=arrivalFrame(elapsed);
      setFrame(next);setApproach(arrivalApproach(elapsed));setOriginAt(elapsed/1000);
      if(next.phase==="landed")finish();else raf=requestAnimationFrame(tick);
    };
    // The clock starts once the sky can draw the opening, so a slow first load
    // never starts the story halfway through its bang - or, if the sky is slow
    // or cannot draw at all, after a short wait, without it.
    begin.current=()=>{if(begun)return;begun=true;clearTimeout(waiting);setRunning(true);raf=requestAnimationFrame(tick);};
    if(query.matches)finish();else waiting=window.setTimeout(()=>begin.current(),SKY_WAIT_MS);
    const silence=()=>{if(document.hidden){engine.disable();setSound(false);}};
    query.addEventListener("change",change);document.addEventListener("visibilitychange",silence);
    return()=>{
      begin.current=()=>{};cancelAnimationFrame(raf);clearTimeout(waiting);
      query.removeEventListener("change",change);document.removeEventListener("visibilitychange",silence);engine.dispose();audio.current=null;
    };
  },[]);
  useEffect(()=>{if(live)begin.current();},[live]);
  async function toggleSound(){
    setSoundError(false);
    if(sound){audio.current?.disable();setSound(false);return;}
    const ready=await audio.current?.enable();setSound(Boolean(ready));setSoundError(!ready);
    if(ready)audio.current?.play("glass",performance.now());
  }
  const finished=frame.phase==="landed";
  return <div className={"arrival-sequence arrival-"+frame.phase+(running?"":" arrival-waiting")+(live?" arrival-live":"")}>
    {/* The gold seed: a stand-in while the sky loads, and the whole opening where it cannot draw. */}
    <div className="origin-birth" aria-hidden="true"><span/><i/><b/></div>
    <OrbitalPlanet pause={copy.pause} resume={copy.resume} priority={1} approach={approach} centre origin={originAt} onLive={setLive}/>
    <div className="arrival-content">
      <p className="arrival-brand" translate="no">ORIGIN TROPHY</p>
      <h2 id="arrival-title" tabIndex={-1}>{copy.imagine}</h2>
      <p className="arrival-label">{finished?copy.one:frame.phase==="population"?copy.people:"\u00a0"}</p>
      <p className="arrival-number" dir="ltr" aria-hidden="true">{frame.phase==="population"?"≈ ":""}{new Intl.NumberFormat(copy.locale).format(frame.value)}</p>
      <p className="sr-only">{copy.people}: ≈ {new Intl.NumberFormat(copy.locale).format(POPULATION_ESTIMATE)}. {copy.one}</p>
      <div className="arrival-reveal" aria-hidden={!finished} inert={!finished}>
        <p className="arrival-invitation">{copy.invitation}</p>
        <p className="arrival-disclosure">{copy.disclosure}</p>
        <button type="button" className="nav-cta" onClick={onProceed}>{copy.proceed}<span aria-hidden="true">↗</span></button>
      </div>
    </div>
    <a className="arrival-source" href="https://population.un.org/wpp/" target="_blank" rel="noreferrer">UN · 2024 · ≈ 8.2 × 10⁹</a>
    <div className="arrival-controls">
      <button type="button" data-audio-toggle aria-pressed={sound} onClick={toggleSound}>{sound?"♫":"♪"} {copy.sound}</button>
      <button type="button" onClick={onProceed}>{copy.skip} ↗</button>
    </div>
    {soundError&&<p className="arrival-sound-error" role="status">{copy.unavailable}</p>}
  </div>;
}

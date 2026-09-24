"use client";
import { useEffect, useState } from "react";
import { EmptyPodium } from "./empty-podium";
import { SiteLink, type SitePath } from "./site-link";

export type VisionCopy={imagine:string;people:string;one:string;free:string;taken:string;win:string;you:string;
  cta:string;proceed:string};

/**
 * Roughly how many people there are on Earth: the UN World Population Prospects
 * put mid-2025 at about 8.23 billion, rounded down here to a figure that is
 * visibly round, and shown with "≈" so it never passes for a live count. It is
 * the one big number the vision shows, and it is labelled as what it is -
 * people on Earth - never as competitors on a board.
 */
export const WORLD_POPULATION=8_200_000_000;
const COUNTDOWN_MS=3400;

/**
 * Where the countdown stands after `elapsed` milliseconds: it falls through
 * every order of magnitude - billions, millions, thousands - fast at first and
 * slower at the end, so the last few numbers are seen one by one before 1.
 */
export function countdownValue(elapsed:number,from=WORLD_POPULATION,duration=COUNTDOWN_MS):number {
  const progress=Math.min(1,Math.max(0,elapsed/duration));
  const eased=1-Math.pow(1-progress,1.7);
  return Math.max(1,Math.round(Math.exp(Math.log(from)*(1-eased))));
}

/**
 * The line above the big number. It only ever stands next to a number it is
 * true of: "people on Earth" beside the world's population, "only one will be
 * first" beside 1, and nothing while the number is on its way down.
 */
export function counterLabel(copy:Pick<VisionCopy,"people"|"one">,value:number,landed:boolean):string|null {
  if(landed)return copy.one;
  return value===WORLD_POPULATION?copy.people:null;
}

/**
 * The first-visit sequence after "Where do you belong?": out of everyone on
 * Earth, only one is first - picture it being you.
 *
 * It is imagination and says so before anything moves ("Picture it."). The big
 * number is the world's population, marked as approximate, counting down to
 * one, labelled as such only while it is that number; it is never a position
 * and never a count of anyone on our boards. When it reaches one, the visitor's
 * token lands on the podium's first place and the gold opens around it. The one
 * claim it then makes is true of the real board, which is one world ranking:
 * world number one is free, or taken. The visitor's country, when known, is
 * only a heading - atmosphere, never a claim about a country's place.
 */
export function VisionSequence({copy,locale,country,taken,ctaHref,onProceed}:{
  copy:VisionCopy;locale:string;country:string|null;taken:boolean;ctaHref:SitePath;onProceed:()=>void;
}) {
  // Mounted only once the visitor has answered, never server-rendered or
  // hydrated, so the motion preference can be read while initialising. Under
  // reduced motion the sequence starts, and stays, at its end.
  const [still]=useState(()=>typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [value,setValue]=useState(still?1:WORLD_POPULATION);
  const [landed,setLanded]=useState(still);

  useEffect(()=>{
    if(still)return;
    let frame=0;let start=0;
    const delay=setTimeout(()=>{
      const tick=(now:number)=>{
        if(!start)start=now;
        const next=countdownValue(now-start);
        setValue(next);
        if(next>1)frame=requestAnimationFrame(tick);else setLanded(true);
      };
      frame=requestAnimationFrame(tick);
    },600);
    return ()=>{clearTimeout(delay);cancelAnimationFrame(frame);};
  },[still]);

  const claim=taken?copy.taken:copy.free;
  const label=counterLabel(copy,value,landed);
  return <div className={`vision${landed?" vision-landed":" vision-counting"}`}>
    {country&&<p className="vision-country">{country}</p>}
    <h2 id="intro-vision-title" className="vision-imagine" tabIndex={-1}>{copy.imagine}</h2>
    {/* An empty label keeps its line, so nothing below it jumps. */}
    <p className="vision-counter-label" aria-hidden={label?undefined:true}>{label??" "}</p>
    <p className="vision-counter" aria-hidden="true">
      {value===WORLD_POPULATION&&<span className="vision-approx">≈</span>}
      {new Intl.NumberFormat(locale).format(value)}
    </p>
    <div className="vision-stage"><EmptyPodium locale={locale} claimant={copy.you}/></div>
    <p className="vision-win">{copy.win}</p>
    <p className="vision-place">{claim}</p>
    <div className="vision-actions">
      <SiteLink href={ctaHref} className="nav-cta hero-entry">{copy.cta}<span aria-hidden="true">↗</span></SiteLink>
      <button type="button" className="intro-choice-later" onClick={onProceed}>{copy.proceed}</button>
    </div>
  </div>;
}

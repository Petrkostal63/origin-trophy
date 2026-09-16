"use client";
import { useRef, useState } from "react";
export function BrandIntro({skip,replay}:{skip:string;replay:string}) {
  const [iteration,setIteration]=useState(0);
  const overlay=useRef<HTMLDivElement>(null);
  const dismiss=()=>overlay.current?.classList.add("intro-dismissed");
  return <>
    <div key={iteration} ref={overlay} className="brand-intro brand-intro-sequence" onAnimationEnd={e=>{if(e.target===e.currentTarget)dismiss();}}>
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
      <button type="button" className="intro-skip" onClick={dismiss}>{skip} ↗</button>
    </div>
    <button type="button" className="intro-replay" onClick={()=>setIteration(i=>i+1)}>{replay} ↻</button>
  </>;
}

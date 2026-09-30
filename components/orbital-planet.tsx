"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { attach, update, type Host } from "@/lib/sky/broker";

function subscribeMotion(notify:()=>void){const query=matchMedia("(prefers-reduced-motion: reduce)");query.addEventListener("change",notify);return()=>query.removeEventListener("change",notify);}
function subscribeWide(notify:()=>void){const query=matchMedia("(min-width: 900px)");query.addEventListener("change",notify);return()=>query.removeEventListener("change",notify);}

/**
 * A place on the page that shows the real sky. The scene itself is shared
 * (lib/sky/broker.ts): whichever host ranks highest holds the one canvas, so the
 * arrival and the hero never run two renderers or load textures twice.
 *
 * The static NASA globe stays underneath until the scene has drawn, and is all
 * that shows without WebGL. With reduced motion the scene still renders the true
 * sky of this moment - once, without drifting or flying in.
 */
export function OrbitalPlanet({pause,resume,priority=0,approach=1,shift=0}:{
  pause:string;resume:string;
  /** Higher holds the canvas. The arrival uses 1 so it wins while open. */
  priority?:number;
  /** 0..1, how far the camera has flown in. */
  approach?:number;
  /** Horizontal placement of the Earth on wide screens, -1..1 of half the width. */
  shift?:number;
}) {
  const reduced=useSyncExternalStore(subscribeMotion,()=>matchMedia("(prefers-reduced-motion: reduce)").matches,()=>true);
  const wide=useSyncExternalStore(subscribeWide,()=>matchMedia("(min-width: 900px)").matches,()=>true);
  const element=useRef<HTMLDivElement>(null);
  const host=useRef<Host|null>(null);
  const [paused,setPaused]=useState(false),[ready,setReady]=useState(false);

  useEffect(()=>{
    const node=element.current;
    if(!node)return;
    const current:Host={element:node,priority,visible:false,paused:false,approach:1,shift:0,onReady:setReady};
    host.current=current;
    const observer=new IntersectionObserver(entries=>{current.visible=entries[0]?.isIntersecting??false;update(current);});
    observer.observe(node);
    const detach=attach(current);
    return()=>{observer.disconnect();detach();host.current=null;setReady(false);};
  },[priority]);

  useEffect(()=>{
    const current=host.current;
    if(!current)return;
    current.paused=paused; current.approach=approach; current.shift=wide?shift:0;
    update(current);
  },[paused,approach,shift,wide]);

  return <div className={"orbital-planet"+(ready?" planet-ready":"")}>
    <div className="planet-fallback" aria-hidden="true"/><div className="planet-canvas" ref={element} aria-hidden="true"/>
    {ready&&!reduced&&<button className="planet-motion" type="button" onClick={()=>setPaused(value=>!value)} aria-pressed={paused}>{paused?resume:pause}</button>}
  </div>;
}

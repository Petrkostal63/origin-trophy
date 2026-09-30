"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { attach, grab, release, turn, update, type Host } from "@/lib/sky/broker";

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
 *
 * The visitor can take hold of it: a drag carries the camera round the Earth
 * (a horizontal one only, on touch, so the page still scrolls). Decorative and
 * optional, so it has no keyboard equivalent and the canvas stays hidden from
 * assistive technology.
 */
export function OrbitalPlanet({pause,resume,priority=0,approach=1,shift=0,centre=false,drift="always",origin=Infinity,onLive}:{
  pause:string;resume:string;
  /** Higher holds the canvas. The arrival uses 1 so it wins while open. */
  priority?:number;
  /** 0..1, how far the camera has flown in. */
  approach?:number;
  /** Horizontal placement of the Earth on wide screens, -1..1 of half the width. */
  shift?:number;
  /** On a tall screen, the Earth in the middle with the Moon above it. */
  centre?:boolean;
  /**
   * "wide" keeps the sky still below 900px. Behind a phone's full-width text
   * the drift cannot be seen, the frame loop only spends battery, and there is
   * nowhere to put a pause control that does not sit on the words.
   */
  drift?:"always"|"wide";
  /** Seconds into the arrival's opening (lib/sky/origin.ts); Infinity for the real sky alone. */
  origin?:number;
  /** Told when the canvas can draw - for the arrival, as soon as the scene exists. */
  onLive?:(live:boolean)=>void;
}) {
  const reduced=useSyncExternalStore(subscribeMotion,()=>matchMedia("(prefers-reduced-motion: reduce)").matches,()=>true);
  const wide=useSyncExternalStore(subscribeWide,()=>matchMedia("(min-width: 900px)").matches,()=>true);
  const element=useRef<HTMLDivElement>(null);
  const host=useRef<Host|null>(null);
  const held=useRef<{id:number;x:number;y:number}|null>(null);
  const [paused,setPaused]=useState(false),[ready,setReady]=useState(false),[holding,setHolding]=useState(false);

  useEffect(()=>{
    const node=element.current;
    if(!node)return;
    const current:Host={element:node,priority,visible:false,paused:false,approach:1,shift:0,centre:false,origin:Infinity,onReady:setReady};
    host.current=current;
    const observer=new IntersectionObserver(entries=>{current.visible=entries[0]?.isIntersecting??false;update(current);});
    observer.observe(node);
    const detach=attach(current);
    return()=>{observer.disconnect();detach();host.current=null;setReady(false);};
  },[priority]);

  const moving=drift==="always"||wide;
  useEffect(()=>{
    const current=host.current;
    if(!current)return;
    current.paused=paused||!moving; current.approach=approach; current.shift=wide?shift:0; current.centre=centre;
    current.origin=origin;
    update(current);
  },[paused,moving,approach,shift,wide,centre,origin]);

  useEffect(()=>{onLive?.(ready);},[ready,onLive]);

  const down=(event:PointerEvent<HTMLDivElement>)=>{
    const current=host.current;
    if(!current||!ready||held.current||(event.pointerType==="mouse"&&event.button!==0))return;
    // The pause control lives inside; pressing it is not taking hold of the sky.
    if((event.target as Element).closest("button,a"))return;
    held.current={id:event.pointerId,x:event.clientX,y:event.clientY};
    event.currentTarget.setPointerCapture(event.pointerId);
    grab(current); setHolding(true);
  };
  const move=(event:PointerEvent<HTMLDivElement>)=>{
    const current=host.current, hold=held.current;
    if(!current||!hold||hold.id!==event.pointerId)return;
    turn(current,event.clientX-hold.x,event.clientY-hold.y);
    hold.x=event.clientX; hold.y=event.clientY;
  };
  const up=(event:PointerEvent<HTMLDivElement>)=>{
    const current=host.current;
    if(!held.current||held.current.id!==event.pointerId)return;
    held.current=null; setHolding(false);
    if(current)release(current);
  };

  return <div className={"orbital-planet"+(ready?" planet-ready":"")+(holding?" planet-held":"")}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}>
    <div className="planet-fallback" aria-hidden="true"/><div className="planet-canvas" ref={element} aria-hidden="true"/>
    {/* One name, pressed or not: "pause motion", pressed while paused. The
        icon and the tooltip show which way it will go. */}
    {ready&&!reduced&&moving&&<button className="planet-motion" type="button" onClick={()=>setPaused(value=>!value)}
      aria-pressed={paused} aria-label={pause} title={paused?resume:pause}>
      <svg viewBox="0 0 16 16" aria-hidden="true">{paused?<path d="M5 3.2v9.6L12.6 8z"/>:<path d="M4.4 3h2.6v10H4.4zM9 3h2.6v10H9z"/>}</svg>
    </button>}
  </div>;
}

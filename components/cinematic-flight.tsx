"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { attach, type Host } from "@/lib/sky/broker";
import type { Cinematic } from "@/lib/sky/cinematic";

/**
 * The arrival's film (lib/sky/cinematic.ts) on a canvas of its own.
 *
 * `elapsed` is the arrival clock in seconds, or Infinity once it has landed;
 * after landing the flight runs on in real time to its settled view, or jumps
 * straight there when the visitor skipped. Meanwhile it holds the page's one
 * real sky (lib/sky/broker.ts) without showing it, so the hero's Earth loads
 * its textures behind the film and does not draw a second scene underneath.
 */
export function CinematicFlight({elapsed,pause,resume,onLive,onPauseChange}:{
  elapsed:number; pause:string; resume:string;
  onLive?:(live:boolean)=>void;
  onPauseChange?:(paused:boolean)=>void;
}) {
  const element=useRef<HTMLDivElement>(null), hold=useRef<HTMLDivElement>(null);
  const film=useRef<Cinematic|null>(null);
  const clock=useRef({elapsed:0,last:0,landedAt:-1,base:0,paused:false,pausedAt:0,still:false});
  const held=useRef<{id:number;x:number;y:number}|null>(null);
  const [ready,setReady]=useState(false),[paused,setPaused]=useState(false),[reduced,setReduced]=useState(false);
  useEffect(()=>{clock.current.elapsed=elapsed;},[elapsed]);

  // Keep the real sky's scene loading but dark while the film plays.
  useEffect(()=>{
    const node=hold.current;
    if(!node)return;
    const holder:Host={element:node,priority:1,visible:false,paused:true,reducedMotion:true,approach:1,shift:0,centre:false,origin:Infinity,onReady:()=>{}};
    return attach(holder);
  },[]);

  useEffect(()=>{
    const node=element.current;
    if(!node)return;
    let disposed=false,frame=0,observer:ResizeObserver|undefined;
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const state=clock.current; state.still=motion.matches; setReduced(motion.matches);
    const tall=matchMedia("(orientation: portrait), (max-width: 700px)").matches;
    const light=matchMedia("(max-width: 700px)").matches||(navigator.hardwareConcurrency??8)<=4;
    import("@/lib/sky/cinematic").then(({createCinematic,FLIGHT_END,RING_END})=>{
      if(disposed)return;
      let made:Cinematic;
      try{made=createCinematic({tall,light});}catch{onLive?.(false);return;}
      film.current=made; node.appendChild(made.canvas);
      observer=new ResizeObserver(()=>{made.setSize(node.clientWidth,node.clientHeight);if(state.still)made.render(RING_END);});
      observer.observe(node); made.setSize(node.clientWidth,node.clientHeight);
      setReady(true); onLive?.(true);
      made.ready.then(()=>{if(!disposed&&state.still)made.render(RING_END);},()=>{});
      if(state.still){made.render(RING_END);return;}
      const loop=()=>{
        frame=requestAnimationFrame(loop);
        if(state.paused)return;
        const now=performance.now()/1000;
        let t:number;
        if(Number.isFinite(state.elapsed)){t=state.elapsed;state.landedAt=-1;}
        else {
          // Landed: run on from where the flight was, or, after a skip, from the settled view.
          if(state.landedAt<0){state.landedAt=now;state.base=state.last<FLIGHT_END-3?FLIGHT_END:state.last;}
          t=state.base+(now-state.landedAt);
        }
        state.last=t; made.render(t);
      };
      frame=requestAnimationFrame(loop);
    },()=>onLive?.(false));
    return()=>{disposed=true;cancelAnimationFrame(frame);observer?.disconnect();film.current?.dispose();film.current=null;};
  // The film is built once; the live clock is read through the ref.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const toggle=()=>{
    const next=!paused,state=clock.current,now=performance.now()/1000;
    // A pause after landing stops the settled view's own clock as well.
    if(next)state.pausedAt=now;else if(state.landedAt>=0)state.landedAt+=now-state.pausedAt;
    state.paused=next; setPaused(next); onPauseChange?.(next);
  };
  const down=(event:PointerEvent<HTMLDivElement>)=>{
    if(!ready||held.current||(event.pointerType==="mouse"&&event.button!==0))return;
    if((event.target as Element).closest("button,a"))return;
    held.current={id:event.pointerId,x:event.clientX,y:event.clientY};
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move=(event:PointerEvent<HTMLDivElement>)=>{
    const hand=held.current;
    if(!hand||hand.id!==event.pointerId)return;
    film.current?.turn(event.clientX-hand.x,event.clientY-hand.y);
    hand.x=event.clientX; hand.y=event.clientY;
  };
  const up=(event:PointerEvent<HTMLDivElement>)=>{if(held.current?.id===event.pointerId)held.current=null;};

  return <div className={"orbital-planet cinematic-flight"+(ready?" planet-ready":"")}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}>
    <div className="planet-canvas" ref={element} aria-hidden="true"/>
    <div className="cinematic-hold" ref={hold} aria-hidden="true"/>
    {ready&&!reduced&&<button className="planet-motion" type="button" onClick={toggle}
      aria-pressed={paused} aria-label={pause} title={paused?resume:pause}>
      <svg viewBox="0 0 16 16" aria-hidden="true">{paused?<path d="M5 3.2v9.6L12.6 8z"/>:<path d="M4.4 3h2.6v10H4.4zM9 3h2.6v10H9z"/>}</svg>
    </button>}
  </div>;
}

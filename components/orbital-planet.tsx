"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
function subscribeMotion(notify:()=>void){const query=matchMedia("(prefers-reduced-motion: reduce)");query.addEventListener("change",notify);return()=>query.removeEventListener("change",notify);}
export function OrbitalPlanet({pause,resume}:{pause:string;resume:string}) {
  const reduced=useSyncExternalStore(subscribeMotion,()=>matchMedia("(prefers-reduced-motion: reduce)").matches,()=>true);
  const host=useRef<HTMLDivElement>(null);
  const [paused,setPaused]=useState(false),[ready,setReady]=useState(false);
  const pausedRef=useRef(paused);
  const scene=useRef<ReturnType<typeof import("@/lib/planet-scene").mountPlanet>>(undefined);
  const visible=useRef(false);
  useEffect(()=>{
    if(reduced||!host.current)return;
    const node=host.current;let cancelled=false,started=false;
    const observer=new IntersectionObserver(entries=>{
      visible.current=entries[0]?.isIntersecting??false; scene.current?.setActive(visible.current&&!pausedRef.current);
      if(!visible.current||started)return;started=true;
      void import("@/lib/planet-scene").then(({mountPlanet})=>{
        if(cancelled)return;
        scene.current=mountPlanet(node,()=>{if(!cancelled)setReady(false);},()=>{if(!cancelled)setReady(true);});
        if(scene.current)scene.current.setActive(visible.current&&!pausedRef.current);
      }).catch(()=>{});
    });observer.observe(node);
    return()=>{cancelled=true;observer.disconnect();scene.current?.dispose();scene.current=undefined;setReady(false);};
  },[reduced]);
  useEffect(()=>{pausedRef.current=paused;scene.current?.setActive(!paused&&visible.current);},[paused,ready]);
  return <div className={"orbital-planet"+(ready?" planet-ready":"")}>
    <div className="planet-fallback" aria-hidden="true"/><div className="planet-canvas" ref={host} aria-hidden="true"/>
    {ready&&!reduced&&<button className="planet-motion" type="button" onClick={()=>setPaused(value=>!value)} aria-pressed={paused}>{paused?resume:pause}</button>}
  </div>;
}

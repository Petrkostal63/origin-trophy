"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FINAL_FRAME, podiumFrame, scrollProgress, type PodiumFrame } from "@/lib/podium/phases";
import type { PodiumScene } from "@/lib/podium/scene";

/**
 * Concept A, "podium build-up on scroll" (app/preview/podium). A tall section
 * whose stage sticks to the viewport; scrolling through it raises three gold
 * blocks (2nd, 1st, 3rd), sweeps a light across them, fades the server-rendered
 * HTML labels in, then the call to action.
 *
 * Fallbacks, all showing the composed final frame: no JavaScript (labels are
 * plain HTML and visible by default; the CSS podium stands in), reduced motion
 * (no scroll track, one static render), and no WebGL (the CSS podium stays).
 * The stage has a fixed aspect, so nothing shifts when the canvas arrives.
 */
export function PodiumScroll({labels,action}:{labels:ReactNode;action:ReactNode}) {
  const section=useRef<HTMLElement>(null), stage=useRef<HTMLDivElement>(null);
  const [mode,setMode]=useState<"static"|"scroll">("static");
  const [gl,setGl]=useState(false);

  useEffect(()=>{
    const root=section.current, host=stage.current;
    if(!root||!host)return;
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const light=matchMedia("(max-width: 700px)").matches||(navigator.hardwareConcurrency??8)<=4;
    let disposed=false, frameId=0, visible=true, scene:PodiumScene|null=null;
    let observer:ResizeObserver|undefined;

    const apply=(frame:PodiumFrame)=>{
      root.style.setProperty("--podium-labels",String(frame.labels));
      root.style.setProperty("--podium-action",String(frame.action));
      scene?.render(frame);
    };
    const current=()=>motion.matches?FINAL_FRAME:podiumFrame(scrollProgress(root.getBoundingClientRect().top,root.offsetHeight,innerHeight));
    const draw=()=>{ frameId=0; if(!disposed&&visible&&!document.hidden)apply(current()); };
    const request=()=>{ if(!frameId)frameId=requestAnimationFrame(draw); };
    const changeMotion=()=>{ setMode(motion.matches?"static":"scroll"); request(); };
    changeMotion();
    motion.addEventListener("change",changeMotion);
    addEventListener("scroll",request,{passive:true});
    addEventListener("resize",request);
    document.addEventListener("visibilitychange",request);
    const seen=new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; request(); });
    seen.observe(root);

    import("@/lib/podium/scene").then(({createPodiumScene})=>{
      if(disposed)return;
      try { scene=createPodiumScene({light}); } catch { return; }
      host.appendChild(scene.canvas);
      observer=new ResizeObserver(()=>{ scene?.resize(host.clientWidth,host.clientHeight); request(); });
      observer.observe(host);
      setGl(true);
    },()=>{});

    return()=>{
      disposed=true; cancelAnimationFrame(frameId);
      motion.removeEventListener("change",changeMotion);
      removeEventListener("scroll",request); removeEventListener("resize",request);
      document.removeEventListener("visibilitychange",request);
      seen.disconnect(); observer?.disconnect(); scene?.dispose(); scene=null;
    };
  },[]);

  return <section ref={section} className="podium-scroll" data-mode={mode} data-gl={gl?"":undefined}>
    <div className="podium-scroll-sticky">
      <div className="podium-scroll-stage" ref={stage}>
        {/* The CSS podium: what shows without WebGL, JavaScript or motion. */}
        <div className="podium-scroll-fallback" aria-hidden="true" dir="ltr">
          <span data-rank="2"/><span data-rank="1"/><span data-rank="3"/>
        </div>
      </div>
      <div className="podium-scroll-labels">{labels}</div>
    </div>
    <div className="podium-scroll-action">{action}</div>
  </section>;
}

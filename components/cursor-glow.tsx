"use client";
import { useEffect } from "react";

/**
 * A soft light under the pointer on the cards marked `data-glow`, as if the
 * visitor carried a lamp across a dark room - only with a mouse or trackpad,
 * never on touch, and only where the pointer is. One passive listener for
 * the whole page, written once a frame; the light itself is the stylesheet's.
 */
export function CursorGlow() {
  useEffect(()=>{
    if(!matchMedia("(hover: hover) and (pointer: fine)").matches)return;
    let frame=0, next:{card:HTMLElement;x:number;y:number}|null=null;
    const move=(event:PointerEvent)=>{
      const card=(event.target instanceof Element?event.target.closest("[data-glow]"):null) as HTMLElement|null;
      if(!card)return;
      const box=card.getBoundingClientRect();
      next={card,x:event.clientX-box.left,y:event.clientY-box.top};
      if(!frame)frame=requestAnimationFrame(()=>{
        frame=0;
        if(!next)return;
        next.card.style.setProperty("--glow-x",`${Math.round(next.x)}px`);
        next.card.style.setProperty("--glow-y",`${Math.round(next.y)}px`);
      });
    };
    document.addEventListener("pointermove",move,{passive:true});
    return()=>{document.removeEventListener("pointermove",move);cancelAnimationFrame(frame);};
  },[]);
  return null;
}

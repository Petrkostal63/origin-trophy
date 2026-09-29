"use client";
import { useRef } from "react";
/** Original product concept render. Decorative: no award or physical prize is promised. */
export function TrophyArtifact() {
  const image = useRef<HTMLImageElement>(null);
  return <div className="trophy-artifact" aria-hidden="true"
    onPointerMove={event => {
      if (event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (image.current) image.current.style.transform =
        "perspective(900px) rotateY("+((event.clientX-box.left)/box.width*8-4)+"deg) rotateX("+(4-(event.clientY-box.top)/box.height*8)+"deg)";
    }} onPointerLeave={() => { if (image.current) image.current.style.transform = ""; }}>
    <div className="artifact-halo"/>
    {/* SSR fallback also works without JavaScript and WebGL. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img ref={image} className="artifact-render" src="/brand/trophy-origin-v2.webp" alt="" width="800" height="1200" fetchPriority="high" draggable={false}/>
    <span className="artifact-signature" translate="no">ORIGIN<span> / </span>TROPHY</span>
  </div>;
}

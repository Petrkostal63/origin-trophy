"use client";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
function subscribeMotion(notify: () => void) {
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
export function TrophyArtifact() {
  const reduced = useSyncExternalStore(subscribeMotion,
    () => matchMedia("(prefers-reduced-motion: reduce)").matches, () => true);
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const id = useId().replaceAll(":", "");
  useEffect(() => {
    if (reduced || !host.current) return;
    const node = host.current;
    let cancelled = false, started = false, visible = false;
    let scene: Awaited<ReturnType<typeof import("@/lib/trophy-scene").mountTrophy>> | undefined;
    const observer = new IntersectionObserver(entries => {
      visible = entries[0]?.isIntersecting ?? false;
      scene?.setActive(visible);
      if (!visible || started) return;
      started = true;
      void import("@/lib/trophy-scene").then(({ mountTrophy }) => {
        if (cancelled) return;
        scene = mountTrophy(node, () => setReady(false));
        if (scene) { scene.setActive(visible); setReady(true); }
      }).catch(() => { /* The static glass sculpture remains visible. */ });
    }, { rootMargin: "80px" });
    observer.observe(node);
    return () => { cancelled = true; observer.disconnect(); scene?.dispose(); setReady(false); };
  }, [reduced]);
  return <div className={"trophy-artifact" + (ready && !reduced ? " trophy-ready" : "")} aria-hidden="true">
    <div className="artifact-orbit"/><div className="artifact-halo"/>
    <svg className="artifact-fallback" viewBox="0 0 520 570" focusable="false">
      <defs>
        <linearGradient id={id+"glass"} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#d8e8f2" stopOpacity=".8"/><stop offset=".28" stopColor="#737e92" stopOpacity=".2"/>
          <stop offset=".53" stopColor="#eff4fb" stopOpacity=".64"/><stop offset="1" stopColor="#333a4c" stopOpacity=".15"/>
        </linearGradient>
        <linearGradient id={id+"metal"} x1="0" x2="1"><stop stopColor="#705934"/><stop offset=".24" stopColor="#f0d69c"/>
          <stop offset=".5" stopColor="#92743c"/><stop offset=".73" stopColor="#fce6ae"/><stop offset="1" stopColor="#8a7048"/></linearGradient>
      </defs>
      <ellipse cx="260" cy="500" rx="125" ry="19" fill="#e8d3a0" opacity=".07"/>
      <path d="M158 448 260 428 362 448V481L260 503 158 481Z" fill="#16171b" stroke="#716345"/>
      <path d="m158 448 102 23 102-23M260 471v32" fill="none" stroke={"url(#"+id+"metal)"}/>
      <path d="M249 320h22v123h-22z" fill={"url(#"+id+"metal)"}/>
      <ellipse cx="260" cy="237" rx="115" ry="129" fill="none" stroke={"url(#"+id+"glass)"} strokeWidth="30" transform="rotate(-24 260 237)"/>
      <ellipse cx="260" cy="237" rx="129" ry="141" fill="none" stroke={"url(#"+id+"metal)"} strokeWidth="3" transform="rotate(-24 260 237)"/>
      <path d="m260 66 74 198-74 147-74-147Z" fill={"url(#"+id+"glass)"} stroke="#d4e1f5" strokeOpacity=".55"/>
      <path d="m260 66 4 204-4 141-21-146Z" fill="#e4edf9" opacity=".22"/>
      <path d="m186 264 78 6 70-6M260 66l4 204-4 141" fill="none" stroke="#d4e1f5" strokeOpacity=".45"/>
    </svg>
    <div className="artifact-canvas" ref={host}/>
    <span className="artifact-signature" translate="no">O R I G I N<span>—</span>T R O P H Y</span>
  </div>;
}


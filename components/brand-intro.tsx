"use client";
import { useEffect, useRef } from "react";

/** Cosmetic, session-local welcome. Never hides content if JS/storage fails. */
export function BrandIntro() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (sessionStorage.getItem("ot-brand-intro-v2")) return;
      sessionStorage.setItem("ot-brand-intro-v2", "seen");
    } catch { return; }
    const element = ref.current;
    element?.classList.add("brand-intro-active");
    const timer = window.setTimeout(() => element?.classList.remove("brand-intro-active"), 1100);
    return () => window.clearTimeout(timer);
  }, []);
  return <div ref={ref} className="brand-intro" aria-hidden="true"><div className="hero-monogram"/><span>ORIGIN TROPHY</span></div>;
}

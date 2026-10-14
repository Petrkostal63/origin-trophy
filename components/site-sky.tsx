"use client";
import { usePathname } from "next/navigation";
import { OrbitalPlanet } from "./orbital-planet";

/**
 * The real sky behind every page (founder request, 2026-10-14): the same Earth,
 * Sun, Moon and stars as the homepage hero, dimmed and set to one side so it
 * never competes with the words. It is a host of the page's one sky
 * (lib/sky/broker.ts) with the lowest priority: on the homepage the hero (and,
 * while it plays, the arrival) outrank it, so there is still only one canvas.
 * Decorative only: hidden from assistive technology, no pointer, no pause
 * button of its own (reduced motion still stops it).
 */
export function SiteSky({pause,resume}:{pause:string;resume:string}) {
  const path=usePathname();
  // The homepage draws the Earth in its hero; operator screens stay plain.
  if(path==="/"||path?.startsWith("/review")||path?.startsWith("/admin"))return null;
  return <div className="site-sky" aria-hidden="true">
    <OrbitalPlanet pause={pause} resume={resume} priority={-1} shift={0.55}/>
  </div>;
}

"use client";
import { useLayoutEffect, useRef, type ComponentPropsWithoutRef } from "react";

/**
 * One line of SVG text that is never wider than `max`, and never stretched:
 * the browser measures the line at its natural width and sets it narrower
 * (textLength) only when it would not fit. A name in any script - wide
 * Cyrillic, a run of capitals, emoji - then stays inside its frame, and a
 * short one keeps its own letter shapes.
 *
 * Before the browser has measured (the server's markup), the shared estimate
 * (`estimate`, from lib/text-measure.ts) decides instead.
 */
export function FittedText({max,estimate,children,...props}:{max:number;estimate:number}&ComponentPropsWithoutRef<"text">) {
  const line=useRef<SVGTextElement>(null);
  useLayoutEffect(()=>{
    const text=line.current;
    if(!text||typeof text.getComputedTextLength!=="function")return;
    text.removeAttribute("textLength");
    text.removeAttribute("lengthAdjust");
    if(text.getComputedTextLength()>max){
      text.setAttribute("textLength",String(max));
      text.setAttribute("lengthAdjust","spacingAndGlyphs");
    }
  });
  const squeezed=estimate>max?{textLength:max,lengthAdjust:"spacingAndGlyphs" as const}:{};
  return <text ref={line} {...props} {...squeezed}>{children}</text>;
}

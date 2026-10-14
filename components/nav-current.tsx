"use client";
import { useEffect } from "react";
import { currentNav } from "@/lib/world";

/**
 * Marks the navigation link for the page the visitor is on with
 * aria-current - "page" for the page itself, "true" for the board it belongs
 * to - so the current board or view is announced, not only coloured. The header
 * is rendered on the server without the path; this reads it in the browser and
 * applies currentNav (lib/world.ts).
 */
export function NavCurrent() {
  useEffect(()=>{
    const current=currentNav(location.pathname);
    for(const link of document.querySelectorAll<HTMLAnchorElement>(".site-header nav a")){
      if(current&&(link.dataset.nav??link.getAttribute("href"))===current.href)link.setAttribute("aria-current",current.value);
      else link.removeAttribute("aria-current");
    }
  },[]);
  return null;
}

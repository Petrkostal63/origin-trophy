"use client";
import { useEffect } from "react";
import { currentNavHref } from "@/lib/world";

/**
 * Marks the navigation link for the page the visitor is on with
 * aria-current="page", so the current board or view is announced, not only
 * coloured. The header is rendered on the server without the path; this reads
 * it in the browser and applies currentNavHref (lib/world.ts).
 */
export function NavCurrent() {
  useEffect(()=>{
    const href=currentNavHref(location.pathname);
    for(const link of document.querySelectorAll<HTMLAnchorElement>(".site-header nav a")){
      if(href&&link.getAttribute("href")===href)link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    }
  },[]);
  return null;
}

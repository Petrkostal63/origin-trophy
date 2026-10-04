"use client";
import type { ReactNode } from "react";
import { SiteLink, type SitePath } from "@/components/site-link";
import { worldCookie } from "./brand-intro";
import type { World } from "@/lib/world";

/**
 * A way into one world that also remembers the choice, exactly as the
 * intro's question does: the `ot-world` cookie, and the page marked at once
 * (`data-world`), so the logo, the header and the homepage follow it.
 */
export function WorldDoor({world,href,className,glow=false,children}:{world:Exclude<World,"browse">;href:SitePath;className?:string;glow?:boolean;children:ReactNode}) {
  const remember=()=>{
    document.cookie=worldCookie(world,location.protocol==="https:");
    document.documentElement.dataset.world=world;
  };
  return glow
    ?<SiteLink href={href} className={className} onClick={remember} data-glow>{children}</SiteLink>
    :<SiteLink href={href} className={className} onClick={remember}>{children}</SiteLink>;
}

import type { ReactNode } from "react";
import { SiteLink } from "@/components/site-link";
import { worldPath, type Door } from "@/lib/world";

/**
 * A way into one world that also remembers the choice, as the intro's question
 * does: a plain link to /world/<world> (app/world/[world]/route.ts), which sets
 * the `ot-world` cookie on the server and sends the visitor on. It works
 * without JavaScript, from a new tab, and before the page has loaded.
 */
export function WorldDoor({world,href,className,glow=false,children}:{world:"business"|"person";href:Door;className?:string;glow?:boolean;children:ReactNode}) {
  return glow
    ?<SiteLink href={worldPath(world,href)} className={className} data-glow>{children}</SiteLink>
    :<SiteLink href={worldPath(world,href)} className={className}>{children}</SiteLink>;
}

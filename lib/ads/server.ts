import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import type { Database } from "../preseason/repository.ts";
import { countAd, liveAd, type LiveAd } from "./inventory.ts";
import { looksLikeBot } from "../business/outbound.ts";

/** The ad a surface shows now, counting one impression for a person (never a bot); null when there is none or it cannot be read. */
export async function readAdFor(surface:string):Promise<LiveAd|null> {
  const db=(env as {DB?:D1Database}).DB as unknown as Database|undefined;
  if(!db)return null;
  try {
    const now=Date.now();
    const ad=await liveAd(db,surface,now);
    if(ad&&!looksLikeBot((await headers()).get("user-agent")))await countAd(db,ad.campaignId,"impressions",now).catch(()=>console.error("ad_impression_count_failed"));
    return ad;
  } catch { console.error("ad_unavailable"); return null; }
}

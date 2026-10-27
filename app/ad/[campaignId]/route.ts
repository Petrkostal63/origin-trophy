import { env } from "cloudflare:workers";
import type { Database } from "@/lib/preseason/repository";
import { countAd, liveDestination } from "@/lib/ads/inventory";
import { looksLikeBot } from "@/lib/business/outbound";
export const dynamic="force-dynamic";
/** A click on a live ad: counted (daily total only) and sent to its validated https address. */
export async function GET(request:Request,{params}:{params:Promise<{campaignId:string}>}) {
  const {campaignId}=await params;
  const db=(env as {DB?:D1Database}).DB as unknown as Database|undefined;
  if(!db)return new Response("Unavailable",{status:503});
  const now=Date.now();
  const target=/^[a-z0-9-]{3,64}$/.test(campaignId)?await liveDestination(db,campaignId,now):null;
  if(!target)return new Response("Not found",{status:404});
  if(!looksLikeBot(request.headers.get("user-agent")))await countAd(db,campaignId,"clicks",now).catch(()=>console.error("ad_click_count_failed"));
  return new Response(null,{status:302,headers:{Location:target,"Cache-Control":"no-store","Referrer-Policy":"origin"}});
}

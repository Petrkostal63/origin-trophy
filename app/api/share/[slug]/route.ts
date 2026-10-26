import { publicBoard, repository } from "@/lib/preseason/runtime";
import { sponsoredShareCard } from "@/lib/preseason/share";
import { parseMoments, resolveMoment } from "@/lib/preseason/moments";
import { regionName } from "@/lib/i18n/visitor-country";
export const dynamic="force-dynamic";
/**
 * The company's share card. `?moment=auto|founding|leader|country|sector` adds the
 * milestone, but only when the board backs it: a confirmed live Founding Ten
 * seat, sponsored #1 right now, or first in its country or sector. Otherwise the
 * plain card is served.
 */
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}) {
 const [{slug},board]=await Promise.all([params,publicBoard()]);
 if(board.state==="unavailable")return new Response("Share card temporarily unavailable",{status:503});
 const company=board.rows.find(c=>c.slug===slug);
 if(!company)return new Response("Company not found",{status:404});
 const seat=async()=>(await repository().foundingTenHolders({campaignId:"preseason",mode:"live"})).find(row=>row.companyId===company.id)?.ordinal??null;
 const moment=await resolveMoment(board.rows,company,parseMoments(new URL(request.url).searchParams.get("moment")),seat,
   code=>regionName(code,"en")??code);
 return new Response(sponsoredShareCard(company,moment),{headers:{
   "Content-Type":"image/svg+xml; charset=utf-8","Content-Disposition":'attachment; filename="origin-trophy-sponsored.svg"',
   "Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox",
   "X-Content-Type-Options":"nosniff",
 }});
}

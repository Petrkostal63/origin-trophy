import { publicBoard, repository } from "@/lib/preseason/runtime";
import { sponsoredShareCard, type ShareMoment } from "@/lib/preseason/share";
import { surroundings } from "@/lib/preseason/standings";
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
 const asked=new URL(request.url).searchParams.get("moment");
 // "auto" picks the strongest true milestone: #1, a Founding Ten seat, first in
 // its country, first in its sector (review of #182, F4: founding before country).
 const wanted=asked==="auto"?["leader","founding","country","sector"]:[asked];
 const around=surroundings(board.rows,company);
 let moment:ShareMoment|null=null;
 for(const kind of wanted) {
   if(kind==="leader"&&company.rank===1)moment={kind:"leader"};
   if(kind==="country"&&around.countryPlace===1)moment={kind:"country",name:regionName(company.country,"en")??company.country};
   if(kind==="sector"&&around.sectorPlace===1)moment={kind:"sector",name:company.sector};
   if(kind==="founding") {
     try {
       const seat=(await repository().foundingTenHolders({campaignId:"preseason",mode:"live"})).find(row=>row.companyId===company.id);
       if(seat)moment={kind:"founding",ordinal:seat.ordinal,limit:10};
     } catch { moment=null; }
   }
   if(moment)break;
 }
 return new Response(sponsoredShareCard(company,moment),{headers:{
   "Content-Type":"image/svg+xml; charset=utf-8","Content-Disposition":'attachment; filename="origin-trophy-sponsored.svg"',
   "Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox",
   "X-Content-Type-Options":"nosniff",
 }});
}

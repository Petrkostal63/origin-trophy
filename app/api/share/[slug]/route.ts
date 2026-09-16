import { publicBoard } from "@/lib/preseason/runtime";
import { sponsoredShareCard } from "@/lib/preseason/share";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}) {
 const [{slug},board]=await Promise.all([params,publicBoard()]);
 if(board.state==="unavailable")return new Response("Share card temporarily unavailable",{status:503});
 const company=board.rows.find(c=>c.slug===slug);
 if(!company)return new Response("Company not found",{status:404});
 return new Response(sponsoredShareCard(company),{headers:{
   "Content-Type":"image/svg+xml; charset=utf-8","Content-Disposition":'attachment; filename="origin-trophy-sponsored.svg"',
   "Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox",
   "X-Content-Type-Options":"nosniff",
 }});
}

import { publicBoard } from "@/lib/preseason/runtime";
import { podiumShareCard } from "@/lib/preseason/share";
export const dynamic="force-dynamic";
/** The live board's podium as a share card; 404 while nobody is on the board. */
export async function GET() {
  const board=await publicBoard();
  if(board.state==="unavailable")return new Response("Share card temporarily unavailable",{status:503});
  const card=podiumShareCard(board.rows);
  if(!card)return new Response("No podium yet",{status:404});
  return new Response(card,{headers:{
    "Content-Type":"image/svg+xml; charset=utf-8","Content-Disposition":'attachment; filename="origin-trophy-podium.svg"',
    "Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox",
    "X-Content-Type-Options":"nosniff",
  }});
}

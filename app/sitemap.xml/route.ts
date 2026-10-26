import { publicBoard } from "@/lib/preseason/runtime";
import { sitemapXml } from "@/lib/sitemap";
export const dynamic="force-dynamic";

export async function GET(request:Request) {
  const board=await publicBoard();
  const rows=board.state==="ready"?board.rows:[];
  return new Response(sitemapXml(new URL(request.url).origin,rows),{headers:{
    "Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=3600"}});
}

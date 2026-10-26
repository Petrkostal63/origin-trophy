import { env } from "cloudflare:workers";
import type { Database } from "@/lib/preseason/repository";
import { countOutbound, looksLikeBot, outboundTarget } from "@/lib/business/outbound";
export const dynamic="force-dynamic";
/** One of a company's own profile links: counted (aggregate only) and redirected. */
export async function GET(request:Request,{params}:{params:Promise<{slug:string;index:string}>}) {
  const {slug,index}=await params;
  const db=(env as {DB?:D1Database}).DB as unknown as Database|undefined;
  if(!db)return new Response("Unavailable",{status:503});
  const target=await outboundTarget(db,slug,Number(index));
  if(!target)return new Response("Not found",{status:404});
  if(!looksLikeBot(request.headers.get("user-agent")))
    await countOutbound(db,target.companyId,Date.now()).catch(()=>console.error("outbound_count_failed"));
  return new Response(null,{status:302,headers:{Location:target.url,"Cache-Control":"no-store","Referrer-Policy":"origin"}});
}

import { publicBoard } from "@/lib/preseason/runtime";
import { siteBadge } from "@/lib/site-badge";
import { catalogs } from "@/lib/i18n/catalogs";
import { isLocale } from "@/lib/i18n/locales";
export const dynamic="force-dynamic";

/**
 * A company's badge for its own website (lib/site-badge.ts), in the language
 * the company chose (?lang=, English otherwise). Only a company on the live
 * board has one; it names the company and states the sponsored position the
 * board shows now - cached for five minutes at most, so a refund or a new rank
 * reaches it quickly - and it may be embedded on any site.
 */
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}) {
  const [{slug},board]=await Promise.all([params,publicBoard()]);
  if(board.state==="unavailable")return new Response("Badge temporarily unavailable",{status:503,headers:{"Cache-Control":"no-store"}});
  const company=board.rows.find(c=>c.slug===slug);
  if(!company)return new Response("Company not found",{status:404,headers:{"Cache-Control":"no-store"}});
  const lang=new URL(request.url).searchParams.get("lang");
  const locale=isLocale(lang)?lang:"en";
  return new Response(siteBadge({name:company.name,rank:company.rank,label:catalogs[locale].position,rtl:locale==="ar"}),{headers:{
    "Content-Type":"image/svg+xml; charset=utf-8",
    "Cache-Control":"public, max-age=300",
    "Content-Security-Policy":"default-src 'none'; sandbox",
    "X-Content-Type-Options":"nosniff",
    "Cross-Origin-Resource-Policy":"cross-origin",
  }});
}

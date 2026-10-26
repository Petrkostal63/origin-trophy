import type { Database } from "../preseason/repository.ts";
import { CompanyProfileService } from "./profile.ts";

/**
 * Outbound visits: the value a listing gives back. A link on a company's
 * public profile goes through `/go/<slug>/<n>`, which adds one to that
 * company's counter for the day and redirects to the link the company itself
 * saved. Only the company's own stored links can be reached, so this is not an
 * open redirect, and a hidden profile has no links. Nothing about the visitor
 * is stored: no cookie, no IP, only an aggregate count per company and UTC day.
 * Owners see the last 30 days on their Business page.
 */
export async function outboundTarget(db:Database,slug:string,index:number):Promise<{companyId:string;url:string}|null> {
  if(!/^[a-z0-9][a-z0-9-]{0,99}$/.test(slug)||!Number.isSafeInteger(index)||index<0||index>20)return null;
  const company=await db.prepare("SELECT id FROM companies WHERE slug=?").bind(slug).first<{id:string}>();
  if(!company)return null;
  const profile=await new CompanyProfileService(db).publicProfile(company.id);
  const link=profile.links[index];
  return link?{companyId:company.id,url:link.url}:null;
}

export async function countOutbound(db:Database,companyId:string,now:number):Promise<void> {
  await db.prepare(`INSERT INTO outbound_clicks(company_id,day,clicks) VALUES (?,?,1)
    ON CONFLICT(company_id,day) DO UPDATE SET clicks=clicks+1`).bind(companyId,new Date(now).toISOString().slice(0,10)).all();
}

export async function outboundLast30Days(db:Database,companyId:string,now:number):Promise<number> {
  const since=new Date(now-29*86_400_000).toISOString().slice(0,10);
  const row=await db.prepare("SELECT COALESCE(SUM(clicks),0) AS n FROM outbound_clicks WHERE company_id=? AND day>=?")
    .bind(companyId,since).first<{n:number}>();
  return Number(row?.n??0);
}

/** Link checkers and previews follow links too; they are not visits. */
export function looksLikeBot(userAgent:string|null):boolean {
  return !userAgent||/bot|crawl|spider|preview|facebookexternalhit|slack|whatsapp|discord|linkedin|curl|wget|python|headless/i.test(userAgent);
}

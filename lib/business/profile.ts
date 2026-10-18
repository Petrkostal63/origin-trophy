import type { Database } from "../preseason/repository.ts";
import { CompanyWorkflow, COMPANY_MAY_WRITE_BRAND, companyMayWriteBrandBindings } from "../preseason/company-workflow.ts";

/**
 * A company's own profile (founder request, 2026-10-18; the independent
 * evaluation's "why we're here"): one line on why it joined, a description,
 * and links to its website and social networks.
 *
 * Only a representative who may write for the company can change it (the same
 * guard as its logo, re-checked inside the write), and only once the company is
 * verified - an application under review has nothing public to present yet.
 * Every link is https and on the network's own host, so a profile cannot point
 * a visitor somewhere that pretends to be LinkedIn. Rendered as plain text with
 * rel="nofollow ugc noopener", never as markup.
 */
export const MAX_WHY_HERE=140;
export const MAX_ABOUT=1500;
export const MAX_LINKS=10;

export type Network="website"|"linkedin"|"instagram"|"facebook"|"x"|"tiktok"|"youtube"|"threads"|"github"|"pinterest"|"bluesky";
export const NETWORKS:readonly Network[]=["website","linkedin","instagram","facebook","x","tiktok","youtube","threads","github","pinterest","bluesky"];
/** The hosts each network's links may use; `website` may be any public host. */
const HOSTS:Record<Exclude<Network,"website">,readonly string[]>={
  linkedin:["linkedin.com"],instagram:["instagram.com"],facebook:["facebook.com","fb.com"],x:["x.com","twitter.com"],
  tiktok:["tiktok.com"],youtube:["youtube.com","youtu.be"],threads:["threads.net","threads.com"],github:["github.com"],
  pinterest:["pinterest.com"],bluesky:["bsky.app"],
};

export type ProfileLink={network:Network;url:string};
export type CompanyProfile={whyHere:string;about:string;links:ProfileLink[]};
export type PublicCompanyProfile=CompanyProfile&{entry:{ordinal:number;confirmedAt:number;foundingTen:boolean}|null};
export type ProfileRejection="forbidden"|"not_verified"|"why_here_too_long"|"about_too_long"|"too_many_links"|"invalid_link";

/** Plain text: control characters removed, whitespace tidied, never markup-bearing beyond what React escapes. */
function cleanText(value:unknown,keepNewlines:boolean):string {
  if(typeof value!=="string")return "";
  const text=value.normalize("NFC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g,"");
  return keepNewlines?text.replace(/\r\n?/g,"\n").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim()
    :text.replace(/\s+/g," ").trim();
}

/** A link on its network's own host, https, no credentials, or null. */
export function cleanLink(network:unknown,url:unknown):ProfileLink|null {
  if(typeof network!=="string"||!(NETWORKS as readonly string[]).includes(network)||typeof url!=="string")return null;
  let parsed:URL;
  try { parsed=new URL(url.trim().startsWith("http")?url.trim():`https://${url.trim()}`); } catch { return null; }
  if(parsed.protocol!=="https:"||parsed.username||parsed.password||parsed.port)return null;
  const host=parsed.hostname.toLowerCase().replace(/\.$/,"");
  if(!/^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(host))return null;
  if(network!=="website") {
    const allowed=HOSTS[network as Exclude<Network,"website">];
    if(!allowed.some(base=>host===base||host.endsWith("."+base)))return null;
    if(parsed.pathname==="/"||parsed.pathname==="")return null;
  }
  const href=parsed.toString();
  return href.length<=300?{network:network as Network,url:href}:null;
}

export function readLinks(json:string|null|undefined):ProfileLink[] {
  try {
    const value=JSON.parse(json??"[]") as unknown;
    if(!Array.isArray(value))return [];
    return value.map(item=>cleanLink((item as {network?:unknown})?.network,(item as {url?:unknown})?.url))
      .filter((item):item is ProfileLink=>item!==null).slice(0,MAX_LINKS);
  } catch { return []; }
}

export function validateProfile(input:{whyHere?:unknown;about?:unknown;links?:unknown}):
  {status:"ok";profile:CompanyProfile}|{status:"rejected";reason:ProfileRejection} {
  const whyHere=cleanText(input.whyHere,false),about=cleanText(input.about,true);
  if(whyHere.length>MAX_WHY_HERE)return {status:"rejected",reason:"why_here_too_long"};
  if(about.length>MAX_ABOUT)return {status:"rejected",reason:"about_too_long"};
  const raw=Array.isArray(input.links)?input.links:[];
  const filled=raw.filter(item=>typeof (item as {url?:unknown})?.url==="string"&&((item as {url:string}).url).trim()!=="");
  if(filled.length>MAX_LINKS)return {status:"rejected",reason:"too_many_links"};
  const links:ProfileLink[]=[];
  for(const item of filled) {
    const link=cleanLink((item as {network?:unknown}).network,(item as {url?:unknown}).url);
    if(!link)return {status:"rejected",reason:"invalid_link"};
    if(!links.some(existing=>existing.url===link.url))links.push(link);
  }
  return {status:"ok",profile:{whyHere,about,links}};
}

export class CompanyProfileService {
  readonly #db:Database;
  constructor(db:Database){this.#db=db;}

  /** What a visitor sees: the profile and the company's entry number and date, live mode only. */
  async publicProfile(companyId:string):Promise<PublicCompanyProfile> {
    const row=await this.#db.prepare(`SELECT p.why_here AS whyHere,p.about,p.links_json AS linksJson,
        f.ordinal,f.confirmed_at AS confirmedAt,f.founding_ten AS foundingTen
      FROM companies c LEFT JOIN company_profiles p ON p.company_id=c.id
      LEFT JOIN founding_entries f ON f.company_id=c.id AND f.campaign_id='preseason' AND f.mode='live'
      WHERE c.id=?`).bind(companyId).first<{whyHere:string|null;about:string|null;linksJson:string|null;
        ordinal:number|null;confirmedAt:number|null;foundingTen:number|null}>();
    return {whyHere:row?.whyHere??"",about:row?.about??"",links:readLinks(row?.linksJson),
      entry:row?.ordinal&&row.confirmedAt?{ordinal:Number(row.ordinal),confirmedAt:Number(row.confirmedAt),foundingTen:Boolean(row.foundingTen)}:null};
  }

  /** The editor's view, for a representative of the company. */
  async read(accountId:string,companyId:string):Promise<{status:"ok";profile:CompanyProfile;verified:boolean;slug:string|null}|{status:"rejected";reason:"forbidden"}> {
    try { await new CompanyWorkflow(this.#db).companyAccess(accountId,companyId,false); }
    catch { return {status:"rejected",reason:"forbidden"}; }
    const company=await this.#db.prepare("SELECT verification,slug FROM companies WHERE id=?").bind(companyId).first<{verification:string;slug:string}>();
    const {whyHere,about,links}=await this.publicProfile(companyId);
    return {status:"ok",profile:{whyHere,about,links},verified:company?.verification==="verified",slug:company?.slug??null};
  }

  async save(accountId:string,companyId:string,input:{whyHere?:unknown;about?:unknown;links?:unknown},now:number):
    Promise<{status:"saved";profile:CompanyProfile}|{status:"rejected";reason:ProfileRejection}> {
    try { await new CompanyWorkflow(this.#db).companyAccess(accountId,companyId,true); }
    catch { return {status:"rejected",reason:"forbidden"}; }
    const checked=validateProfile(input);
    if(checked.status!=="ok")return checked;
    const {whyHere,about,links}=checked.profile;
    // The write re-checks, inside itself, that this account may still write for
    // the company and that the company is verified.
    const written=await this.#db.prepare(`INSERT INTO company_profiles(company_id,why_here,about,links_json,updated_by,updated_at)
      SELECT ?,?,?,?,?,? WHERE ${COMPANY_MAY_WRITE_BRAND}
        AND EXISTS (SELECT 1 FROM companies WHERE id=? AND verification='verified')
      ON CONFLICT(company_id) DO UPDATE SET why_here=excluded.why_here,about=excluded.about,
        links_json=excluded.links_json,updated_by=excluded.updated_by,updated_at=excluded.updated_at
      RETURNING company_id AS companyId`)
      .bind(companyId,whyHere,about,JSON.stringify(links),accountId,now,...companyMayWriteBrandBindings(accountId,companyId),companyId)
      .all<{companyId:string}>();
    if(written.results.length!==1) {
      const company=await this.#db.prepare("SELECT verification FROM companies WHERE id=?").bind(companyId).first<{verification:string}>();
      return {status:"rejected",reason:company?.verification==="verified"?"forbidden":"not_verified"};
    }
    await this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      VALUES (?,?,'company.profile_updated',?,?,?)`).bind(crypto.randomUUID(),accountId,companyId,
      JSON.stringify({links:links.length,whyHere:whyHere.length,about:about.length}),now).all();
    return {status:"saved",profile:checked.profile};
  }
}

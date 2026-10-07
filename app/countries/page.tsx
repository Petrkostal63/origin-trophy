import { SiteLink } from "@/components/site-link";
import { publicBoard } from "@/lib/preseason/runtime";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { getLanguage } from "@/lib/i18n/server";
import { headers } from "next/headers";
import { experienceLabels } from "@/lib/i18n/experience";
import { regionName, visitorCountryCode } from "@/lib/i18n/visitor-country";
import { missingCountry, standingsResult } from "@/lib/preseason/standings";
import { StandingsView } from "@/components/standings-view";
import { ShareBar } from "@/components/share-bar";
import type { Metadata } from "next";
import { companiesMetadata } from "@/lib/i18n/metadata";
export const dynamic="force-dynamic";
/** A view of the companies' board, named as one. */
export async function generateMetadata():Promise<Metadata> {
  const {t}=await getLanguage();
  return companiesMetadata(t,t.countriesDesc,t.countries);
}
export default async function Page() {
  const [board,{t,locale},requestHeaders]=await Promise.all([publicBoard(),getLanguage(),headers()]);
  const name=(code:string)=>regionName(code,locale)??code;
  const grouped=standingsResult(board.rows,row=>row.country);
  const items=grouped.items;
  const readable=board.state==="ready"&&grouped.state==="ready";
  // The visitor's own country, read from this request only. When it has no
  // company on the board yet, the page says so - true, and the open place a
  // company from there can take - instead of leaving it out silently.
  const visitor=visitorCountryCode(requestHeaders.get("cf-ipcountry"));
  const missingCode=missingCountry(items,visitor);
  const missing=missingCode?regionName(missingCode,locale):null;
  const invite=readable&&(missing||!items.length)?<div className="standings-invite">
    {!items.length&&<p className="standings-empty">{t.noCountries}</p>}
    {missing&&<p><small className="standing-mine">{t.yourCountry}</small> <bdi>{t.countryEmpty.replace("{country}",missing)}</bdi></p>}
    <SiteLink className="nav-cta" href="/join">{experienceLabels(locale).join}</SiteLink>
  </div>:undefined;
  return <main className="inner-page countries-page"><div className="page-kicker">{t.board}</div><div className="page-title-row"><div><h1>{t.countries}</h1><p>{t.countriesDesc}</p></div></div>
    {!readable?<SponsoredBoard state="unavailable" rows={[]}/>:<StandingsView locale={locale} invite={invite}
      labels={{companies:t.companyCount,support:t.support,leads:t.leads,mine:t.yourCountry}}
      items={items.map(item=>({key:item.key,href:`/rankings?country=${encodeURIComponent(item.key)}`,name:name(item.key),count:item.count,supportMinor:item.supportMinor,leader:item.leader.name,mine:item.key===visitor}))}/>}
    {readable&&<ShareBar path="/countries" text={`${t.board} · ${t.countries} · Origin Trophy`} copy={{share:t.share,copy:t.copyLink,copied:t.linkCopied,newTab:t.newTab}}/>}
    <SponsoredDisclosure/></main>;
}

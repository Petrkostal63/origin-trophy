import { SiteLink } from "@/components/site-link";
import { publicBoard } from "@/lib/preseason/runtime";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { getLanguage } from "@/lib/i18n/server";
import { experienceLabels } from "@/lib/i18n/experience";
import { sectorKey, standingsResult } from "@/lib/preseason/standings";
import { StandingsView } from "@/components/standings-view";
import { ShareBar } from "@/components/share-bar";
import type { Metadata } from "next";
import { companiesMetadata } from "@/lib/i18n/metadata";
export const dynamic="force-dynamic";
/** A view of the companies' board, named as one. */
export async function generateMetadata():Promise<Metadata> {
  const {t}=await getLanguage();
  return companiesMetadata(t,t.sectorsDesc,t.sectors);
}
export default async function Page() {
  const [board,{t,locale}]=await Promise.all([publicBoard(),getLanguage()]);
  const grouped=standingsResult(board.rows,row=>sectorKey(row.sector),row=>row.sector.trim());
  const items=grouped.items;
  const readable=board.state==="ready"&&grouped.state==="ready";
  // Sectors are named by the companies themselves and shown as written; an
  // empty board says so and offers the way in.
  const invite=readable&&!items.length?<div className="standings-invite">
    <p className="standings-empty">{t.noSectors}</p>
    <SiteLink className="nav-cta" href="/join">{experienceLabels(locale).join}</SiteLink>
  </div>:undefined;
  return <main className="inner-page sectors-page"><div className="page-kicker">{t.board}</div><div className="page-title-row"><div><h1>{t.sectors}</h1><p>{t.sectorsDesc}</p></div></div>
    {!readable?<SponsoredBoard state="unavailable" rows={[]}/>:<StandingsView locale={locale} invite={invite}
      labels={{companies:t.companyCount,support:t.support,leads:t.leads,mine:t.yourCountry}}
      items={items.map(item=>({key:item.key,href:`/rankings?sector=${encodeURIComponent(item.label)}`,name:item.label,count:item.count,supportMinor:item.supportMinor,leader:item.leader.name}))}/>}
    {readable&&<ShareBar path="/sectors" text={`${t.board} · ${t.sectors} · Origin Trophy`} copy={{share:t.share,copy:t.copyLink,copied:t.linkCopied,newTab:t.newTab}}/>}
    <SponsoredDisclosure/></main>;
}

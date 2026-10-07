import { SiteLink } from "@/components/site-link";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { EntryTiers, FoundingHall, RankPerks } from "@/components/rankings-showcase";
import { entryTiers, foundingPlaces, publicBoard } from "@/lib/preseason/runtime";
import { experienceLabels } from "@/lib/i18n/experience";
import { getLanguage } from "@/lib/i18n/server";
import { catalogs } from "@/lib/i18n/catalogs";
import { visitorCountry } from "@/lib/i18n/visitor-country";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { companiesMetadata } from "@/lib/i18n/metadata";
import { sectorKey } from "@/lib/preseason/standings";
export const dynamic="force-dynamic";
export async function generateMetadata():Promise<Metadata> {
  const {t}=await getLanguage();
  return companiesMetadata(t,t.boardDesc);
}
/** Query parameters may repeat; use the first value, just like URLSearchParams.get. */
const firstQueryValue=(value:unknown):string|undefined=>typeof value==="string"?value:Array.isArray(value)&&typeof value[0]==="string"?value[0]:undefined;
export default async function RankingsPage({searchParams}:{searchParams:Promise<{country?:string|string[];sector?:string|string[]}>}) {
  const [board,places,tiers,query,{t,locale},requestHeaders]=await Promise.all([publicBoard(),foundingPlaces(),entryTiers(),searchParams,getLanguage(),headers()]);
  const filters={country:firstQueryValue(query.country),sector:firstQueryValue(query.sector)};
  const rows=board.rows.filter(c=>(!filters.country||c.country===filters.country)&&(!filters.sector||sectorKey(c.sector)===sectorKey(filters.sector)));
  const experience=experienceLabels(locale);
  const place=(step:number)=>new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(step);
  // What the promises' pictures need to draw a name the visitor previews: the
  // board's name in every language (theirs first), their country for the map,
  // read from this request only, and whether a Founding Ten place is open.
  const art={locale,tag:t.previewTag,yourCompany:t.previewYourCompany,board:t.board,
    boards:[t.board,...Object.entries(catalogs).filter(([code])=>code!==locale).map(([,catalog])=>catalog.board)],
    country:visitorCountry(requestHeaders.get("cf-ipcountry"),locale),foundingOpen:places?places.open>0:null};
  // The podium's name field is there exactly when the board shows no company.
  const field=board.state==="ready"&&rows.length===0;
  // The page names what it is first - the sponsored board - and then says why
  // a company would want a place on it. Founding places and tiers are left
  // out when they cannot be read, never guessed.
  return <main className="inner-page rankings-page">
    <section className="rank-hero">
      <div className="rank-hero-copy">
        {/* The board is named inside the heading, so a heading list read
            aloud says "sponsored" before the promise too; and the page owns
            the commercial nature up front, in the disclosure's own words. */}
        <h1><span className="page-kicker">{t.board}</span>{" "}<span className="rank-hero-title">{t.rankHero}</span></h1>
        <p className="rank-hero-lede">{t.boardDesc}</p>
        <p className="rank-hero-honest">{t.disclosureLead}</p>
      </div>
      {places&&<FoundingHall places={places} openLabel={t.foundingOpen} note={t.foundingHall} tag={t.previewTag} locale={locale}/>}
    </section>
    {/* A filter's notice is the board's caption, so it stays with the board. */}
    <div className="rank-board">
      {(filters.country||filters.sector)&&<p className="rank-filter">{t.filtered}: <bdi>{[filters.country,filters.sector].filter(Boolean).join(" · ")}</bdi>. <SiteLink href="/rankings">{t.clear}</SiteLink></p>}
      <SponsoredBoard rows={rows} state={board.state} podium/>
    </div>
    <RankPerks title={t.perksTitle} perks={[
      {title:t.perk1,text:t.perk1Desc},{title:t.perk2,text:t.perk2Desc},{title:t.perk3,text:t.perk3Desc},
      {title:t.perk4,text:t.perk4Desc},{title:t.perk5,text:t.perk5Desc},{title:t.perk6,text:t.perk6Desc},
    ]} art={art} tryIt={field?{label:t.previewTryIt,shown:t.previewShownHere}:undefined}/>
    {tiers&&<EntryTiers tiers={tiers} locale={locale} copy={{title:t.tiersTitle,range:t.tierRange,open:t.tierOpen,
      from:t.tierFrom,badge:t.tierBadge,note:t.tierNote}}/>}
    <section className="entry-section rank-steps" aria-labelledby="rank-steps-title">
      <div className="entry-heading">
        <p className="eyebrow entry-eyebrow">{t.entry}</p>
        <h2 id="rank-steps-title">{t.joinTitle}</h2>
        <p className="entry-lede">{t.joinDesc}</p>
        <SiteLink href="/join" className="nav-cta entry-cta">{experience.join} <span aria-hidden="true">↗</span></SiteLink>
      </div>
      <ol className="entry-steps">{[[t.step1,t.step1Desc],[t.step2,t.step2Desc],[t.step3,t.step3Desc]].map(([title,text],index)=>
        <li key={title}><span className="entry-step-number" aria-hidden="true"><bdi>{place(index+1)}</bdi></span><h3>{title}</h3><p>{text}</p></li>)}
      </ol>
    </section>
    <SponsoredDisclosure/>
  </main>;
}

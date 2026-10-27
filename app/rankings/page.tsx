import { AdSlot } from "@/components/ad-slot";
import { SiteLink } from "@/components/site-link";
import { ShareBar } from "@/components/share-bar";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { EntryTiers, FoundingHall, RankPerks } from "@/components/rankings-showcase";
import { entryTiers, foundingHolders, foundingPlaces, liveEntryOrdinals, publicBoard, recentBoardMoves } from "@/lib/preseason/runtime";
import { tierAvailability } from "@/lib/preseason/rules";
import { paymentsOpen } from "@/lib/preseason/payments-open";
import { readViewer } from "@/lib/auth/viewer";
import { readDraftFor, readPublicLogosFor } from "@/lib/business/server";
import { boardToolsCopy } from "@/lib/i18n/board-tools";
import { cleanQuery, matchesQuery, pageOfRank, paginate, seatNames, MAX_QUERY } from "@/lib/rankings/view";
import { experienceLabels } from "@/lib/i18n/experience";
import { getLanguage } from "@/lib/i18n/server";
import { catalogs } from "@/lib/i18n/catalogs";
import { regionName, visitorCountry } from "@/lib/i18n/visitor-country";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { companiesMetadata } from "@/lib/i18n/metadata";
import { sectorKey } from "@/lib/preseason/standings";
export const dynamic="force-dynamic";
export async function generateMetadata({searchParams}:{searchParams:Promise<{country?:string|string[]}>}):Promise<Metadata> {
  const [{t,locale},query]=await Promise.all([getLanguage(),searchParams]);
  // A country's board is its own page for search engines: named, with its own canonical address.
  const code=typeof query.country==="string"&&/^[A-Z]{2}$/.test(query.country)?query.country:null;
  const base=companiesMetadata(t,t.boardDesc);
  if(!code)return {...base,alternates:{canonical:"/rankings"}};
  return {...base,title:`${base.title} · ${regionName(code,locale)??code}`,alternates:{canonical:`/rankings?country=${code}`}};
}
/** Query parameters may repeat; use the first value, just like URLSearchParams.get. */
const firstQueryValue=(value:unknown):string|undefined=>typeof value==="string"?value:Array.isArray(value)&&typeof value[0]==="string"?value[0]:undefined;
export default async function RankingsPage({searchParams}:{searchParams:Promise<{country?:string|string[];sector?:string|string[];q?:string|string[];page?:string|string[]}>}) {
  const [board,places,holders,tiers,query,{t,locale},requestHeaders,viewer]=await Promise.all([publicBoard(),foundingPlaces(),foundingHolders(),entryTiers(),searchParams,getLanguage(),headers(),readViewer()]);
  // Open places per price tier: real counts, and only once payments are open.
  const tierOpen=tiers&&paymentsOpen?tierAvailability(tiers,await liveEntryOrdinals()):null;
  const moves=board.state==="ready"&&board.rows.length>0
    ?(await recentBoardMoves()).filter(move=>board.rows.some(row=>row.slug===move.slug)):[];
  const filters={country:firstQueryValue(query.country),sector:firstQueryValue(query.sector)};
  const tools=boardToolsCopy(locale);
  const number=new Intl.NumberFormat(locale);
  // The board in pages of fifty, searchable by name. Every row keeps its board
  // rank, so a search or a later page never reads as a different position.
  const search=cleanQuery(firstQueryValue(query.q));
  const filtered=board.rows.filter(c=>(!filters.country||c.country===filters.country)&&(!filters.sector||sectorKey(c.sector)===sectorKey(filters.sector)));
  const view=paginate(filtered.filter(c=>matchesQuery(c.name,search)),firstQueryValue(query.page));
  const rows=view.rows;
  const linkTo=(changes:{page?:number;q?:string}):`/${string}`=>{
    const params=new URLSearchParams();
    if(filters.country)params.set("country",filters.country);
    if(filters.sector)params.set("sector",filters.sector);
    const q=changes.q??search; if(q)params.set("q",q);
    if(changes.page&&changes.page>1)params.set("page",String(changes.page));
    const text=params.toString();
    return text?`/rankings?${text}`:"/rankings";
  };
  // The signed-in company's own row: where it stands and the page it is on.
  const ownId=viewer?.emailVerified?(await readDraftFor(viewer.accountId))?.companyId??null:null;
  const own=ownId?board.rows.find(c=>c.id===ownId)??null:null;
  const logos=await readPublicLogosFor(rows.map(c=>c.id));
  const seats=seatNames(holders,board.rows);
  const firstPage=view.page===1&&!search;
  const experience=experienceLabels(locale);
  const place=(step:number)=>new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(step);
  // What the promises' pictures need to draw a name the visitor previews: the
  // board's name in every language (theirs first), their country for the map,
  // read from this request only, and whether a Founding Ten place is open.
  const art={locale,tag:t.previewTag,yourCompany:t.previewYourCompany,board:t.board,
    boards:[t.board,...Object.entries(catalogs).filter(([code])=>code!==locale).map(([,catalog])=>catalog.board)],
    country:visitorCountry(requestHeaders.get("cf-ipcountry"),locale),foundingOpen:places?places.open>0:null};
  // The podium's name field is there exactly when the board shows no company.
  const field=board.state==="ready"&&filtered.length===0;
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
      {places&&<FoundingHall places={places} openLabel={t.foundingOpen} note={t.foundingHall} tag={t.previewTag} locale={locale} holders={seats}/>}
    </section>
    {/* A filter's notice is the board's caption, so it stays with the board. */}
    <div className="rank-board">
      {(filters.country||filters.sector)&&<p className="rank-filter">{t.filtered}: <bdi>{[filters.country,filters.sector].filter(Boolean).join(" · ")}</bdi>. <SiteLink href="/rankings">{t.clear}</SiteLink></p>}
      {own&&<p className="rank-own" role="status">{tools.yours.replace("{n}",number.format(own.rank))}{" "}
        <SiteLink href={`${linkTo({page:pageOfRank(own.rank),q:""})}#rank-${own.rank}`}>{tools.show}</SiteLink></p>}
      {board.state==="ready"&&board.rows.length>0&&<form className="rank-search" action="/rankings" method="get" role="search">
        <label htmlFor="rank-search-q">{tools.search}</label>
        {filters.country&&<input type="hidden" name="country" value={filters.country}/>}
        {filters.sector&&<input type="hidden" name="sector" value={filters.sector}/>}
        <input id="rank-search-q" name="q" type="search" defaultValue={search} placeholder={tools.placeholder} maxLength={MAX_QUERY} autoComplete="off"/>
        <button type="submit">{tools.go}</button>
        {search&&<><span className="rank-search-count" role="status">{tools.results.replace("{n}",number.format(view.total))}</span><SiteLink href={linkTo({q:"",page:1})}>{tools.clear}</SiteLink></>}
      </form>}
      <SponsoredBoard rows={rows} state={board.state} podium={firstPage} logos={logos} ownId={ownId}
        emptyOverride={search?<p>{tools.none.replace("{q}",search)}</p>:undefined}/>
      {/* The podium as it stands, shared by the visitor with its card; only once a company is on the board. */}
      {/* Real moves only, from recorded rank changes; the arrows need no translation. */}
      {moves.length>0&&<section className="board-moves" aria-labelledby="board-moves-title">
        <h2 id="board-moves-title">{t.latestMoves}</h2>
        <ul>{moves.map(move=><li key={`${move.slug}-${move.at}-${move.to}`}>
          <SiteLink href={`/companies/${encodeURIComponent(move.slug)}`}><bdi translate="no">{move.name}</bdi></SiteLink>
          <span className={move.from===null||move.to<move.from?"board-move-up":"board-move-down"}><bdi>{move.from===null?"":`#${move.from} `}→ #{move.to}</bdi></span>
        </li>)}</ul>
      </section>}
      {board.state==="ready"&&board.rows.length>0&&<ShareBar path="/rankings" card="/api/podium-card"
        text={`${t.board} · Origin Trophy`} copy={{share:t.share,copy:t.copyLink,copied:t.linkCopied,newTab:t.newTab}}/>}
      {view.pages>1&&<nav className="rank-pages" aria-label={tools.pageOf.replace("{n}",number.format(view.page)).replace("{m}",number.format(view.pages))}>
        {view.page>1?<SiteLink href={linkTo({page:view.page-1})}>← {tools.prev}</SiteLink>:<span aria-hidden="true"/>}
        <span>{tools.pageOf.replace("{n}",number.format(view.page)).replace("{m}",number.format(view.pages))}</span>
        {view.page<view.pages?<SiteLink href={linkTo({page:view.page+1})}>{tools.next} →</SiteLink>:<span aria-hidden="true"/>}
      </nav>}
    </div>
    <RankPerks title={t.perksTitle} perks={[
      {title:t.perk1,text:t.perk1Desc},{title:t.perk2,text:t.perk2Desc},{title:t.perk3,text:t.perk3Desc},
      {title:t.perk4,text:t.perk4Desc},{title:t.perk5,text:t.perk5Desc},{title:t.perk6,text:t.perk6Desc},
    ]} art={art} tryIt={field?{label:t.previewTryIt,shown:t.previewShownHere}:undefined}/>
    {tiers&&<EntryTiers tiers={tiers} locale={locale} open={tierOpen} copy={{title:t.tiersTitle,range:t.tierRange,open:t.tierOpen,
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
    <AdSlot surface="rankings" label={t.adLabel}/>
    <SponsoredDisclosure/>
  </main>;
}

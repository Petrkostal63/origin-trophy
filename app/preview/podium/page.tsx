import type { Metadata } from "next";
import { PodiumScroll } from "@/components/podium-scroll";
import { SiteLink } from "@/components/site-link";
import { euro, SponsoredDisclosure } from "@/components/sponsored-board";
import { publicBoard } from "@/lib/preseason/runtime";
import { getLanguage } from "@/lib/i18n/server";
import { experienceLabels } from "@/lib/i18n/experience";
import { podiumPlaces } from "@/lib/podium/phases";
import "./podium.css";

/**
 * Concept A preview for the founder: the board's top three on a WebGL podium
 * that builds up as you scroll. Not linked from navigation, not indexed.
 *
 * Data is the live public board (lib/preseason/runtime.ts publicBoard), the
 * same path the rankings podium uses; places with no company stay empty and
 * say so with the board's existing empty copy. Every string is existing i18n.
 */
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Origin Trophy",robots:{index:false,follow:false}};

export default async function PodiumPreviewPage() {
  const [board,{t,locale}]=await Promise.all([publicBoard(),getLanguage()]);
  const places=podiumPlaces(board.state==="ready"?board.rows:[]);
  const rank=(n:number)=>new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(n);
  const empty=places.every(place=>!place.row);
  const labels=<>
    <ol className="podium-scroll-places" dir="ltr">
      {places.map(({rank:n,row})=><li key={n} data-rank={n} data-empty={row?undefined:""}>
        <span className="podium-scroll-rank"><bdi>{rank(n)}</bdi></span>
        {row
          ?<div dir="auto"><p className="eyebrow">{t.position}</p>
            <h2><SiteLink href={`/companies/${encodeURIComponent(row.slug)}`}><bdi translate="no">{row.name}</bdi></SiteLink></h2>
            <p><bdi>{row.country} · {row.sector}</bdi></p>
            <p><strong><bdi>{euro(row.supportMinor,locale)}</bdi></strong> <span>{t.support}</span></p></div>
          :null}
      </li>)}
    </ol>
    {board.state==="unavailable"
      ?<div className="podium-scroll-copy" role="status"><h2>{t.unavailable}</h2><p>{t.retry}</p></div>
      :empty||places.some(place=>!place.row)
        ?<div className="podium-scroll-copy"><p className="eyebrow">{t.chapter}</p><h2>{t.empty}</h2><p>{t.emptyDesc}</p><p className="board-empty-note">{t.emptyNote}</p></div>
        :null}
  </>;
  const action=<div className="podium-scroll-cta">
    <h2>{t.joinTitle}</h2>
    <p>{t.joinDesc}</p>
    <SiteLink className="nav-cta" href="/join">{experienceLabels(locale).join}</SiteLink>
  </div>;
  return <main className="podium-preview-page">
    <PodiumScroll labels={labels} action={action}/>
    <div className="podium-scroll-disclosure"><SponsoredDisclosure/></div>
  </main>;
}

import { SiteLink } from "@/components/site-link";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { publicBoard } from "@/lib/preseason/runtime";
import { applyRankingFilters, type RankingFilterValue } from "@/lib/preseason/ranking-filters";
import { getLanguage } from "@/lib/i18n/server";

export const dynamic="force-dynamic";

export default async function RankingsPage({
  searchParams,
}:{
  searchParams:Promise<{country?:RankingFilterValue;sector?:RankingFilterValue}>;
}) {
  const [board,rawFilters,{t}]=await Promise.all([publicBoard(),searchParams,getLanguage()]);
  const filtered=applyRankingFilters(board.rows,rawFilters);

  const filterSummary=filtered.active
    ?<p>{t.filtered}: <bdi>{[filtered.country,filtered.sector].filter(Boolean).join(" · ")}</bdi>.{" "}
      <SiteLink href="/rankings">{t.clear}</SiteLink></p>
    :null;

  const boardView=board.state==="ready"&&filtered.noMatches
    ?<div className="board-empty" role="status">
      <h2>{t.noMatches}</h2>
      <p><SiteLink href="/rankings">{t.clear}</SiteLink></p>
    </div>
    :<SponsoredBoard rows={filtered.rows} state={board.state} podium/>;

  return <main className="inner-page">
    <div className="page-kicker">{t.sponsored}</div>
    <div className="page-title-row"><div><h1>{t.board}</h1><p>{t.boardDesc}</p></div></div>
    {filterSummary}
    {boardView}
    <SponsoredDisclosure/>
  </main>;
}

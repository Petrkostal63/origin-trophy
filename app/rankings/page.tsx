import { SiteLink } from "@/components/site-link";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { publicBoard } from "@/lib/preseason/runtime";
import { getLanguage } from "@/lib/i18n/server";
import { sectorKey } from "@/lib/preseason/standings";
export const dynamic="force-dynamic";
export default async function RankingsPage({searchParams}:{searchParams:Promise<{country?:string;sector?:string}>}) {
  const [board,filters,{t}]=await Promise.all([publicBoard(),searchParams,getLanguage()]);
  const rows=board.rows.filter(c=>(!filters.country||c.country===filters.country)&&(!filters.sector||sectorKey(c.sector)===sectorKey(filters.sector)));
  return <main className="inner-page"><div className="page-kicker">{t.sponsored}</div><div className="page-title-row"><div><h1>{t.board}</h1><p>{t.boardDesc}</p></div></div>{(filters.country||filters.sector)&&<p>{t.filtered}: <bdi>{filters.country} {filters.sector}</bdi>. <SiteLink href="/rankings">{t.clear}</SiteLink></p>}<SponsoredBoard rows={rows} state={board.state} podium/><SponsoredDisclosure/></main>;
}

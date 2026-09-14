import Link from "next/link";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { publicBoard } from "@/lib/preseason/runtime";
export const dynamic="force-dynamic";
export default async function RankingsPage({searchParams}:{searchParams:Promise<{country?:string;sector?:string}>}) {
  const [board,filters]=await Promise.all([publicBoard(),searchParams]);
  const rows=board.rows.filter(c=>(!filters.country||c.country===filters.country)&&(!filters.sector||c.sector===filters.sector));
  return <main className="inner-page"><div className="page-kicker">PRE-SEASON · PAID VISIBILITY</div><div className="page-title-row"><div><h1>Sponsored Founding Board</h1><p>Global visibility ordered by confirmed eligible promotional support.</p></div></div>{(filters.country||filters.sector)&&<p>Showing {filters.country} {filters.sector}. Positions retain their world rank. <Link href="/rankings">Clear filters</Link></p>}<SponsoredBoard rows={rows} state={board.state} podium/><SponsoredDisclosure/></main>;
}

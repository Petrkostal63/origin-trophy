import Link from "next/link";
import { publicBoard } from "@/lib/preseason/runtime";
import { SponsoredBoard, SponsoredDisclosure, euro } from "@/components/sponsored-board";
export const dynamic="force-dynamic";
export default async function SectorsPage() {
  const board=await publicBoard();
  const sectors=[...new Set(board.rows.map(c=>c.sector))].sort();
  return <main className="inner-page"><div className="page-kicker">SPONSORED FOUNDING BOARD</div><div className="page-title-row"><div><h1>Sectors</h1><p>Explore confirmed paid visibility by company sector.</p></div></div>{!sectors.length?<SponsoredBoard {...board}/>:<div className="card-grid">{sectors.map(sector=>{const rows=board.rows.filter(c=>c.sector===sector);return <Link key={sector} className="standing-card" href={"/rankings?sector="+encodeURIComponent(sector)}><h2>{sector}</h2><p>{rows.length} companies</p><p>{euro(rows.reduce((sum,c)=>sum+c.supportMinor,0))} eligible support</p></Link>;})}</div>}<SponsoredDisclosure/></main>;
}

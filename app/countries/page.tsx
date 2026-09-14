import Link from "next/link";
import { publicBoard } from "@/lib/preseason/runtime";
import { SponsoredBoard, SponsoredDisclosure, euro } from "@/components/sponsored-board";
export const dynamic="force-dynamic";
export default async function CountriesPage() {
  const board=await publicBoard();
  const countries=[...new Set(board.rows.map(c=>c.country))].sort();
  return <main className="inner-page"><div className="page-kicker">SPONSORED FOUNDING BOARD</div><div className="page-title-row"><div><h1>Countries</h1><p>Explore confirmed paid visibility by company country.</p></div></div>{!countries.length?<SponsoredBoard {...board}/>:<div className="card-grid">{countries.map(country=>{const rows=board.rows.filter(c=>c.country===country);return <Link key={country} className="standing-card" href={"/rankings?country="+encodeURIComponent(country)}><h2>{country}</h2><p>{rows.length} companies</p><p>{euro(rows.reduce((sum,c)=>sum+c.supportMinor,0))} eligible support</p></Link>;})}</div>}<SponsoredDisclosure/></main>;
}

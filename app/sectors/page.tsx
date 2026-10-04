import { SiteLink } from "@/components/site-link";
import { publicBoard } from "@/lib/preseason/runtime";
import { SponsoredBoard, SponsoredDisclosure, euro } from "@/components/sponsored-board";
import { getLanguage } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { companiesMetadata } from "@/lib/i18n/metadata";
export const dynamic="force-dynamic";
/** A view of the companies' board, named as one. */
export async function generateMetadata():Promise<Metadata> {
  const {t}=await getLanguage();
  return companiesMetadata(t,t.sectorsDesc,`${t.board} · ${t.sectors}`);
}
export default async function Page() {
  const [board,{t,locale}]=await Promise.all([publicBoard(),getLanguage()]);
  const groups=[...new Set(board.rows.map(c=>c.sector))].sort((a,b)=>a.localeCompare(b,locale));
  return <main className="inner-page sectors-page"><div className="page-kicker">{t.board}</div><div className="page-title-row"><div><h1>{t.sectors}</h1><p>{t.sectorsDesc}</p></div></div>{!groups.length?<SponsoredBoard {...board}/>:<div className="card-grid">{groups.map(group=>{const rows=board.rows.filter(c=>c.sector===group);return <SiteLink key={group} className="standing-card" href={`/rankings?sector=${encodeURIComponent(group)}`}><h2><bdi>{group}</bdi></h2><p>{t.companyCount}: {new Intl.NumberFormat(locale).format(rows.length)}</p><p>{t.support}: <bdi>{euro(rows.reduce((sum,c)=>sum+c.supportMinor,0),locale)}</bdi></p></SiteLink>;})}</div>}<SponsoredDisclosure/></main>;
}

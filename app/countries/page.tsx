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
  return companiesMetadata(t,t.countriesDesc,`${t.board} · ${t.countries}`);
}
export default async function Page() {
  const [board,{t,locale}]=await Promise.all([publicBoard(),getLanguage()]);
  const groups=[...new Set(board.rows.map(c=>c.country))].sort((a,b)=>a.localeCompare(b,locale));
  return <main className="inner-page countries-page"><div className="page-kicker">{t.board}</div><div className="page-title-row"><div><h1>{t.countries}</h1><p>{t.countriesDesc}</p></div></div>{!groups.length?<SponsoredBoard {...board}/>:<div className="card-grid">{groups.map(group=>{const rows=board.rows.filter(c=>c.country===group);return <SiteLink key={group} className="standing-card" href={`/rankings?country=${encodeURIComponent(group)}`}><h2><bdi>{group}</bdi></h2><p>{t.companyCount}: {new Intl.NumberFormat(locale).format(rows.length)}</p><p>{t.support}: <bdi>{euro(rows.reduce((sum,c)=>sum+c.supportMinor,0),locale)}</bdi></p></SiteLink>;})}</div>}<SponsoredDisclosure/></main>;
}

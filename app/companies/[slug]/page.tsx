import Link from "next/link";
import { notFound } from "next/navigation";
import { publicBoard } from "@/lib/preseason/runtime";
import { SponsoredDisclosure, euro } from "@/components/sponsored-board";
import { getLanguage } from "@/lib/i18n/server";
export const dynamic="force-dynamic";
export default async function CompanyPage({params}:{params:Promise<{slug:string}>}) {
  const [board,{slug},{t,locale}]=await Promise.all([publicBoard(),params,getLanguage()]);
  if(board.state==="unavailable")return <main className="inner-page"><h1>{t.unavailable}</h1><p>{t.retry}</p></main>;
  const company=board.rows.find(c=>c.slug===slug);
  if(!company)notFound();
  return <main className="company-page"><Link className="back-link" href="/rankings">{t.back} · {t.rankings}</Link><div className="profile-grid"><section className="profile-main"><p className="page-kicker"><bdi>{company.country} · {company.sector}</bdi></p><h1><bdi translate="no">{company.name}</bdi></h1><p className="profile-summary" dir="auto">{company.summary}</p><div className="profile-status"><span>{t.verification}</span><strong>{t.verified}</strong></div></section><aside className="profile-score"><span>{t.position}</span><strong><bdi>#{company.rank}</bdi></strong><div><span>{t.support}</span><b><bdi>{euro(company.supportMinor,locale)}</bdi></b></div></aside></div><a className="profile-cta" href={"/api/share/"+encodeURIComponent(company.slug)}>{t.download}</a><SponsoredDisclosure/></main>;
}

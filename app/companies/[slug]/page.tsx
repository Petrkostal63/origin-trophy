import Link from "next/link";
import { notFound } from "next/navigation";
import { publicBoard } from "@/lib/preseason/runtime";
import { SponsoredDisclosure, euro } from "@/components/sponsored-board";
export const dynamic="force-dynamic";
export default async function CompanyPage({params}:{params:Promise<{slug:string}>}) {
  const [board,{slug}]=await Promise.all([publicBoard(),params]);
  if(board.state==="unavailable")return <main className="inner-page"><h1>Profile unavailable</h1><p>Please try again shortly.</p></main>;
  const company=board.rows.find(c=>c.slug===slug);
  if(!company)notFound();
  const share=<a className="profile-cta" href={"/api/share/"+encodeURIComponent(company.slug)}>Download sponsored visibility card</a>;
  return <main className="company-page"><Link className="back-link" href="/rankings">Back to sponsored board</Link><div className="profile-grid"><section className="profile-main"><p className="page-kicker">{company.country} · {company.sector}</p><h1>{company.name}</h1><p className="profile-summary">{company.summary}</p><div className="profile-status"><span>COMPANY REVIEW</span><strong>Verified company</strong></div></section><aside className="profile-score"><span>SPONSORED WORLD POSITION</span><strong>#{company.rank}</strong><div><span>ELIGIBLE SUPPORT</span><b>{euro(company.supportMinor)}</b></div></aside></div>{share}<SponsoredDisclosure/></main>;
}

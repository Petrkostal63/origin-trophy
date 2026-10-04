import { ShareCardActions } from "@/components/share-card-actions";
import { SiteLink } from "@/components/site-link";
import { notFound } from "next/navigation";
import { publicBoard } from "@/lib/preseason/runtime";
import { readPublicLogoFor } from "@/lib/business/server";
import { CompanyLogo } from "@/components/company-logo";
import { SponsoredDisclosure, euro } from "@/components/sponsored-board";
import { getLanguage } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { companiesMetadata } from "@/lib/i18n/metadata";
export const dynamic="force-dynamic";
/** A company's page previews as that company on the companies' board, with its sponsored position. */
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata> {
  const [board,{slug},{t}]=await Promise.all([publicBoard(),params,getLanguage()]);
  const company=board.rows.find(c=>c.slug===slug);
  return company?companiesMetadata(t,`${t.position} #${company.rank} · ${t.board}`,company.name):companiesMetadata(t,t.boardDesc);
}
export default async function CompanyPage({params}:{params:Promise<{slug:string}>}) {
  const [board,{slug},{t,locale}]=await Promise.all([publicBoard(),params,getLanguage()]);
  if(board.state==="unavailable")return <main className="inner-page"><h1>{t.unavailable}</h1><p>{t.retry}</p></main>;
  const company=board.rows.find(c=>c.slug===slug);
  if(!company)notFound();
  // The company id comes from the board row this page already resolved, never
  // from the URL: the slug picks the company, and the logo is read for the
  // company that was picked. The read returns an approved asset whose bytes the
  // service has just verified, or nothing - so no pending, rejected,
  // superseded, legacy or unreadable asset can reach this markup.
  const logo=await readPublicLogoFor(company.id);
  return <main className="company-page"><SiteLink className="back-link" href="/rankings">{t.back} · {t.rankings}</SiteLink><div className="profile-grid"><section className="profile-main"><CompanyLogo logo={logo}/><p className="page-kicker"><bdi>{company.country} · {company.sector}</bdi></p><h1><bdi translate="no">{company.name}</bdi></h1><p className="profile-summary" dir="auto">{company.summary}</p><div className="profile-status"><span>{t.verification}</span><strong>{t.verified}</strong></div></section><aside className="profile-score"><span>{t.position}</span><strong><bdi>#{company.rank}</bdi></strong><div><span>{t.support}</span><b><bdi>{euro(company.supportMinor,locale)}</bdi></b></div></aside></div><ShareCardActions slug={company.slug} download={t.download} unavailable={t.unavailable} retry={t.retry}/><SponsoredDisclosure/></main>;
}

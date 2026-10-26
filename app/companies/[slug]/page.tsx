import { companySupportPath } from "@/lib/business/support-info";
import { supportInfoCopy } from "@/lib/i18n/support-info";
import { ShareCardActions } from "@/components/share-card-actions";
import { SiteLink } from "@/components/site-link";
import { notFound } from "next/navigation";
import { publicBoard } from "@/lib/preseason/runtime";
import { isProfileReviewer, readBestRankFor, readPublicCompanyProfile, readPublicLogoFor } from "@/lib/business/server";
import { readViewer } from "@/lib/auth/viewer";
import { ProfileModeration } from "@/components/profile-moderation";
import { CompanyProfilePublic } from "@/components/company-profile-public";
import { profileCopy } from "@/lib/i18n/profile-copy";
import { CompanyLogo } from "@/components/company-logo";
import { SponsoredDisclosure, euro } from "@/components/sponsored-board";
import { getLanguage } from "@/lib/i18n/server";
import { regionName } from "@/lib/i18n/visitor-country";
import { surroundings } from "@/lib/preseason/standings";
import { ShareBar } from "@/components/share-bar";
import { BadgeOffer } from "@/components/badge-offer";
import type { Metadata } from "next";
import { companiesMetadata } from "@/lib/i18n/metadata";
import { badgeName } from "@/lib/site-badge";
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
  const [logo,profile,viewer,best]=await Promise.all([readPublicLogoFor(company.id),readPublicCompanyProfile(company.id),readViewer(),readBestRankFor(company.id)]);
  const moderator=viewer?await isProfileReviewer(viewer.accountId):false;
  const pcopy=profileCopy(locale);
  const number=new Intl.NumberFormat(locale);
  const country=regionName(company.country,locale)??company.country;
  const around=surroundings(board.rows,company);
  return <main className="company-page"><SiteLink className="back-link" href="/rankings">{t.back} · {t.rankings}</SiteLink><div className="profile-grid"><section className="profile-main"><CompanyLogo logo={logo}/><p className="page-kicker"><bdi>{country}</bdi> · <bdi>{company.sector}</bdi></p><h1><bdi translate="no">{company.name}</bdi></h1><p className="profile-summary" dir="auto">{company.summary}</p><div className="profile-status"><span>{t.verification}</span><strong>{profile.basis==="domain"?pcopy.domainVerified:profile.basis==="register"?pcopy.registerVerified:t.verified}</strong>{profile.basis!=="review"&&<small className="profile-basis-note">{profile.basis==="domain"?pcopy.domainVerifiedNote:pcopy.registerVerifiedNote}</small>}</div>
<CompanyProfilePublic profile={profile} copy={pcopy} locale={locale} slug={company.slug}/>
      {moderator&&<>{profile.hidden&&<p className="flow-note">{pcopy.hiddenNote}</p>}
        <ProfileModeration companyId={company.id} hidden={profile.hidden} copy={pcopy.moderation}/></>}
    </section><aside className="profile-score"><span>{t.position}</span><strong><bdi>#{number.format(company.rank)}</bdi></strong><div><span>{t.support}</span><b><bdi>{euro(company.supportMinor,locale)}</bdi></b></div>{best!==null&&best<company.rank&&<div><span>{t.bestPosition}</span><b><bdi>#{number.format(best)}</bdi></b></div>}</aside></div>
    {/* Where the company stands around itself - in its country, in its sector,
        between its neighbours on the board - all from the same confirmed rows. */}
    <ul className="profile-standing">
      <li><SiteLink href={`/rankings?country=${encodeURIComponent(company.country)}`}><span>{t.countryPosition}</span><strong>#{number.format(around.countryPlace)}</strong><small><bdi>{country}</bdi> · {t.companyCount}: {number.format(around.countryCount)}</small></SiteLink></li>
      <li><SiteLink href={`/rankings?sector=${encodeURIComponent(company.sector)}`}><span>{t.sectorPosition}</span><strong>#{number.format(around.sectorPlace)}</strong><small><bdi>{company.sector}</bdi> · {t.companyCount}: {number.format(around.sectorCount)}</small></SiteLink></li>
      {around.above&&<li><SiteLink href={`/companies/${encodeURIComponent(around.above.slug)}`}><span>{t.placeAbove}</span><strong>#{number.format(around.above.rank)} <bdi translate="no">{around.above.name}</bdi></strong>{around.gapMinor===0?<small>{t.supportTie}</small>:around.gapMinor!==null&&<small>{t.supportGap}: <bdi>{euro(around.gapMinor,locale)}</bdi></small>}</SiteLink></li>}
      {around.below&&<li><SiteLink href={`/companies/${encodeURIComponent(around.below.slug)}`}><span>{t.placeBelow}</span><strong>#{number.format(around.below.rank)} <bdi translate="no">{around.below.name}</bdi></strong></SiteLink></li>}
    </ul>
    <p><SiteLink className="nav-cta" href={companySupportPath(company.slug)}>{supportInfoCopy(locale).action}</SiteLink></p>{/* Shared by the visitor, with the card image where the device allows it;
        the text says what the place is: a sponsored position. */}
    <ShareBar path={`/companies/${encodeURIComponent(company.slug)}`} card={`/api/share/${encodeURIComponent(company.slug)}?moment=auto`} text={`${company.name} · ${t.position} #${company.rank} · Origin Trophy`} copy={{share:t.share,copy:t.copyLink,copied:t.linkCopied,newTab:t.newTab}}/>
    {/* The company's badge for its own website: its sponsored position, kept current. */}
    <BadgeOffer slug={company.slug} locale={locale} copy={{title:t.badgeTitle,help:t.badgeHelp,copy:t.badgeCopy,copied:t.badgeCopied,alt:`Origin Trophy — ${badgeName(company.name)} — ${t.position}`}}/>
    <ShareCardActions slug={company.slug} download={t.download} unavailable={t.unavailable} retry={t.retry}/><SponsoredDisclosure/></main>;
}

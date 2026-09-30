import type { Metadata } from "next";
import { cache } from "react";
import { SiteLink } from "@/components/site-link";
import { notFound } from "next/navigation";
import { publicBoard } from "@/lib/preseason/runtime";
import { readPublicBusinessProfile, readPublicLogoFor } from "@/lib/business/server";
import { CompanyLogo } from "@/components/company-logo";
import { SponsoredDisclosure, euro } from "@/components/sponsored-board";
import { getLanguage } from "@/lib/i18n/server";
import { publicBusinessSeo } from "@/lib/business/profile-seo";

export const dynamic="force-dynamic";

const readProfile=cache(readPublicBusinessProfile);

export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata> {
  const {slug}=await params;
  const result=await readProfile(slug);
  if(result.state!=="ready"||!result.profile)return {title:"Origin Trophy"};

  const seo=publicBusinessSeo(result.profile);
  return {
    title:seo.title,
    description:seo.description,
    alternates:{canonical:seo.canonical},
    openGraph:{
      type:"website",
      siteName:"Origin Trophy",
      title:seo.title,
      description:seo.description,
      url:seo.canonical,
    },
    twitter:{
      card:"summary",
      title:seo.title,
      description:seo.description,
    },
  };
}

function publicWebsite(value:string|null):{href:string;label:string}|null {
  if(!value)return null;
  try {
    const url=new URL(value);
    if(url.protocol!=="http:"&&url.protocol!=="https:")return null;
    return {href:url.href,label:url.hostname.replace(/^www\./,"")};
  } catch { return null; }
}

export default async function CompanyPage({params}:{params:Promise<{slug:string}>}) {
  const [{slug},{t,locale}]=await Promise.all([params,getLanguage()]);
  const [profileRead,board]=await Promise.all([readProfile(slug),publicBoard()]);

  if(profileRead.state==="unavailable")
    return <main className="inner-page"><h1>{t.unavailable}</h1><p>{t.retry}</p></main>;

  const company=profileRead.profile;
  if(!company)notFound();

  // The public identity and the sponsored ranking are intentionally separate.
  // Approval can publish a real Business profile before that Business has any
  // eligible paid support. Only an actual row on the canonical live board may
  // produce a sponsored position, support amount, share card or disclosure.
  const ranked=board.state==="ready"?board.rows.find(row=>row.id===company.id)??null:null;

  // The company id comes from the approved public profile record, never from
  // the URL. The logo service can return only an approved, integrity-checked
  // asset, or nothing.
  const logo=await readPublicLogoFor(company.id);
  const website=publicWebsite(company.website);

  return <main className="company-page">
    <SiteLink className="back-link" href="/rankings">{t.back} · {t.rankings}</SiteLink>
    <div className="profile-grid">
      <section className="profile-main">
        <CompanyLogo logo={logo}/>
        <p className="page-kicker"><bdi>{company.country} · {company.sector}</bdi></p>
        <h1><bdi translate="no">{company.name}</bdi></h1>
        {company.summary.trim()?<p className="profile-summary" dir="auto">{company.summary}</p>:null}
        {website?<p className="profile-summary"><a href={website.href} target="_blank"
          rel="noopener noreferrer external"><bdi>{website.label}</bdi></a></p>:null}
        <div className="profile-status"><span>{t.verification}</span><strong>{t.verified}</strong></div>
      </section>

      {ranked?<aside className="profile-score">
        <span>{t.position}</span>
        <strong><bdi>#{ranked.rank}</bdi></strong>
        <div><span>{t.support}</span><b><bdi>{euro(ranked.supportMinor,locale)}</bdi></b></div>
      </aside>:null}
    </div>

    {ranked?<a className="profile-cta"
      href={"/api/share/"+encodeURIComponent(company.slug)}>{t.download}</a>:null}
    {ranked?<SponsoredDisclosure/>:null}
  </main>;
}

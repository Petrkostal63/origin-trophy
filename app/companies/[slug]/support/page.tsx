import { notFound } from "next/navigation";
import { SiteLink } from "@/components/site-link";
import { CompanyLogo } from "@/components/company-logo";
import { SupportExplanation } from "@/components/support-explanation";
import { publicBoard } from "@/lib/preseason/runtime";
import { readPublicLogoFor } from "@/lib/business/server";
import { resolveSupportRecipient, companyProfilePath, companySupportPath } from "@/lib/business/support-info";
import { getLanguage } from "@/lib/i18n/server";
import { supportInfoCopy } from "@/lib/i18n/support-info";
export const dynamic="force-dynamic";
export default async function CompanySupportPage({params}:{params:Promise<{slug:string}>}) {
  const [board,{slug},{t,locale,dir}]=await Promise.all([publicBoard(),params,getLanguage()]);
  const recipient=resolveSupportRecipient(board,slug);
  const copy=supportInfoCopy(locale);
  if(recipient.state==="unavailable")return <main className="inner-page" lang={locale} dir={dir}>
    <h1>{t.unavailable}</h1><p><SiteLink href={companySupportPath(slug)}>{t.retry}</SiteLink></p>
    <SiteLink className="back-link" href="/rankings">{copy.browse}</SiteLink>
  </main>;
  if(recipient.state==="not_found")notFound();
  const company=recipient.company;
  // Only this public row's ID reaches the existing approved-logo reader.
  const logo=await readPublicLogoFor(company.id);
  return <main className="company-page" lang={locale} dir={dir}>
    <SiteLink className="back-link" href={companyProfilePath(company.slug)}>{copy.back}</SiteLink>
    <h1>{copy.action}</h1><section className="profile-main">
      <CompanyLogo logo={logo}/><h2><bdi translate="no">{company.name}</bdi></h2>
      <p><bdi>{company.country} · {company.sector}</bdi></p>
    </section><SupportExplanation locale={locale}/>
    <SiteLink href="/rankings">{copy.browse}</SiteLink>
  </main>;
}

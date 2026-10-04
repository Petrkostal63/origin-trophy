import { SiteLink } from "@/components/site-link";
import { SupportExplanation } from "@/components/support-explanation";
import { getLanguage } from "@/lib/i18n/server";
import { supportInfoCopy } from "@/lib/i18n/support-info";
export const dynamic="force-dynamic";
export default async function SupportPage() {
  const {locale,dir}=await getLanguage();
  const copy=supportInfoCopy(locale);
  return <main className="inner-page" lang={locale} dir={dir}>
    <h1>{copy.title}</h1><SupportExplanation locale={locale}/>
    <SiteLink className="back-link" href="/rankings">{copy.browse}</SiteLink>
  </main>;
}

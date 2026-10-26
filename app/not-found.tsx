import { SiteLink } from "@/components/site-link";
import { getLanguage } from "@/lib/i18n/server";
import { fallbackCopy } from "@/lib/i18n/fallback-pages";

/** Any address that leads nowhere, in the visitor's language, with a way on. */
export default async function NotFound() {
  const {locale,dir}=await getLanguage();
  const copy=fallbackCopy(locale);
  return <main className="inner-page" lang={locale} dir={dir}>
    <h1>{copy.notFoundTitle}</h1>
    <p>{copy.notFoundBody}</p>
    <p><SiteLink className="nav-cta" href="/">{copy.home}</SiteLink>{" "}<SiteLink className="back-link" href="/rankings">{copy.board}</SiteLink></p>
  </main>;
}

import { SiteLink } from "@/components/site-link";
import { getLanguage } from "@/lib/i18n/server";

export default async function NotFound() {
  const {t}=await getLanguage();
  return <main className="inner-page">
    <p className="page-kicker">404</p>
    <h1>{t.notFoundTitle}</h1>
    <p>{t.notFoundDesc}</p>
    <SiteLink className="nav-cta" href="/">← {t.back} · Origin Trophy</SiteLink>
  </main>;
}

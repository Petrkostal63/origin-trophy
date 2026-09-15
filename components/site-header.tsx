import Link from "next/link";
import { getLanguage } from "@/lib/i18n/server";
import { LanguagePicker } from "./language-picker";
export async function SiteHeader() {
  const {locale,t}=await getLanguage();
  return <header className="site-header">
    <Link href="/" className="brand" aria-label="Origin Trophy"><span className="brand-mark" aria-hidden="true"/><span className="brand-signature" translate="no">Origin Trophy</span></Link>
    <div className="header-controls"><nav aria-label={t.rankings}>
      <Link href="/rankings">{t.rankings}</Link><Link href="/countries">{t.countries}</Link><Link href="/sectors">{t.sectors}</Link><Link href="/join" className="nav-cta">{t.entry}</Link>
    </nav><LanguagePicker locale={locale} label={t.language}/></div>
  </header>;
}

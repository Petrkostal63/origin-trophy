import Link from "next/link";
import { getLanguage } from "@/lib/i18n/server";
import { flows } from "@/lib/i18n/flows-en";
import { readViewer } from "@/lib/auth/viewer";
import { LanguagePicker } from "./language-picker";
import { SignOutButton } from "./sign-out-button";
export async function SiteHeader() {
  const [{locale,t},viewer]=await Promise.all([getLanguage(),readViewer()]);
  return <header className="site-header">
    <Link href="/" className="brand" aria-label="Origin Trophy"><span className="brand-mark" aria-hidden="true"/><span className="brand-signature" translate="no">Origin Trophy</span></Link>
    <div className="header-controls"><nav aria-label={t.rankings}>
      <Link href="/rankings">{t.rankings}</Link><Link href="/countries">{t.countries}</Link><Link href="/sectors">{t.sectors}</Link><Link href="/join" className="nav-cta">{t.entry}</Link>
    </nav>
    {/* Rendered from the resolved session, so it can never show a sign-in the
        server would not honour, and never shows an action the API would refuse. */}
    <div className="header-account">
      {viewer
        ?<><Link href="/account" className="account-chip" title={viewer.email}>
            <span className="account-chip-label">{flows.account}</span>
            <span className="account-chip-email">{viewer.email}</span>
            {!viewer.emailVerified&&<span className="account-chip-flag">{flows.accountNotVerified}</span>}
          </Link><SignOutButton className="header-signout"/></>
        :<><Link href="/sign-in" className="header-signin">{flows.signIn}</Link>
          <Link href="/sign-up" className="header-register">{flows.register}</Link></>}
    </div>
    <LanguagePicker locale={locale} label={t.language}/></div>
  </header>;
}

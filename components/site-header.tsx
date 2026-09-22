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
    {/* Deliberately unlabelled. This is the page's only navigation landmark, so
        it is announced as "navigation" on its own; the label it used to carry
        was `t.rankings`, which named one of its four destinations and told a
        screen-reader user this was a rankings menu. A correct name would have to
        be a new catalogue key in all twenty languages, and a wrong name is worse
        than none - see the note at the top of `lib/i18n/flows-en.ts`. */}
    <div className="header-controls"><nav>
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

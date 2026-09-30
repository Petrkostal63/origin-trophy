import { SiteLink } from "@/components/site-link";
import { getLanguage } from "@/lib/i18n/server";
import { authFlows } from "@/lib/i18n/auth-flows";
import { readViewer } from "@/lib/auth/viewer";
import { LanguagePicker } from "./language-picker";
import { SignOutButton } from "./sign-out-button";
export async function SiteHeader() {
  const [{locale,t},viewer]=await Promise.all([getLanguage(),readViewer()]);
  const auth=authFlows[locale];
  return <header className="site-header">
    <SiteLink href="/" className="brand" aria-label="Origin Trophy"><span className="brand-mark" aria-hidden="true"/><span className="brand-signature" translate="no">Origin Trophy</span></SiteLink>
    {/* Deliberately unlabelled. This is the page's only navigation landmark, so
        it is announced as "navigation" on its own; the label it used to carry
        was `t.rankings`, which named one of its destinations and told a
        screen-reader user this was a rankings menu. A correct name would have to
        be a new catalogue key in all twenty languages, and a wrong name is worse
        than none - see the note at the top of `lib/i18n/flows-en.ts`. */}
    <div className="header-controls"><nav>
      <SiteLink href="/rankings">{t.rankings}</SiteLink><SiteLink href="/people">{t.peopleNav}</SiteLink><SiteLink href="/countries">{t.countries}</SiteLink><SiteLink href="/sectors">{t.sectors}</SiteLink><SiteLink href="/join" className="nav-cta">{t.entry}</SiteLink>
    </nav>
    {/* Rendered from the resolved session, so it can never show a sign-in the
        server would not honour, and never shows an action the API would refuse. */}
    <div className="header-account">
      {viewer
        ?<><SiteLink href="/account" className="account-chip" title={viewer.email}>
            <span className="account-chip-label">{auth.account}</span>
            <span className="account-chip-email">{viewer.email}</span>
            {!viewer.emailVerified&&<span className="account-chip-flag">{auth.accountNotVerified}</span>}
          </SiteLink><SignOutButton className="header-signout" label={auth.signOut} workingLabel={auth.submitting}/></>
        :<><SiteLink href="/sign-in" className="header-signin">{auth.signIn}</SiteLink>
          <SiteLink href="/sign-up" className="header-register">{auth.register}</SiteLink></>}
    </div>
    <LanguagePicker locale={locale} label={t.language} persist={viewer!==null}/></div>
  </header>;
}

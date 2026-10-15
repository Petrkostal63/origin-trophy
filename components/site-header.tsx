import { SiteLink } from "@/components/site-link";
import { getLanguage } from "@/lib/i18n/server";
import { readViewer } from "@/lib/auth/viewer";
import { LanguagePicker } from "./language-picker";
import { SignOutButton } from "./sign-out-button";
import { InterfaceSound } from "./interface-sound";
import { experienceLabels } from "@/lib/i18n/experience";
import { cookies } from "next/headers";
import { HOW_NAV } from "@/lib/i18n/how-it-works";
import { companiesNavHref, offersCompanyEntry, readWorld, worldHome } from "@/lib/world";
import { NavCurrent } from "./nav-current";
export async function SiteHeader() {
  const [{locale,t,f:flows},viewer,jar]=await Promise.all([getLanguage(),readViewer(),cookies()]);
  // Home is the visitor's own world (lib/world.ts): the individuals' page for
  // an individual, who is not offered the companies' gold way in either.
  const world=readWorld(jar.get("ot-world")?.value);
  const home=worldHome(world), entry=offersCompanyEntry(world);
  const sound=experienceLabels(locale);
  return <header className="site-header">
    <SiteLink href={home} className="brand" aria-label="Origin Trophy"><span className="brand-mark" aria-hidden="true"/><span className="brand-signature" translate="no">Origin Trophy</span></SiteLink>
    {/* Deliberately unlabelled. This is the page's only navigation landmark, so
        it is announced as "navigation" on its own; the label it used to carry
        was `t.rankings`, which named one of its destinations and told a
        screen-reader user this was a rankings menu. A correct name would have to
        be a new catalogue key in all twenty languages, and a wrong name is worse
        than none. */}
    <div className="header-controls"><nav>
      {/* The two boards by whom they rank - companies, individuals - so
          neither reads as the other's: the companies' board with its country
          and sector views together, then the individuals' own. The page's
          board is marked: coloured by the stylesheet, announced by NavCurrent. */}
      <SiteLink href={companiesNavHref(world)} data-nav="/rankings" className="nav-business">{t.businessNav}</SiteLink><SiteLink href="/countries" className="nav-business-view">{t.countries}</SiteLink><SiteLink href="/sectors" className="nav-business-view">{t.sectors}</SiteLink><SiteLink href="/people" className="nav-people">{t.peopleNav}</SiteLink><SiteLink href="/how-it-works" className="nav-how">{HOW_NAV[locale]}</SiteLink>{entry&&<SiteLink href="/join" className="nav-cta">{sound.join}</SiteLink>}
    </nav><NavCurrent/>
    {/* Rendered from the resolved session, so it can never show a sign-in the
        server would not honour, and never shows an action the API would refuse. */}
    <div className="header-account">
      {viewer
        ?<><SiteLink href="/account" className="account-chip" title={viewer.email}>
            <span className="account-chip-label">{flows.account}</span>
            <span className="account-chip-email">{viewer.email}</span>
            {!viewer.emailVerified&&<span className="account-chip-flag">{flows.accountNotVerified}</span>}
          </SiteLink><SignOutButton className="header-signout" messages={flows}/></>
        :<><SiteLink href="/sign-in" className="header-signin">{sound.signIn}</SiteLink>
          <SiteLink href="/sign-up" className="header-register">{sound.register}</SiteLink></>}
    </div>
    <InterfaceSound label={sound.sound} unavailable={sound.unavailable}/>
    {/* On a phone the language and the way in share a row, so the gold entry is
        never the item cut off at the end of a scrolling strip. There the copy in
        the navigation is hidden and this one shown, so exactly one is ever in
        the page; on wider screens this row dissolves (display:contents). */}
    <div className="header-locale-row"><LanguagePicker locale={locale} label={t.language} persist={!!viewer&&viewer.platformRole!=="guest"}/>
      {entry&&<SiteLink href="/join" className="nav-cta header-join">{sound.join}</SiteLink>}</div></div>
  </header>;
}

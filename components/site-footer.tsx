import { Fragment } from "react";
import { SiteLink } from "@/components/site-link";
import { getLanguage } from "@/lib/i18n/server";
import { sentences } from "@/lib/sentences";
import { HOW_NAV } from "@/lib/i18n/how-it-works";
export async function SiteFooter() {
  const {t,locale}=await getLanguage();
  const items=[["terms",t.terms],["privacy",t.privacy],["commercial",t.commercial],["preseason",t.preseason],["refunds",t.refunds],["verification",t.verification],["prohibited",t.prohibited]];
  // The painted ring, the name in its serif, and the line the homepage closes
  // on - the house's signature at the foot of every page. On a narrow phone
  // the motto breaks between its sentences, never inside one.
  return <footer><div className="footer-brand"><span className="footer-mark" aria-hidden="true"/><span className="footer-wordmark" translate="no">ORIGIN TROPHY</span><span className="footer-motto">{sentences(t.ambition).map((sentence,i)=><Fragment key={i}>{i>0&&" "}<span>{sentence}</span></Fragment>)}</span></div><div className="policy-links"><SiteLink href="/how-it-works">{HOW_NAV[locale]}</SiteLink><SiteLink href="/story">{t.storyNav}</SiteLink>{items.map(([slug,label])=><SiteLink key={slug} href={`/policies/${slug}`}>{label}</SiteLink>)}<a href="mailto:office@origintrophy.com" translate="no">office@origintrophy.com</a></div>
    {/* Required by the CC BY 4.0 textures; the rest is credit that is simply due.
        Names and licence only, so it needs no translation. See public/sky/ATTRIBUTION.md. */}
    <p className="sky-credit" translate="no">Sky: NASA · Yale Bright Star Catalogue · Solar System Scope, <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noreferrer" target="_blank">CC BY 4.0</a>, modified</p>
  </footer>;
}

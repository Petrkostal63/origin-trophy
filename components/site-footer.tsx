import { Fragment } from "react";
import { SiteLink } from "@/components/site-link";
import { getLanguage } from "@/lib/i18n/server";
import { sentences } from "@/lib/sentences";
import { OPERATOR } from "@/lib/legal/privacy";
export async function SiteFooter() {
  const {t}=await getLanguage();
  const items=[["terms",t.terms],["privacy",t.privacy],["commercial",t.commercial],["preseason",t.preseason],["refunds",t.refunds],["verification",t.verification]];
  // The painted ring, the name in its serif, and the line the homepage closes
  // on - the house's signature at the foot of every page. On a narrow phone
  // the motto breaks between its sentences, never inside one.
  return <footer><div className="footer-brand"><span className="footer-mark" aria-hidden="true"/><span className="footer-wordmark" translate="no">ORIGIN TROPHY</span><span className="footer-motto">{sentences(t.ambition).map((sentence,i)=><Fragment key={i}>{i>0&&" "}<span>{sentence}</span></Fragment>)}</span></div><div className="policy-links"><SiteLink href="/story">{t.storyNav}</SiteLink>{items.map(([slug,label])=><SiteLink key={slug} href={`/policies/${slug}`}>{label}</SiteLink>)}</div>
    {/* Required by the CC BY 4.0 textures; the rest is credit that is simply due.
        Names and licence only, so it needs no translation. See public/sky/ATTRIBUTION.md. */}
    {/* Who runs the site, as the law asks every trader to say. A name, a
        registry number and an address: nothing here to translate. */}
    <p className="operator-line" translate="no">{OPERATOR.name} · IČO {OPERATOR.id} · {OPERATOR.address} · <a href={"mailto:"+OPERATOR.email}>{OPERATOR.email}</a></p>
    <p className="sky-credit" translate="no">Sky: NASA · Yale Bright Star Catalogue · Solar System Scope, <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noreferrer" target="_blank">CC BY 4.0</a>, modified</p>
  </footer>;
}

import { SiteLink } from "@/components/site-link";
import { getLanguage } from "@/lib/i18n/server";
export async function SiteFooter() {
  const {t}=await getLanguage();
  const items=[["terms",t.terms],["privacy",t.privacy],["commercial",t.commercial],["preseason",t.preseason],["refunds",t.refunds],["verification",t.verification]];
  return <footer><span translate="no">ORIGIN TROPHY</span><div className="policy-links">{items.map(([slug,label])=><SiteLink key={slug} href={`/policies/${slug}`}>{label}</SiteLink>)}</div>
    {/* Required by the CC BY 4.0 textures; the rest is credit that is simply due.
        Names and licence only, so it needs no translation. See public/sky/ATTRIBUTION.md. */}
    <p className="sky-credit" translate="no">Sky: NASA · Yale Bright Star Catalogue · Solar System Scope, <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noreferrer" target="_blank">CC BY 4.0</a>, modified</p>
  </footer>;
}

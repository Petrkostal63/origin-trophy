import { SiteLink } from "@/components/site-link";
import { getLanguage } from "@/lib/i18n/server";
export async function SiteFooter() {
  const {t}=await getLanguage();
  const items=[["terms",t.terms],["privacy",t.privacy],["commercial",t.commercial],["preseason",t.preseason],["refunds",t.refunds],["verification",t.verification]];
  return <footer><span translate="no">ORIGIN TROPHY</span><div className="policy-links">{items.map(([slug,label])=><SiteLink key={slug} href={`/policies/${slug}`}>{label}</SiteLink>)}</div></footer>;
}

import Link from "next/link";
export function SiteFooter() {
 return <footer><span>ORIGIN TROPHY</span><div className="policy-links"><Link href="/policies/terms">Terms</Link><Link href="/policies/privacy">Privacy</Link><Link href="/policies/commercial">Commercial disclosure</Link><Link href="/policies/preseason">Pre-season rules</Link><Link href="/policies/refunds">Refunds</Link><Link href="/policies/verification">Verification</Link></div></footer>;
}

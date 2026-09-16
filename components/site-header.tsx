import Link from "next/link";
import { OriginMark } from "@/components/origin-mark";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="Origin Trophy home">
        <span className="brand-mark"><OriginMark /></span>
        <span className="brand-lockup"><strong>ORIGIN</strong><span>TROPHY</span></span>
      </Link>
      <nav aria-label="Primary navigation">
        <Link href="/rankings">Rankings</Link>
        <Link href="/countries" className="nav-secondary">Countries</Link>
        <Link href="/sectors" className="nav-secondary">Sectors</Link>
        <Link href="/games">Games</Link>
        <Link href="/join" className="nav-cta">Register company</Link>
      </nav>
    </header>
  );
}

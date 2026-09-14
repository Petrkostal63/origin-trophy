import Link from "next/link";
import { Trophy } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="Origin Trophy home">
        <span className="brand-mark"><Trophy aria-hidden="true" /></span>
        <span>ORIGIN TROPHY</span>
      </Link>
      <nav aria-label="Primary navigation">
        <Link href="/rankings">Rankings</Link>
        <Link href="/countries">Countries</Link>
        <Link href="/sectors">Sectors</Link>
        <Link href="/join" className="nav-cta">Join the season</Link>
      </nav>
    </header>
  );
}

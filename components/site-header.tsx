import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="Origin Trophy home">
        <span className="brand-mark" aria-hidden="true" />
        <span className="brand-signature">Origin Trophy</span>
      </Link>
      <nav aria-label="Primary navigation">
        <Link href="/rankings">Rankings</Link>
        <Link href="/countries">Countries</Link>
        <Link href="/sectors">Sectors</Link>
        <Link href="/join" className="nav-cta">Founding entry</Link>
      </nav>
    </header>
  );
}

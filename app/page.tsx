import Link from "next/link";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { publicBoard } from "@/lib/preseason/runtime";
import { BrandIntro } from "@/components/brand-intro";
export const dynamic="force-dynamic";
export default async function Home() {
  const board=await publicBoard();
  return <main>
    <BrandIntro />
    <section className="preseason-hero">
      <div className="world-backdrop" aria-hidden="true" />
      <div className="hero-content">
        <div className="hero-monogram" role="img" aria-label="Origin Trophy OT monogram" />
        <p className="hero-wordmark">ORIGIN TROPHY</p>
        <p className="eyebrow">THE FOUNDING CHAPTER</p>
        <h1>A place on the<br/><em>world stage.</em></h1>
        <p className="lede">A global stage for ambitious companies.<br/>Sponsored visibility first. Competition to follow.</p>
        <Link href="/join" className="nav-cta hero-entry">Discover founding entry <span aria-hidden="true">↗</span></Link>
        <p className="hero-note">Pre-season in preparation · Registration opens later</p>
      </div>
      <div className="hero-bottom"><span>ONE WORLD. ORIGINAL AMBITION.</span><a href="#founding-board">Explore the board <span aria-hidden="true">↓</span></a></div>
    </section>
    <section className="ranking-section" id="founding-board">
      <div className="section-heading"><div><p className="eyebrow">CONFIRMED SUPPORT · PUBLIC VISIBILITY</p><h2>Sponsored Founding Board</h2></div><Link href="/rankings">View all companies ↗</Link></div>
      <SponsoredBoard rows={board.rows.slice(0,5)} state={board.state} podium/><SponsoredDisclosure/>
    </section>
    <section className="games-strip"><div><span>THE NEXT CHAPTER · IN DEVELOPMENT</span><h2><Link href="/games">Origin Games</Link></h2></div><p>Companies will meet through intelligence, strategy and skill. Sponsored pre-season position will not determine competitive results.</p></section>
  </main>;
}

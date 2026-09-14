import Link from "next/link";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { publicBoard } from "@/lib/preseason/runtime";
export const dynamic="force-dynamic";
export default async function Home() {
  const board=await publicBoard();
  return <main><section className="preseason-hero"><p className="eyebrow">ORIGIN TROPHY · PRE-SEASON</p><h1>A place on the<br/>world stage.</h1><p className="lede">Founding companies support the creation of a global arena for brands. Join the pre-season for clearly disclosed sponsored visibility.</p><Link href="/join" className="nav-cta hero-entry">Explore founding entry</Link><p className="hero-note">Sponsored visibility now. Competitive Games later.</p></section><section className="ranking-section"><div className="section-heading"><div><p className="eyebrow">CONFIRMED SUPPORT · PUBLIC VISIBILITY</p><h2>Sponsored Founding Board</h2></div><Link href="/rankings">View all companies</Link></div><SponsoredBoard rows={board.rows.slice(0,5)} state={board.state} podium/><SponsoredDisclosure/></section><section className="games-strip"><div><span>THE NEXT CHAPTER</span><h2><Link href="/games">Origin Games</Link></h2></div><p>Companies will meet through intelligence, strategy and skill. Sponsored pre-season position will not determine competitive results.</p></section></main>;
}

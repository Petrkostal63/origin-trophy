import { SiteLink } from "@/components/site-link";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { BrandIntro } from "@/components/brand-intro";
import { publicBoard } from "@/lib/preseason/runtime";
import { getLanguage } from "@/lib/i18n/server";
export const dynamic="force-dynamic";
export default async function Home() {
  const [board,{t}]=await Promise.all([publicBoard(),getLanguage()]);
  return <main>
    <BrandIntro skip={t.skip} replay={t.replay}/>
    <section className="preseason-hero">
      <div className="hero-stage">
      <div className="hero-content">
        <div className="hero-monogram" role="img" aria-label="Origin Trophy"/>
        <p className="hero-wordmark" translate="no">ORIGIN TROPHY</p>
        <p className="eyebrow">{t.chapter}</p>
        <h1>{t.titleA}<br/><em>{t.titleB}</em></h1>
        <p className="lede">{t.hero}</p>
        <SiteLink href="/join" className="nav-cta hero-entry">{t.discover}<span aria-hidden="true">↗</span></SiteLink>
        <p className="hero-note">{t.preparing}</p>
      </div>
      <SiteLink href="/countries" className="world-stage" aria-label={t.countries}>
        <div className="world-backdrop" aria-hidden="true"/>
        <span className="world-caption">{t.countries} <span aria-hidden="true">↗</span></span>
      </SiteLink>
      </div>
      <div className="hero-bottom"><span>{t.ambition}</span><a href="#founding-board">{t.explore} ↓</a></div>
    </section>
    <section className="ranking-section" id="founding-board">
      <div className="section-heading"><div><p className="eyebrow">{t.sponsored}</p><h2>{t.board}</h2></div><SiteLink href="/rankings">{t.all} ↗</SiteLink></div>
      <SponsoredBoard rows={board.rows.slice(0,5)} state={board.state} podium/><SponsoredDisclosure/>
    </section>
    <section className="games-strip"><div><span>{t.next}</span><h2><SiteLink href="/games" translate="no">Origin Games</SiteLink></h2></div><p>{t.gamesDesc}</p></section>
  </main>;
}

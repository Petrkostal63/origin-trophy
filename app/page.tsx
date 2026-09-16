import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Globe2, ShieldCheck, Swords, UsersRound } from "lucide-react";

import { RankingTable } from "@/components/ranking-table";
import { companies } from "@/lib/origin-data";

export default function Home() {
  const champion = companies[0];

  return (
    <main>
      <section className="scoreboard" aria-labelledby="season-title">
        <div className="season-rail">
          <span><i aria-hidden="true" /> FOUNDING SEASON</span>
          <span>2026 · GLOBAL COMPANY LEAGUE</span>
        </div>
        <div className="champion-grid">
          <div className="champion-copy">
            <p className="eyebrow"><Globe2 aria-hidden="true" /> The global arena for companies</p>
            <h1 id="season-title">Where companies<br />become champions.</h1>
            <p className="lede">Build your company team, challenge verified rivals and climb the world, country and sector rankings.</p>
            <div className="hero-actions">
              <Link href="/join" className="primary-action">Register your company <ArrowRight aria-hidden="true" /></Link>
              <Link href="#how-it-works" className="secondary-action">How the league works</Link>
            </div>
            <div className="trust-line" aria-label="Participation requirements">
              <span><Check aria-hidden="true" /> Work email</span>
              <span><Check aria-hidden="true" /> Verified company</span>
              <span><Check aria-hidden="true" /> Fair-play rules</span>
            </div>
          </div>
          <article className="number-one" aria-label="Current world number one">
            <span className="arena-code">LIVE / WORLD TABLE</span>
            <div className="rank-watermark">01</div>
            <div className="leader-meta">
              <span className="leader-badge">CURRENT CHAMPION</span>
              <p>{champion.name}</p>
              <div className="leader-line"><span>{champion.country}</span><span>{champion.sector}</span></div>
              <div className="leader-score"><strong>{champion.originScore.toFixed(2)}</strong><span>ORIGIN SCORE</span></div>
              <Link href="/join" className="leader-challenge">Your company is unranked <ArrowRight aria-hidden="true" /></Link>
            </div>
          </article>
        </div>
      </section>

      <section className="league-path" id="how-it-works" aria-labelledby="league-path-title">
        <div className="path-intro">
          <p className="eyebrow">YOUR ROAD TO THE TROPHY</p>
          <h2 id="league-path-title">Enter as a company.<br />Compete as a team.</h2>
        </div>
        <div className="path-grid">
          <article><span>01</span><ShieldCheck aria-hidden="true" /><h3>Verify</h3><p>Register with a work email and confirm your company domain.</p></article>
          <article><span>02</span><UsersRound aria-hidden="true" /><h3>Build your team</h3><p>Invite colleagues and appoint captains and players.</p></article>
          <article><span>03</span><Swords aria-hidden="true" /><h3>Challenge rivals</h3><p>Play Company Duels, earn rating points and rise through the season.</p></article>
        </div>
        <Link href="/join" className="path-cta">Claim your company place <ArrowUpRight aria-hidden="true" /></Link>
      </section>

      <section className="ranking-section" aria-labelledby="ranking-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">THE OFFICIAL TABLE · DEMO DATA</p>
            <h2 id="ranking-title">World ranking</h2>
          </div>
          <div className="ranking-actions" aria-label="Ranking views">
            <Link href="/rankings" className="active">World</Link>
            <Link href="/countries">By country</Link>
            <Link href="/sectors">By sector</Link>
          </div>
        </div>

        <RankingTable rows={companies.slice(0, 5)} />
        <div className="ranking-footer">
          <p>Standings update weekly during the Founding Season.</p>
          <Link href="/rankings">View the full ranking <ArrowUpRight aria-hidden="true" /></Link>
        </div>
      </section>

      <section className="games-strip">
        <div><span>THE CHALLENGE ARENA</span><h2><Link href="/games">Origin Games</Link></h2></div>
        <div className="games-copy"><p>Verified companies meet in skill-based team challenges. The first format, Company Duel, is designed for teams across time zones.</p><Link href="/games">Explore the arena <ArrowRight aria-hidden="true" /></Link></div>
        <span className="games-year">OG</span>
      </section>
    </main>
  );
}

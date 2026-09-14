import Link from "next/link";
import { ArrowUpRight, Globe2 } from "lucide-react";

import { RankingTable } from "@/components/ranking-table";
import { companies } from "@/lib/origin-data";

export default function Home() {
  const champion = companies[0];

  return (
    <main>
      <section className="scoreboard" aria-labelledby="season-title">
        <div className="season-rail">
          <span>FOUNDING SEASON</span>
          <span>2026 · LIVE</span>
        </div>
        <div className="champion-grid">
          <div className="champion-copy">
            <p className="eyebrow"><Globe2 aria-hidden="true" /> World leader · Week 37</p>
            <h1 id="season-title">The world’s<br />brand championship.</h1>
            <p className="lede">Companies compete across one global table. Visibility, momentum and verified promotional support shape the standings.</p>
          </div>
          <article className="number-one" aria-label="Current world number one">
            <div className="rank-watermark">01</div>
            <div className="leader-meta">
              <span className="leader-badge">WORLD #1</span>
              <p>{champion.name}</p>
              <div className="leader-line"><span>{champion.country}</span><span>{champion.sector}</span></div>
              <div className="leader-score"><strong>{champion.originScore.toFixed(2)}</strong><span>ORIGIN SCORE</span></div>
            </div>
          </article>
        </div>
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
        <div><span>COMING NEXT</span><h2><Link href="/games">Origin Games</Link></h2></div>
        <p>Live brand challenges will extend the championship beyond the table. Planned for 2027.</p>
        <span className="games-year">27</span>
      </section>
    </main>
  );
}

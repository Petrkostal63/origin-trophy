import Link from "next/link";
import { ArrowLeft, ArrowRight, Clock3, ShieldCheck, Swords, UsersRound } from "lucide-react";

export default function GamesPage() {
  return (
    <main className="games-page">
      <Link href="/" className="back-link"><ArrowLeft aria-hidden="true" /> Back to championship</Link>
      <div className="games-hero">
        <span>ORIGIN GAMES · FOUNDING ACCESS</span>
        <h1>Challenge companies.<br />Win as a team.</h1>
        <p>A private competitive arena for verified companies. Create a roster, challenge a rival and earn your position in a separate global Games ranking.</p>
        <Link href="/join" className="primary-action">Register your company <ArrowRight aria-hidden="true" /></Link>
        <div aria-hidden="true">OG</div>
      </div>
      <section className="game-format" aria-labelledby="company-duel-title">
        <div className="game-format-heading"><span>FIRST FORMAT / 01</span><h2 id="company-duel-title">Company Duel</h2><p>Five asynchronous rounds built for international teams—competitive without requiring everyone to be online at once.</p></div>
        <div className="game-features">
          <article><UsersRound aria-hidden="true" /><strong>Teams of 3–5</strong><span>Represent one verified company.</span></article>
          <article><Clock3 aria-hidden="true" /><strong>Across time zones</strong><span>Submit each round before its deadline.</span></article>
          <article><Swords aria-hidden="true" /><strong>Skill-based rounds</strong><span>Knowledge, estimation and strategy.</span></article>
          <article><ShieldCheck aria-hidden="true" /><strong>Auditable results</strong><span>Server scoring and a fair dispute process.</span></article>
        </div>
      </section>
    </main>
  );
}

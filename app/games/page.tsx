import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function GamesPage() {
  return (
    <main className="games-page">
      <Link href="/" className="back-link"><ArrowLeft aria-hidden="true" /> Back to championship</Link>
      <div className="games-hero">
        <span>ORIGIN GAMES · PLANNED 2027</span>
        <h1>Live challenges.<br />One global arena.</h1>
        <p>Origin Games is reserved as a future bounded module. Its rules, event model and scoring relationship will be defined only after the core ranking system is stable.</p>
        <div aria-hidden="true">27</div>
      </div>
    </main>
  );
}

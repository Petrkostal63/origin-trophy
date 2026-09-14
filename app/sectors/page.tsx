import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { sectorStandings } from "@/lib/origin-data";

export default function SectorsPage() {
  return (
    <main className="inner-page">
      <div className="page-kicker">FOUNDING SEASON · DEMO DATA</div>
      <div className="page-title-row"><div><h1>Sectors</h1><p>Every industry crowns its own leader on the road to the world title.</p></div></div>
      <div className="sector-list">
        {sectorStandings.map((sector) => (
          <Link href={`/rankings?sector=${encodeURIComponent(sector.name)}`} className="sector-row" key={sector.name}>
            <span className="card-rank">{String(sector.rank).padStart(2, "0")}</span>
            <h2>{sector.name}</h2>
            <span>{sector.leader}</span>
            <span>{sector.companies} companies</span>
            <strong>{sector.score.toFixed(2)}</strong>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        ))}
      </div>
    </main>
  );
}

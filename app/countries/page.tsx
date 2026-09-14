import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { countryStandings } from "@/lib/origin-data";

export default function CountriesPage() {
  return (
    <main className="inner-page">
      <div className="page-kicker">FOUNDING SEASON · DEMO DATA</div>
      <div className="page-title-row"><div><h1>Countries</h1><p>National strength measured across eligible companies in the championship.</p></div></div>
      <div className="card-grid">
        {countryStandings.map((country) => (
          <Link href={`/rankings?country=${country.code}`} className="standing-card" key={country.code}>
            <div className="card-rank">{String(country.rank).padStart(2, "0")}</div>
            <div className="country-code">{country.code}</div>
            <h2>{country.name}</h2>
            <div className="card-stat"><span>{country.companies} companies</span><strong>{country.score.toFixed(2)}</strong></div>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        ))}
      </div>
    </main>
  );
}

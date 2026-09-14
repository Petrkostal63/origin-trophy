import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { companies, formatSpend, type Company } from "@/lib/origin-data";

type RankingMode = "origin" | "promotion";

export function RankingTable({ mode = "origin", rows = companies }: { mode?: RankingMode; rows?: Company[] }) {
  const ranked = [...rows].sort((a, b) =>
    mode === "origin" ? a.rank - b.rank : b.verifiedSpend - a.verifiedSpend,
  );

  return (
    <div className="table-shell">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Rank</TableHead>
            <TableHead>Company</TableHead>
            <TableHead className="hide-mobile">Country</TableHead>
            <TableHead className="hide-mobile">Sector</TableHead>
            <TableHead>{mode === "origin" ? "Origin score" : "Verified promotion"}</TableHead>
            <TableHead><span className="sr-only">Open profile</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ranked.map((company, index) => (
            <TableRow key={company.slug}>
              <TableCell className="rank-cell">{String(mode === "origin" ? company.rank : index + 1).padStart(2, "0")}</TableCell>
              <TableCell>
                <Link className="company-link" href={`/companies/${company.slug}`}>{company.name}</Link>
                <span className="mobile-meta">{company.country} · {company.sector}</span>
              </TableCell>
              <TableCell className="hide-mobile muted-cell">{company.country}</TableCell>
              <TableCell className="hide-mobile muted-cell">{company.sector}</TableCell>
              <TableCell className="score-cell">
                {mode === "origin" ? company.originScore.toFixed(2) : formatSpend(company.verifiedSpend)}
                {mode === "origin" && <small>{company.movement > 0 ? `+${company.movement}` : company.movement < 0 ? company.movement : "—"}</small>}
              </TableCell>
              <TableCell><ArrowUpRight className="row-arrow" aria-hidden="true" /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

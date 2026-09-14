import Link from "next/link";

import { RankingTable } from "@/components/ranking-table";

export default function RankingsPage() {
  return (
    <main className="inner-page">
      <div className="page-kicker">FOUNDING SEASON · DEMO DATA</div>
      <div className="page-title-row">
        <div><h1>World ranking</h1><p>One global table, recalculated weekly throughout the season.</p></div>
        <div className="ranking-actions"><Link className="active" href="/rankings">Origin score</Link><Link href="/rankings/promotion">Promotional spend</Link></div>
      </div>
      <RankingTable />
      <aside className="method-note"><span>METHODOLOGY 01</span><p>The current scaffold uses seeded demonstration data. The production score will combine verified promotional support, season momentum and editorially governed eligibility inputs. Exact weights remain an open product decision.</p></aside>
    </main>
  );
}

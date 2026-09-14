import Link from "next/link";

import { RankingTable } from "@/components/ranking-table";

export default function PromotionRankingPage() {
  return (
    <main className="inner-page">
      <div className="page-kicker">VERIFIED PROMOTION · DEMO DATA</div>
      <div className="page-title-row">
        <div><h1>Promotional ranking</h1><p>Companies ordered by eligible, verified promotional support in the current season.</p></div>
        <div className="ranking-actions"><Link href="/rankings">Origin score</Link><Link className="active" href="/rankings/promotion">Promotional spend</Link></div>
      </div>
      <RankingTable mode="promotion" />
      <aside className="method-note"><span>TRANSPARENCY 01</span><p>Production entries will require evidence, review status and a complete audit trail. Spend alone will not determine the overall Origin Score.</p></aside>
    </main>
  );
}

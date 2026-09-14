import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export default function JoinPage() {
  return (
    <main className="join-page">
      <div className="page-kicker">FOUNDING SEASON · COMPANY ENTRY</div>
      <div className="join-grid">
        <section>
          <h1>Enter the first season.</h1>
          <p className="profile-summary">Origin Trophy is preparing its founding field of companies. Entry will combine company verification, sector placement and evidence for eligible promotional activity.</p>
        </section>
        <ol className="process-list">
          <li><span>01</span><div><strong>Company identity</strong><p>Verify the legal entity, official domain and authorised representative.</p></div></li>
          <li><span>02</span><div><strong>Championship class</strong><p>Confirm the primary country and sector used in the public tables.</p></div></li>
          <li><span>03</span><div><strong>Promotion evidence</strong><p>Submit eligible campaign records for review and audit.</p></div></li>
        </ol>
      </div>
      <div className="application-state">
        <div><span>APPLICATION WORKFLOW</span><strong>Scheduled for Milestone 2</strong></div>
        <p>The public scaffold is live; secure submissions and reviewer tools are the next implementation step.</p>
        <Link href="/rankings">Explore the demo ranking <ArrowUpRight aria-hidden="true" /></Link>
      </div>
    </main>
  );
}

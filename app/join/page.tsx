import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export default function JoinPage() {
  return (
    <main className="join-page">
      <div className="page-kicker">FOUNDING SEASON · COMPANY ENTRY</div>
      <div className="join-grid">
        <section>
          <h1>Claim your place.</h1>
          <p className="profile-summary">Register your company for the Founding Season, build your official team and prepare to challenge verified rivals around the world.</p>
        </section>
        <ol className="process-list">
          <li><span>01</span><div><strong>Create your account</strong><p>Use your work email so your identity can be connected to the right company.</p></div></li>
          <li><span>02</span><div><strong>Verify the company</strong><p>Confirm the official domain, legal entity, country and sector.</p></div></li>
          <li><span>03</span><div><strong>Build the founding team</strong><p>Invite colleagues, choose a captain and enter the championship arena.</p></div></li>
        </ol>
      </div>
      <div className="application-state">
        <div><span>FOUNDING ACCESS</span><strong>Registration is being prepared</strong></div>
        <p>Secure work-email registration and company verification are the next release. The current tables use clearly labelled demonstration data.</p>
        <Link href="/rankings">Explore the championship <ArrowUpRight aria-hidden="true" /></Link>
      </div>
    </main>
  );
}

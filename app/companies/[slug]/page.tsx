import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

import { companies, formatSpend } from "@/lib/origin-data";

export function generateStaticParams() {
  return companies.map((company) => ({ slug: company.slug }));
}

export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = companies.find((item) => item.slug === slug);
  if (!company) notFound();

  return (
    <main className="company-page">
      <Link href="/rankings" className="back-link"><ArrowLeft aria-hidden="true" /> Back to ranking</Link>
      <div className="profile-grid">
        <section className="profile-main">
          <p className="page-kicker">{company.countryCode} · {company.sector} · FOUNDED {company.founded}</p>
          <h1>{company.name}</h1>
          <p className="profile-summary">{company.summary}</p>
          <div className="profile-status"><span>FOUNDING SEASON</span><strong>Verified profile</strong></div>
        </section>
        <aside className="profile-score">
          <span>WORLD RANK</span>
          <strong>#{String(company.rank).padStart(2, "0")}</strong>
          <div><span>ORIGIN SCORE</span><b>{company.originScore.toFixed(2)}</b></div>
        </aside>
      </div>
      <section className="profile-metrics">
        <article><span>Promotion score</span><strong>{company.promotionScore.toFixed(1)}</strong><p>Season-normalized promotional support.</p></article>
        <article><span>Verified promotion</span><strong>{formatSpend(company.verifiedSpend)}</strong><p>Eligible demonstration spend in the current season.</p></article>
        <article><span>Movement</span><strong>{company.movement > 0 ? `+${company.movement}` : company.movement || "—"}</strong><p>Change since the previous weekly table.</p></article>
      </section>
      <Link className="profile-cta" href="/join">Claim or update this company <ArrowUpRight aria-hidden="true" /></Link>
    </main>
  );
}

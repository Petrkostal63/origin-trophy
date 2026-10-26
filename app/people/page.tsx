import { SiteLink } from "@/components/site-link";
import { EmptyPodium } from "@/components/empty-podium";
import { getLanguage } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { individualsMetadata } from "@/lib/i18n/metadata";
import { WorldDoor } from "@/components/world-door";
import { reserveCopy, fill } from "@/lib/i18n/people-reserve";
import { readPersonBoard, reservationCount } from "@/lib/people/reservation-server";
import { regionName } from "@/lib/i18n/visitor-country";
export const dynamic="force-dynamic";
/** The individuals' page describes itself to individuals, in link previews too. */
export async function generateMetadata():Promise<Metadata> {
  const {t}=await getLanguage();
  return individualsMetadata(t);
}

/**
 * The individuals' world, exactly as far as it exists today.
 *
 * The founder opened this world for launch on 2026-09-23. Individuals rank on
 * a board of their own that is never mixed with companies (MASTER_PLAN §2.2).
 * Profiles for individuals are the next slice, so this page offers the one real
 * step there is - an account - and says plainly that profiles follow. The board
 * is shown empty because it is empty: no sample people, no placeholder names,
 * and a disclosure that says what a sponsored position does and does not mean
 * for a person.
 */
export default async function PeoplePage() {
  const [{t,locale},reserved,board]=await Promise.all([getLanguage(),reservationCount(),readPersonBoard()]);
  const reserve=reserveCopy(locale);
  return <main className="people-page">
    <section className="preseason-hero people-hero">
      <div className="hero-content">
        <p className="eyebrow entry-eyebrow">{t.peopleNav}</p>
        {/* The individuals' own title: the companies' home speaks to companies. */}
        <h1>{t.peopleTitleA} <em>{t.peopleTitleB}</em></h1>
        <p className="lede">{t.peopleHero}</p>
        {/* Until payments for individuals open, the one real step is reserving
            the public name (founder decision 2026-10-14); the page explains
            the rest to signed-out visitors. The count is real or not shown. */}
        <SiteLink href="/people/reserve" className="nav-cta hero-entry">{reserve.cta}<span aria-hidden="true">↗</span></SiteLink>
        <p className="hero-note">{reserve.lead}</p>
        {reserved!==null&&reserved>0&&<p className="hero-note">{fill(reserve.count,reserved,locale)}</p>}
        {/* For anyone here for a company - chosen by mistake, or a year ago:
            the way to the companies' home, remembered like the question. */}
        <WorldDoor world="business" href="/" className="people-switch">{t.iAmCompany} <span aria-hidden="true">↗</span></WorldDoor>
      </div>
    </section>
    <section className="ranking-section" id="people-board">
      <div className="section-heading"><div><p className="eyebrow">{t.sponsored}</p><h2>{t.peopleBoard}</h2></div></div>
      {/* Real, approved, paid entries only (lib/people/board.ts); otherwise the empty podium. */}
      {board&&board.length>0?<ol className="person-board">{board.map(row=><li key={row.rank}>
          <span className="person-rank"><bdi>#{row.rank}</bdi></span>{" "}
          {/* eslint-disable-next-line @next/next/no-img-element -- an approved portrait served by our own hardened route */}
          {row.portraitId&&<img className="person-portrait" src={`/api/people/portrait/${row.portraitId}`} alt="" width={40} height={40} loading="lazy"/>}
          <bdi translate="no">{row.displayName}</bdi>
          <small> · {regionName(row.country,locale)??row.country}</small></li>)}</ol>
        :<div className="board-empty board-empty-stage">
        <EmptyPodium locale={locale}/>
        <div className="board-empty-copy"><p className="eyebrow">{t.chapter}</p><h2>{t.peopleEmpty}</h2><p>{t.peopleEmptyDesc}</p></div>
      </div>}
      <aside className="method-note"><span>{t.sponsored}</span><p><strong className="disclosure-lead">{t.disclosureLead}</strong> {t.peopleDisclosure}</p></aside>
      {/* How a person whose name is misused reaches us; the operator release then withdraws the entry. */}
      {board&&board.length>0&&<p className="flow-note">{t.peopleReport}</p>}
    </section>
  </main>;
}

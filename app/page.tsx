import { AdSlot } from "@/components/ad-slot";
import { foundingMeter } from "@/lib/founding-meter";
import { WorldHorizons } from "@/components/world-horizons";
import { OrbitalPlanet } from "@/components/orbital-planet";
import { experienceLabels } from "@/lib/i18n/experience";
import { SiteLink } from "@/components/site-link";
import { FoundingCounter } from "@/components/founding-counter";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { BrandIntro } from "@/components/brand-intro";
import { foundingCounter, foundingTitle, entryDoorCopy } from "@/lib/founding-counter";
import { paymentsOpen } from "@/lib/preseason/payments-open";
import { foundingPlaces, publicBoard } from "@/lib/preseason/runtime";
import { getLanguage } from "@/lib/i18n/server";
import { regionName, visitorCountry, visitorCountryCode, worldFirstTaken } from "@/lib/i18n/visitor-country";
import { MapPin, PhonePreview } from "@/components/name-preview";
import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { companiesMetadata } from "@/lib/i18n/metadata";
import { WorldDoor } from "@/components/world-door";
import { readWorld } from "@/lib/world";
import { WaitlistForm } from "@/components/waitlist-form";
import { waitlistCopy } from "@/lib/waitlist/copy";
export const dynamic="force-dynamic";
/** The companies' home describes itself to companies, in link previews too. */
export async function generateMetadata():Promise<Metadata> {
  const {t}=await getLanguage();
  return companiesMetadata(t);
}
export default async function Home() {
  // A visitor who said they are here as an individual has their own home, and
  // is sent there before anything else is read.
  const world=readWorld((await cookies()).get("ot-world")?.value);
  if(world==="person")redirect("/people");
  const [board,places,{t,locale,dir},requestHeaders]=await Promise.all([publicBoard(),foundingPlaces(),getLanguage(),headers()]);
  const experience=experienceLabels(locale);
  const place=(step:number)=>new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(step);
  // Only a visitor who has not yet said whether they are a company or an
  // individual is asked, after the intro, and then shown the vision. See
  // BrandIntro. The country is read from this request for this response only,
  // and only ever shown as its name: the board is one world ranking, so the
  // vision's claim - world number one free or taken - does not depend on it.
  const asking=!world;
  const countryCode=asking?visitorCountryCode(requestHeaders.get("cf-ipcountry")):null;
  // The same request's country, for one more picture: the pin a name the
  // visitor previews on the podium gets on the map. Shown only under that name.
  const visitor=visitorCountry(requestHeaders.get("cf-ipcountry"),locale);
  // An unavailable board only looks empty, so it gets no vision rather than a
  // "number one is free" nobody checked.
  const vision=asking&&board.state==="ready"?{
    copy:{imagine:t.visionImagine,people:t.visionPeople,one:t.visionOne,free:t.visionFree,taken:t.visionTaken,
      win:t.visionWin,you:t.visionYou,cta:t.discover,proceed:t.visionContinue},
    locale,
    country:countryCode?regionName(countryCode,locale):null,
    businessTaken:worldFirstTaken(board.rows),
  }:undefined;
  const counter=foundingCounter(places,t,locale);
  const doors=entryDoorCopy(places,t,locale);
  const countries=[...new Set(board.rows.map(row=>row.country))].sort();
  return <main className="prestige-home">
    <BrandIntro arrival={{locale,imagine:t.visionImagine,people:t.visionPeople,one:t.visionOne,invitation:experience.invitation,
      proceed:t.visionContinue,skip:t.skip,pause:experience.pause,resume:experience.resume,disclosure:t.arrivalDesc,sound:experience.sound,unavailable:experience.unavailable}} skip={t.skip} replay={t.replay} vision={vision} choice={asking?{title:t.chooseTitle,business:t.chooseBusiness,
      businessDesc:doors.businessDesc,person:t.choosePerson,personDesc:doors.personDesc,later:t.chooseLater}:undefined}/>
    <section className="preseason-hero">
      {/* The Earth stands on the side the copy does not: mirrored for right-to-left. */}
      <OrbitalPlanet pause={experience.pause} resume={experience.resume} shift={dir==="rtl"?-0.42:0.42}/>
      <div className="hero-stage">
      <div className="hero-content">
        <div className="hero-monogram" role="img" aria-label="Origin Trophy"/>
        <p className="hero-wordmark" translate="no">ORIGIN TROPHY</p>
        {/* This is the companies' home: it says so before anything else, as the
            individuals' page does for its own visitors. */}
        <p className="eyebrow">{t.businessNav.toLocaleUpperCase(locale)} · {t.heroEyebrow}</p>
        <h1>{t.homeTitleA} <em>{t.homeTitleB}</em></h1>
        <p className="lede">{t.homeLede}</p>
        {/* One primary action; the board is a quiet text link beside it. */}
        <SiteLink href="/join" className="nav-cta hero-entry">{t.claim}<span aria-hidden="true">↗</span></SiteLink>
        <SiteLink href="/rankings" className="hero-secondary">{t.seeBoard} <span aria-hidden="true">↗</span></SiteLink>
        <p className="hero-note">{t.preparing}</p>
      </div>
      </div>
      <div className="hero-bottom"><SiteLink href="/story" className="hero-motto">{t.ambition}</SiteLink></div>
    </section>
    {/* The fork the arrival's question offers, kept on the page for everyone
        who said "just looking" or never saw it: the companies' way in and the individuals' own board, in the
        question's own words. A visitor who chose to be here as a company is
        not asked again - this page is theirs. */}
    {world!=="business"&&<section className="world-choice" aria-labelledby="world-choice-title">
      <h2 id="world-choice-title">{t.chooseTitle}</h2>
      <div className="world-doors">
        {/* The doors remember the choice exactly as the question does. */}
        <WorldDoor world="business" href="/join" className="world-door world-door-business" glow><strong>{t.chooseBusiness}</strong><span>{doors.businessDesc}</span><i aria-hidden="true">↗</i></WorldDoor>
        <WorldDoor world="person" href="/people" className="world-door world-door-person" glow><strong>{t.choosePerson}</strong><span>{doors.personDesc}</span><i aria-hidden="true">↗</i></WorldDoor>
      </div>
    </section>}
    <section className="founding-offer" aria-labelledby="founding-offer-title" data-glow>
      <div className="founding-seal" aria-hidden="true"><span>O / T</span><strong>10</strong><small>FOUNDING TEN</small></div>
      <div className="founding-offer-copy"><p className="eyebrow">{t.chapter}</p><h2 id="founding-offer-title">{foundingTitle(places,t,locale)}</h2>
        {/* The Founding Ten places still open, counted from confirmed entries
            only (lib/preseason/runtime.ts): one light per place, dark once
            taken. Shown only when the counter below is (same validation) and
            only while payments are open: before that, "places left" would read
            as scarcity, so the counter alone states the real count. */}
        {places&&counter&&paymentsOpen&&<p className="founding-places"><span>{t.foundingOpen}</span>
          <span className="founding-places-meter" aria-hidden="true">{foundingMeter(places.limit,places.taken).map((filled,index)=><i key={index} className={filled?"taken":undefined}/>)}</span>
          <strong dir="ltr">{new Intl.NumberFormat(locale).format(places.open)} / {new Intl.NumberFormat(locale).format(places.limit)}</strong></p>}
        <FoundingCounter places={places} t={t} locale={locale}/>
        <p>{t.foundingBody}</p></div>
      <SiteLink href="/join" className="nav-cta">{t.claim} <span aria-hidden="true">↗</span></SiteLink>
    </section>
    {/* The launch waitlist: a consented, double opt-in email for when Founding
        Ten opens. TODO(founder decision, issue #6, 2026-10-05): show no public
        waitlist count here until the number is real and the founder approves. */}
    <section className="waitlist-section" aria-labelledby="home-waitlist-title">
      <WaitlistForm copy={waitlistCopy(t)} locale={locale} idPrefix="home-waitlist"/>
    </section>
    <section className="ranking-section" id="founding-board">
      <div className="section-heading"><div><p className="eyebrow">{t.sponsored}</p><h2>{t.board}</h2></div><SiteLink href="/rankings">{t.all} ↗</SiteLink></div>
      <SponsoredBoard rows={board.rows.slice(0,10)} state={board.state} podium/><SponsoredDisclosure/><AdSlot surface="home" label={t.adLabel}/>
    </section>
    <section className="global-section" aria-labelledby="global-title">
      <div className="global-heading"><div><p className="eyebrow" translate="no">ORIGIN / WORLD</p><h2 id="global-title">{t.countries}</h2><p>{t.countriesDesc}</p></div>
      {board.state==="ready"&&<dl className="global-metrics"><div><dt>{t.companyCount}</dt><dd>{new Intl.NumberFormat(locale).format(board.rows.length)}</dd></div><div><dt>{t.countries}</dt><dd>{new Intl.NumberFormat(locale).format(countries.length)}</dd></div></dl>}</div>
      <SiteLink href="/countries" className="world-stage" aria-label={t.countries}>
        <div className="world-canvas" aria-hidden="true">
          <div className="world-backdrop"/>
          {/* Every border at once, in the brand's gold: a slow pulse and one light
              crossing the whole world. Ambience only - it never marks a country,
              a company or an event, because nothing here has happened yet. */}
          <div className="world-borders-glow"><div className="world-borders"><span className="world-borders-light"/></div></div>
          {/* The one exception, and only on the visitor's own screen: a name they
              typed on the podium gets a pin over their own country, tagged as
              a preview, its ring playing once - never an event or a company. */}
          <MapPin country={visitor} tag={t.previewTag}/>
        </div>
        <span className="world-caption">{t.countries} <span aria-hidden="true">↗</span></span>
      </SiteLink>
      {countries.length>0&&<div className="country-presence">{countries.map(country=><SiteLink key={country} href={`/rankings?country=${encodeURIComponent(country)}`}><bdi>{regionName(country,locale)||country}</bdi> <span aria-hidden="true">↗</span></SiteLink>)}</div>}
      <WorldHorizons locale={locale}/>
    </section>
    {/* The same three steps /join shows, in the same words, so the homepage
        promises nothing the entry page does not. */}
    <section className="entry-section" aria-labelledby="entry-title">
      <div className="entry-heading">
        <p className="eyebrow entry-eyebrow">{t.entry}</p>
        <h2 id="entry-title">{t.joinTitle}</h2>
        <p className="entry-lede">{t.joinDesc}</p>
        <SiteLink href="/join" className="nav-cta entry-cta">{t.claim} <span aria-hidden="true">↗</span></SiteLink>
      </div>
      <ol className="entry-steps">{[[t.step1,t.step1Desc],[t.step2,t.step2Desc],[t.step3,t.step3Desc]].map(([title,text],index)=>
        <li key={title}><span className="entry-step-number" aria-hidden="true"><bdi>{place(index+1)}</bdi></span><h3>{title}</h3><p>{text}</p></li>)}
      </ol>
    </section>
    <section className="mobile-ecosystem">
      <div className="mobile-copy"><p className="eyebrow" translate="no">ORIGIN / EVERYWHERE</p><h2>{t.installDesc}</h2><p>{t.boardDesc}</p><SiteLink href="/rankings" className="nav-cta">{t.rankings} <span aria-hidden="true">↗</span></SiteLink></div>
      <div className="phone-shell"><div className="phone-camera" aria-hidden="true"/><div className="phone-screen"><span className="phone-brand" translate="no">ORIGIN TROPHY</span><p className="eyebrow">{t.sponsored}</p><h3>{t.board}</h3>
        {board.state==="unavailable"?<p>{t.unavailable}</p>:board.rows.length===0?<PhonePreview tag={t.previewTag}><div className="phone-empty"><span aria-hidden="true">—</span><p>{t.empty}</p></div></PhonePreview>:<ol className="phone-ranks">{board.rows.slice(0,3).map(row=><li key={row.id}><bdi>#{row.rank}</bdi><SiteLink href={`/companies/${encodeURIComponent(row.slug)}`}><bdi translate="no">{row.name}</bdi></SiteLink></li>)}</ol>}
        <SiteLink href="/join" className="phone-action">{t.claim} <span aria-hidden="true">↗</span></SiteLink>
      </div></div>
    </section>
    <section className="games-strip">
      <div><span>{t.next}</span><h2><SiteLink href="/games" translate="no">Origin Games</SiteLink></h2><p className="games-motto">{t.gamesTitle}</p></div>
      <div className="games-copy"><p>{t.gamesDesc}</p><p className="games-rule">{t.gamesRule}</p></div>
    </section>
  </main>;
}

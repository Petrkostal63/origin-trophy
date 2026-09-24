import { SiteLink } from "@/components/site-link";
import { SponsoredBoard, SponsoredDisclosure } from "@/components/sponsored-board";
import { BrandIntro } from "@/components/brand-intro";
import { publicBoard } from "@/lib/preseason/runtime";
import { getLanguage } from "@/lib/i18n/server";
import { regionName, visitorCountryCode, worldFirstTaken } from "@/lib/i18n/visitor-country";
import { cookies, headers } from "next/headers";
export const dynamic="force-dynamic";
export default async function Home() {
  const [board,{t,locale},jar,requestHeaders]=await Promise.all([publicBoard(),getLanguage(),cookies(),headers()]);
  const place=(step:number)=>new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(step);
  // Only a visitor who has not yet said whether they are a company or an
  // individual is asked, after the intro, and then shown the vision. See
  // BrandIntro. The country is read from this request for this response only,
  // and only ever shown as its name: the board is one world ranking, so the
  // vision's claim - world number one free or taken - does not depend on it.
  const asking=!jar.get("ot-world");
  const countryCode=asking?visitorCountryCode(requestHeaders.get("cf-ipcountry")):null;
  // An unavailable board only looks empty, so it gets no vision rather than a
  // "number one is free" nobody checked.
  const vision=asking&&board.state==="ready"?{
    copy:{imagine:t.visionImagine,people:t.visionPeople,one:t.visionOne,free:t.visionFree,taken:t.visionTaken,
      win:t.visionWin,you:t.visionYou,cta:t.discover,proceed:t.visionContinue},
    locale,
    country:countryCode?regionName(countryCode,locale):null,
    businessTaken:worldFirstTaken(board.rows),
  }:undefined;
  return <main>
    <BrandIntro skip={t.skip} replay={t.replay} vision={vision} choice={asking?{title:t.chooseTitle,business:t.chooseBusiness,
      businessDesc:t.chooseBusinessDesc,person:t.choosePerson,personDesc:t.choosePersonDesc,later:t.chooseLater}:undefined}/>
    <section className="preseason-hero">
      <div className="hero-stage">
      <div className="hero-content">
        <div className="hero-monogram" role="img" aria-label="Origin Trophy"/>
        <p className="hero-wordmark" translate="no">ORIGIN TROPHY</p>
        <p className="eyebrow">{t.chapter}</p>
        <h1>{t.titleA}<br/><em>{t.titleB}</em></h1>
        <p className="lede">{t.hero}</p>
        <SiteLink href="/join" className="nav-cta hero-entry">{t.discover}<span aria-hidden="true">↗</span></SiteLink>
        <p className="hero-note">{t.preparing}</p>
      </div>
      <SiteLink href="/countries" className="world-stage" aria-label={t.countries}>
        <div className="world-canvas" aria-hidden="true">
          <div className="world-backdrop"/>
          {/* Every border at once, in the brand's gold: a slow pulse and one light
              crossing the whole world. Ambience only - it never marks a country,
              a company or an event, because nothing here has happened yet. */}
          <div className="world-borders-glow"><div className="world-borders"><span className="world-borders-light"/></div></div>
        </div>
        <span className="world-caption">{t.countries} <span aria-hidden="true">↗</span></span>
      </SiteLink>
      </div>
      <div className="hero-bottom"><span>{t.ambition}</span><a href="#founding-board">{t.explore} ↓</a></div>
    </section>
    <section className="ranking-section" id="founding-board">
      <div className="section-heading"><div><p className="eyebrow">{t.sponsored}</p><h2>{t.board}</h2></div><SiteLink href="/rankings">{t.all} ↗</SiteLink></div>
      <SponsoredBoard rows={board.rows.slice(0,5)} state={board.state} podium/><SponsoredDisclosure/>
    </section>
    {/* The same three steps /join shows, in the same words, so the homepage
        promises nothing the entry page does not. */}
    <section className="entry-section" aria-labelledby="entry-title">
      <div className="entry-heading">
        <p className="eyebrow entry-eyebrow">{t.entry}</p>
        <h2 id="entry-title">{t.joinTitle}</h2>
        <p className="entry-lede">{t.joinDesc}</p>
        <SiteLink href="/join" className="nav-cta entry-cta">{t.discover} <span aria-hidden="true">↗</span></SiteLink>
      </div>
      <ol className="entry-steps">{[[t.step1,t.step1Desc],[t.step2,t.step2Desc],[t.step3,t.step3Desc]].map(([title,text],index)=>
        <li key={title}><span className="entry-step-number" aria-hidden="true"><bdi>{place(index+1)}</bdi></span><h3>{title}</h3><p>{text}</p></li>)}
      </ol>
    </section>
    <section className="games-strip">
      <div><span>{t.next}</span><h2><SiteLink href="/games" translate="no">Origin Games</SiteLink></h2><p className="games-motto">{t.gamesTitle}</p></div>
      <div className="games-copy"><p>{t.gamesDesc}</p><p className="games-rule">{t.gamesRule}</p></div>
    </section>
  </main>;
}

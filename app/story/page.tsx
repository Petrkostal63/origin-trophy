import type { Metadata } from "next";
import { WorldDoor } from "@/components/world-door";
import { getLanguage } from "@/lib/i18n/server";
import { storyMetadata } from "@/lib/i18n/metadata";
export const dynamic="force-dynamic";

/** The story belongs to both worlds, so its title names neither. */
export async function generateMetadata():Promise<Metadata> {
  const {t}=await getLanguage();
  return storyMetadata(t);
}

/**
 * The story of Origin Trophy, for anyone who wants it - never a step in the
 * way of choosing: the pre-season and what it honestly sells, the games whose
 * results cannot be bought, the founding chapter, and the rules that do not
 * bend. It ends where every visit begins: which world is yours.
 */
export default async function StoryPage() {
  const {t,locale}=await getLanguage();
  const number=new Intl.NumberFormat(locale,{minimumIntegerDigits:2});
  const chapters=[[t.storyPreseasonTitle,t.storyPreseason],[t.storyGamesTitle,t.storyGames],[t.storyFoundingTitle,t.storyFounding]] as const;
  return <main className="story-page">
    <header className="story-hero">
      <p className="page-kicker">{t.storyNav}</p>
      <h1>{t.storyTitle}</h1>
      <p className="story-lede">{t.storyLede}</p>
    </header>
    <ol className="story-chapters">{chapters.map(([title,text],index)=><li key={title}>
      <span className="story-number" aria-hidden="true">{number.format(index+1)}</span>
      <h2>{title}</h2><p>{text}</p>
    </li>)}</ol>
    <section className="story-rules" aria-labelledby="story-rules-title">
      <h2 id="story-rules-title">{t.storyRulesTitle}</h2>
      <ul>{[t.storyRule1,t.storyRule2,t.storyRule3,t.storyRule4].map(rule=><li key={rule}>{rule}</li>)}</ul>
    </section>
    <section className="story-doors" aria-labelledby="story-doors-title">
      <h2 id="story-doors-title">{t.chooseTitle}</h2>
      <div className="world-doors">
        <WorldDoor world="business" href="/" className="world-door world-door-business"><strong>{t.chooseBusiness}</strong><span>{t.chooseBusinessDesc}</span><i aria-hidden="true">↗</i></WorldDoor>
        <WorldDoor world="person" href="/people" className="world-door world-door-person"><strong>{t.choosePerson}</strong><span>{t.choosePersonDesc}</span><i aria-hidden="true">↗</i></WorldDoor>
      </div>
    </section>
  </main>;
}

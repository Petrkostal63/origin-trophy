import type { EntryTier } from "@/lib/preseason/rules";
import { FoundingSeats, TryItButton } from "./name-preview";
import { PerkArt, type PerkArtCopy, type PerkArtKind } from "./perk-art";

/**
 * What the rankings page shows around the board, so a company can see why it
 * would want a place there - all of it true today:
 * - the Founding Ten places as seats, lit only for confirmed founding entries;
 * - what a place gives (the podium, a company page, the country and sector
 *   views, the share card, the Founding Ten badge, the 20 languages);
 * - the entry tiers of the live pricing, the same numbers checkout quotes.
 * A name the visitor types on the podium appears in the next free seat and in
 * every picture, marked as a preview there (components/name-preview.tsx).
 * No company, count or activity here is invented, and nothing reads a
 * sponsored position as a verdict on quality: the badge marks the order of
 * entry, never a position.
 */

const fill=(template:string,values:Record<string,string>)=>template.replace(/\{(\w+)\}/g,(match,key)=>values[key]??match);

export function FoundingHall({places,openLabel,note,tag,locale}:{
  places:{limit:number;taken:number;open:number};openLabel:string;note:string;tag:string;locale:string;
}) {
  const number=new Intl.NumberFormat(locale);
  return <aside className="founding-hall" aria-label="Founding Ten">
    <p className="founding-hall-kicker" translate="no">FOUNDING TEN</p>
    <FoundingSeats limit={places.limit} taken={places.taken} tag={tag} locale={locale}/>
    <p className="founding-hall-count">
      <strong dir="ltr">{number.format(places.open)}<span> / {number.format(places.limit)}</span></strong>
      <span>{openLabel}</span>
    </p>
    <p className="founding-hall-note">{note}</p>
  </aside>;
}

/** The pictures go with the promises in this order. */
export const PERK_ART:readonly PerkArtKind[]=["podium","page","home","share","badge","languages"];

/**
 * The promises, each with its picture; `tryIt` - only where the page has the
 * podium's name field - offers the way back up to it.
 */
export function RankPerks({title,perks,art,tryIt}:{title:string;perks:readonly {title:string;text:string}[];art:PerkArtCopy;tryIt?:string}) {
  return <section className="rank-perks" aria-labelledby="rank-perks-title">
    <h2 id="rank-perks-title">{title}</h2>
    {tryIt&&<TryItButton label={tryIt}/>}
    <ul>
      {perks.map((perk,index)=><li key={perk.title} data-glow>
        <PerkArt kind={PERK_ART[index]} copy={art}/>
        <h3>{perk.title}</h3>
        <p>{perk.text}</p>
      </li>)}
    </ul>
  </section>;
}

export function EntryTiers({tiers,copy,locale}:{
  tiers:readonly EntryTier[];locale:string;
  copy:{title:string;range:string;open:string;from:string;badge:string;note:string};
}) {
  const number=new Intl.NumberFormat(locale);
  const money=(minor:number)=>new Intl.NumberFormat(locale,{style:"currency",currency:"EUR",
    minimumFractionDigits:minor%100?2:0,maximumFractionDigits:minor%100?2:0}).format(minor/100);
  return <section className="entry-tiers" aria-labelledby="entry-tiers-title">
    <h2 id="entry-tiers-title">{copy.title}</h2>
    <ol>
      {tiers.map(tier=><li key={tier.from} className={tier.badge?"entry-tier-founding":undefined}>
        <span className="entry-tier-range">{tier.through===null
          ?fill(copy.open,{from:number.format(tier.from)})
          :fill(copy.range,{from:number.format(tier.from),through:number.format(tier.through)})}</span>
        <strong className="entry-tier-price"><bdi>{fill(copy.from,{price:money(tier.minimumMinor)})}</bdi></strong>
        {tier.badge&&<span className="entry-tier-badge">{copy.badge}</span>}
      </li>)}
    </ol>
    <p className="entry-tiers-note">{copy.note}</p>
  </section>;
}

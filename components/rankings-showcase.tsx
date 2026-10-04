import type { ReactNode } from "react";
import type { EntryTier } from "@/lib/preseason/rules";
import { foundingMeter } from "@/lib/founding-meter";

/**
 * What the rankings page shows around the board, so a company can see why it
 * would want a place there:
 * - the Founding Ten places as seats, lit while open and dark once a
 *   confirmed founding entry takes one;
 * - what a place gives: the public world board (its top three on the podium),
 *   a company page, the country and sector views, the share card and the 20
 *   languages, all shipped today - and the Founding Ten badge, the
 *   commitment MASTER_PLAN 2.4 makes to the first ten;
 * - the entry tiers of the live pricing, the same numbers checkout quotes.
 * No company, count or activity here is invented, and nothing reads a
 * sponsored position as a verdict on quality: the badge marks the order of
 * entry, never a position.
 */

const fill=(template:string,values:Record<string,string>)=>template.replace(/\{(\w+)\}/g,(match,key)=>values[key]??match);

/** The panel and its copy speak of ten places; any other limit gets no panel. */
export const FOUNDING_TEN=10;

/**
 * The Founding Ten places as seats. Like the homepage's meter, an open place
 * is lit and a taken one goes dark - the light is the invitation. Drawn from
 * the shared meter, so a limit or count it cannot draw truthfully hides the
 * panel rather than drawing something else.
 */
export function FoundingHall({places,openLabel,note,locale}:{
  places:{limit:number;taken:number;open:number};openLabel:string;note:string;locale:string;
}) {
  const seats=places.limit===FOUNDING_TEN?foundingMeter(places.limit,places.taken):[];
  if(!seats.length)return null;
  const number=new Intl.NumberFormat(locale);
  return <aside className="founding-hall" aria-label="Founding Ten">
    <p className="founding-hall-kicker" translate="no">FOUNDING TEN</p>
    <ol className="founding-hall-seats" aria-hidden="true">
      {seats.map((taken,index)=>
        <li key={index} className={taken?"taken":undefined} style={{"--i":index} as React.CSSProperties}><span>{number.format(index+1)}</span></li>)}
    </ol>
    <p className="founding-hall-count">
      <strong dir="ltr">{number.format(places.open)}<span> / {number.format(places.limit)}</span></strong>
      <span>{openLabel}</span>
    </p>
    <p className="founding-hall-note">{note}</p>
  </aside>;
}

// Line icons, one per perk, in the order of RankPerks.
const ICONS:ReactNode[]=[
  <path key="podium" d="M3 20.5h18M5 20.5v-6h4.4v6M9.8 20.5V8.5h4.4v12M14.6 20.5v-4h4.4v4"/>,
  <g key="page"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="9.2" r="2.4"/><path d="M8.5 15h7M8.5 18h4.8"/></g>,
  <g key="home"><path d="M12 21s-6.2-5.6-6.2-11a6.2 6.2 0 0 1 12.4 0c0 5.4-6.2 11-6.2 11z"/><circle cx="12" cy="10" r="2.2"/></g>,
  <g key="share"><rect x="3" y="7" width="13.5" height="12" rx="2"/><path d="M13.5 4H20v6.5M20 4l-7.5 7.5"/></g>,
  <g key="badge"><path d="M12 2.8l7.8 4.5v9.4L12 21.2l-7.8-4.5V7.3z"/><path d="M9.2 9.6l1.5-1v6.8M13.4 10.4c0-1.2.7-1.9 1.6-1.9s1.6.7 1.6 1.9v3.2c0 1.2-.7 1.9-1.6 1.9s-1.6-.7-1.6-1.9z"/></g>,
  <g key="languages"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.9 3.2 2.9 14.8 0 18M12 3c-2.9 3.2-2.9 14.8 0 18"/></g>,
];

export function RankPerks({title,perks}:{title:string;perks:readonly {title:string;text:string}[]}) {
  return <section className="rank-perks" aria-labelledby="rank-perks-title">
    <h2 id="rank-perks-title">{title}</h2>
    <ul>
      {perks.map((perk,index)=><li key={perk.title} data-glow>
        <svg className="rank-perk-icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[index]}</svg>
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

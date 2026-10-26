import { SiteLink } from "@/components/site-link";
import type { EntryTier } from "@/lib/preseason/rules";
import { foundingMeter } from "@/lib/founding-meter";
import { FoundingSeats, TryItButton } from "./name-preview";
import { PerkArt, type PerkArtCopy, type PerkArtKind } from "./perk-art";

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
 * A name the visitor types on the podium appears in the next free seat and in
 * every picture, marked as a preview there (components/name-preview.tsx).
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
 * panel rather than drawing something else. A name the visitor previews takes
 * the first open seat (components/name-preview.tsx).
 */
export function FoundingHall({places,openLabel,note,tag,locale,holders=[]}:{
  places:{limit:number;taken:number;open:number};openLabel:string;note:string;tag?:string;locale:string;
  /** Who sits in each taken seat, in seat order (seatNames, lib/rankings/view.ts). */
  holders?:readonly ({name:string;slug:string}|null)[];
}) {
  const seats=places.limit===FOUNDING_TEN?foundingMeter(places.limit,places.taken):[];
  if(!seats.length)return null;
  const number=new Intl.NumberFormat(locale);
  return <aside className="founding-hall" aria-label="Founding Ten">
    <p className="founding-hall-kicker" translate="no">FOUNDING TEN</p>
    <FoundingSeats limit={places.limit} taken={places.taken} tag={tag??""} locale={locale} holders={holders.map(holder=>holder?.name??null)}/>
    {/* The seats are pictures; the names are said here, each linking to its company. */}
    {holders.some(Boolean)&&<ol className="founding-hall-names">{holders.map((holder,index)=>holder&&<li key={holder.slug} value={index+1}>
      <SiteLink href={`/companies/${encodeURIComponent(holder.slug)}`}><bdi translate="no">{holder.name}</bdi></SiteLink></li>)}</ol>}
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
export function RankPerks({title,perks,art,tryIt}:{title:string;perks:readonly {title:string;text:string}[];art:PerkArtCopy;tryIt?:{label:string;shown:string}}) {
  return <section className="rank-perks" aria-labelledby="rank-perks-title">
    <h2 id="rank-perks-title">{title}</h2>
    {tryIt&&<TryItButton label={tryIt.label} shown={tryIt.shown}/>}
    <ul>
      {perks.map((perk,index)=><li key={perk.title} data-glow>
        <PerkArt kind={PERK_ART[index]} copy={art}/>
        <h3>{perk.title}</h3>
        <p>{perk.text}</p>
      </li>)}
    </ul>
  </section>;
}

export function EntryTiers({tiers,copy,locale,open=null}:{
  tiers:readonly EntryTier[];locale:string;
  /** Places still open per tier (tierAvailability), shown only once payments are open. */
  open?:readonly (number|null)[]|null;
  copy:{title:string;range:string;open:string;from:string;badge:string;note:string};
}) {
  const number=new Intl.NumberFormat(locale);
  const money=(minor:number)=>new Intl.NumberFormat(locale,{style:"currency",currency:"EUR",
    minimumFractionDigits:minor%100?2:0,maximumFractionDigits:minor%100?2:0}).format(minor/100);
  return <section className="entry-tiers" aria-labelledby="entry-tiers-title">
    <h2 id="entry-tiers-title">{copy.title}</h2>
    <ol>
      {tiers.map((tier,index)=><li key={tier.from} className={tier.badge?"entry-tier-founding":undefined}>
        <span className="entry-tier-range">{tier.through===null
          ?fill(copy.open,{from:number.format(tier.from)})
          :fill(copy.range,{from:number.format(tier.from),through:number.format(tier.through)})}</span>
        <strong className="entry-tier-price"><bdi>{fill(copy.from,{price:money(tier.minimumMinor)})}</bdi></strong>
        {tier.badge&&<span className="entry-tier-badge">{copy.badge}</span>}
        {open&&typeof open[index]==="number"&&tier.through!==null&&<span className="entry-tier-left"><bdi>{number.format(open[index]!)} / {number.format(tier.through-tier.from+1)}</bdi></span>}
      </li>)}
    </ol>
    <p className="entry-tiers-note">{copy.note}</p>
  </section>;
}

/**
 * The Founding Ten counter and the empty-board call to action, as pure
 * functions of confirmed data, so what the homepage and /join promise can be
 * tested without a database.
 *
 * Honesty rules (MASTER_PLAN 2.4, AGENTS.md): the counter is built only from
 * the confirmed-entry count and the active tier configuration. When either is
 * missing or inconsistent the counter is simply not shown; nothing is guessed,
 * timed or rounded in the visitor's favour. How many places the later tiers
 * have left is deliberately not shown (founder approval is pending), so the
 * sold-out line states the next price only.
 */
import { paymentsOpen } from "./preseason/payments-open.ts";
import { launchPricing } from "./preseason/rules.ts";

export type FoundingTier={throughOrdinal:number|null;minimumMinor:number};
export type FoundingPlacesData={limit:number;taken:number;open:number;tiers:readonly FoundingTier[]};
export type FoundingCounterCopy={foundingLeft:string;foundingThen:string;foundingFull:string;foundingNow:string;foundingRule:string;foundingSoon:string};
export type FoundingTitleCopy={foundingTitle:string;foundingTitleShort:string;foundingTitleSoon:string;foundingTitleBare:string};
export type EntryDoorCopy={chooseBusinessDesc:string;chooseBusinessDescSoon:string;chooseBusinessDescBare:string;choosePersonDesc:string};

const positiveMoney=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>0;
const fill=(template:string,values:Record<string,string>)=>template.replace(/\{(\w+)\}/g,(whole,key:string)=>key in values?values[key]:whole);
const euros=(minor:number,locale:string)=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(minor/100);

/** The count and tier data, or null when anything is missing or inconsistent. */
function validPlaces(places:FoundingPlacesData|null|undefined):FoundingPlacesData|null {
  if(!places||!Array.isArray(places.tiers))return null;
  const {limit,taken,open,tiers}=places;
  if(!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(taken)||taken<0||taken>limit||open!==limit-taken)return null;
  const [founding,next]=tiers;
  // The first tier must be the Founding Ten tier: its price is the one the
  // counter names, and its last ordinal must be the badge limit being counted.
  if(!founding||founding.throughOrdinal!==limit||!positiveMoney(founding.minimumMinor))return null;
  if(next!==undefined&&!positiveMoney(next.minimumMinor))return null;
  return places;
}

/**
 * While payments are closed (lib/preseason/payments-open.ts) no price reads as
 * an offer: the counter states only the real number of confirmed places taken,
 * with no "places left" framing. `open` is a parameter so tests can inject it.
 */
export function foundingCounter(places:FoundingPlacesData|null|undefined,copy:FoundingCounterCopy,locale:string,paymentsAreOpen:boolean=paymentsOpen):{text:string;rule:string;soldOut:boolean}|null {
  const valid=validPlaces(places);
  if(!valid)return null;
  const {limit,taken,open,tiers}=valid;
  const [founding,next]=tiers;
  const number=new Intl.NumberFormat(locale);
  const soldOut=open===0;
  if(!paymentsAreOpen)return {text:fill(copy.foundingSoon,{taken:number.format(taken),limit:number.format(limit)}),rule:copy.foundingRule,soldOut};
  const nextPrice=next?euros(next.minimumMinor,locale):null;
  const head=soldOut?copy.foundingFull:fill(copy.foundingLeft,{open:number.format(open),
    limit:number.format(limit),price:euros(founding.minimumMinor,locale)});
  const tail=nextPrice===null?"":" "+fill(soldOut?copy.foundingNow:copy.foundingThen,{next:nextPrice});
  return {text:head+tail,rule:copy.foundingRule,soldOut};
}

/**
 * The Founding Ten headline. Tier prices come from the tier configuration, never
 * from copy. Closed: a planned price and no tier ladder. Open: the full ladder
 * when there are exactly three tiers, otherwise only the first price. Without
 * valid tier data: no price at all.
 */
export function foundingTitle(places:FoundingPlacesData|null|undefined,copy:FoundingTitleCopy,locale:string,paymentsAreOpen:boolean=paymentsOpen):string {
  const valid=validPlaces(places);
  const number=new Intl.NumberFormat(locale);
  if(!valid)return fill(copy.foundingTitleBare,{limit:number.format(launchPricing.foundingBadgeLimit)});
  const {limit,tiers}=valid;
  const values={limit:number.format(limit),first:euros(tiers[0].minimumMinor,locale)};
  if(!paymentsAreOpen)return fill(copy.foundingTitleSoon,values);
  if(tiers.length===3&&tiers.every(tier=>positiveMoney(tier.minimumMinor)))
    return fill(copy.foundingTitle,{...values,next:euros(tiers[1].minimumMinor,locale),later:euros(tiers[2].minimumMinor,locale)});
  return fill(copy.foundingTitleShort,values);
}

/**
 * The two entry doors' one-line descriptions. The People door never shows a
 * price (People payments are not open and individual pricing is undecided); the
 * business door shows the entry price as a plan until payments open.
 */
export function entryDoorCopy(places:FoundingPlacesData|null|undefined,copy:EntryDoorCopy,locale:string,paymentsAreOpen:boolean=paymentsOpen):{businessDesc:string;personDesc:string} {
  const valid=validPlaces(places);
  const businessDesc=!valid?copy.chooseBusinessDescBare
    :fill(paymentsAreOpen?copy.chooseBusinessDesc:copy.chooseBusinessDescSoon,{first:euros(valid.tiers[0].minimumMinor,locale)});
  return {businessDesc,personDesc:copy.choosePersonDesc};
}

/**
 * What an empty board offers. Before payments are open the one real step is an
 * account; the price appears only once a visitor can actually pay it.
 */
export type EmptyBoardAction={kind:"claim-priced";minor:number}|{kind:"claim"}|{kind:"register"};
export function emptyBoardAction(input:{paymentsOpen:boolean;entryMinor:number|null;signedIn:boolean}):EmptyBoardAction {
  if(input.paymentsOpen)return positiveMoney(input.entryMinor)?{kind:"claim-priced",minor:input.entryMinor}:{kind:"claim"};
  return input.signedIn?{kind:"claim"}:{kind:"register"};
}
export const emptyClaimLabel=(template:string,minor:number,locale:string)=>fill(template,{price:euros(minor,locale)});

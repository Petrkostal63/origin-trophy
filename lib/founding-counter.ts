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
export type FoundingTier={throughOrdinal:number|null;minimumMinor:number};
export type FoundingPlacesData={limit:number;taken:number;open:number;tiers:readonly FoundingTier[]};
export type FoundingCounterCopy={foundingLeft:string;foundingThen:string;foundingFull:string;foundingNow:string;foundingRule:string};

const positiveMoney=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>0;
const fill=(template:string,values:Record<string,string>)=>template.replace(/\{(\w+)\}/g,(whole,key:string)=>key in values?values[key]:whole);
const euros=(minor:number,locale:string)=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(minor/100);

export function foundingCounter(places:FoundingPlacesData|null|undefined,copy:FoundingCounterCopy,locale:string):{text:string;rule:string;soldOut:boolean}|null {
  if(!places||!Array.isArray(places.tiers))return null;
  const {limit,taken,open,tiers}=places;
  if(!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(taken)||taken<0||taken>limit||open!==limit-taken)return null;
  const [founding,next]=tiers;
  // The first tier must be the Founding Ten tier: its price is the one the
  // counter names, and its last ordinal must be the badge limit being counted.
  if(!founding||founding.throughOrdinal!==limit||!positiveMoney(founding.minimumMinor))return null;
  if(next!==undefined&&!positiveMoney(next.minimumMinor))return null;
  const nextPrice=next?euros(next.minimumMinor,locale):null;
  const soldOut=open===0;
  const head=soldOut?copy.foundingFull:fill(copy.foundingLeft,{open:new Intl.NumberFormat(locale).format(open),
    limit:new Intl.NumberFormat(locale).format(limit),price:euros(founding.minimumMinor,locale)});
  const tail=nextPrice===null?"":" "+fill(soldOut?copy.foundingNow:copy.foundingThen,{next:nextPrice});
  return {text:head+tail,rule:copy.foundingRule,soldOut};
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

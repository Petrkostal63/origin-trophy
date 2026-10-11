import type { Pricing } from "../preseason/rules.ts";

/**
 * Launch milestones, computed from real confirmed data and turned into
 * ready-to-post texts.
 *
 * Pure on purpose: the numbers come in as arguments, and a milestone is reached
 * only when a real count says so. Nothing here reads a clock, a database or a
 * network, posts anywhere, or holds a key. The founder decision (issue #6,
 * 2026-10-05) is that milestones become texts an operator copies by hand; there
 * is no social network integration.
 *
 * What a post may say, and this file enforces by construction and by test:
 *
 * - Only numbers a count supports. "At least N" wording is used wherever a count
 *   could have passed N by the time somebody reads it.
 * - A sponsored position is paid commercial visibility, ordered by confirmed
 *   eligible promotional support. It is never described as quality, merit, a
 *   win or a first place, and payment cannot buy a future Games result or the
 *   annual Trophy.
 * - Prices are minimum entry prices, not guaranteed positions.
 * - No superlatives and no theme language: the posts are plain statements of
 *   what happened.
 */

export type MilestoneKind="founding_ten_full"|"companies"|"price_change"|"waitlist";

export type MilestoneDefinition={
  /** Stable for ever: it is the primary key of the stored "first reached" record. */
  id:string;
  kind:MilestoneKind;
  /** The count at which the milestone is reached. */
  threshold:number;
  /** For `price_change` and `founding_ten_full`: the minimum entry for the next company, in minor units. */
  nextMinimumMinor?:number;
  /** For `price_change`: the minimum entry up to and including the threshold, in minor units. */
  previousMinimumMinor?:number;
};

/** Company counts that are announced in their own right, besides the ones the pricing tiers imply. */
export const COMPANY_MILESTONE_COUNTS:readonly number[]=Object.freeze([50,100]);
/** Waitlist sizes that are announced. */
export const WAITLIST_MILESTONE_COUNTS:readonly number[]=Object.freeze([100,500,1000]);

export type MilestoneCounts={
  /** Companies with a confirmed paid entry in the live campaign. */
  confirmedCompanies:number;
  /** People who confirmed their waitlist address, ever (an unsubscribe does not undo "confirmed"). */
  confirmedWaitlist:number;
};

/** The tier a company with this entry ordinal falls in, the way `quoteEntry` chooses it. */
function minimumForOrdinal(pricing:Pricing,ordinal:number):number {
  return pricing.tiers.find(tier=>tier.throughOrdinal===null||ordinal<=tier.throughOrdinal)!.minimumMinor;
}

/**
 * Every milestone the launch has, in announcement order. The price changes come
 * from the pricing configuration itself, so a tier threshold the founder changes
 * moves its milestone with it instead of leaving a stale number in a post.
 */
export function milestoneDefinitions(pricing:Pricing):MilestoneDefinition[] {
  const definitions:MilestoneDefinition[]=[];
  const limit=pricing.foundingBadgeLimit;
  if(limit>0)
    definitions.push({id:"founding-ten-full",kind:"founding_ten_full",threshold:limit,
      nextMinimumMinor:minimumForOrdinal(pricing,limit+1)});
  for(const count of COMPANY_MILESTONE_COUNTS)
    definitions.push({id:`companies-${count}`,kind:"companies",threshold:count});
  pricing.tiers.forEach((tier,index)=>{
    const next=pricing.tiers[index+1];
    if(tier.throughOrdinal!==null&&next)
      definitions.push({id:`price-change-${tier.throughOrdinal}`,kind:"price_change",threshold:tier.throughOrdinal,
        previousMinimumMinor:tier.minimumMinor,nextMinimumMinor:next.minimumMinor});
  });
  for(const count of WAITLIST_MILESTONE_COUNTS)
    definitions.push({id:`waitlist-${count}`,kind:"waitlist",threshold:count});
  return definitions;
}

function countFor(definition:MilestoneDefinition,counts:MilestoneCounts):number {
  return definition.kind==="waitlist"?counts.confirmedWaitlist:counts.confirmedCompanies;
}

function assertCounts(counts:MilestoneCounts):void {
  for(const value of [counts.confirmedCompanies,counts.confirmedWaitlist])
    if(!Number.isSafeInteger(value)||value<0)throw new Error("Invalid milestone count");
}

/** The milestones a real count has reached. The boundary is inclusive: exactly N reaches N. */
export function reachedMilestones(counts:MilestoneCounts,pricing:Pricing):MilestoneDefinition[] {
  assertCounts(counts);
  return milestoneDefinitions(pricing).filter(definition=>countFor(definition,counts)>=definition.threshold);
}

/** Which count a milestone is measured against, for showing the current real number beside it. */
export function currentCountFor(definition:MilestoneDefinition,counts:MilestoneCounts):number {
  assertCounts(counts);
  return countFor(definition,counts);
}

export type PostLanguage="cs"|"en";
export type PostChannel="linkedin"|"x"|"instagram";
export const POST_LANGUAGES:readonly PostLanguage[]=Object.freeze(["cs","en"]);
export const POST_CHANNELS:readonly PostChannel[]=Object.freeze(["linkedin","x","instagram"]);
export type MilestonePost={language:PostLanguage;channel:PostChannel;text:string};
export type MilestoneTitle={cs:string;en:string};

/** What X allows; a post is checked against it, with the link counted at its real length. */
export const X_POST_LIMIT=280;

const number=(language:PostLanguage,value:number)=>new Intl.NumberFormat(language==="cs"?"cs-CZ":"en-GB").format(value);

/** Whole euros plainly, anything else with cents: "EUR 50" in English, "50 EUR" in Czech. */
export function formatEuro(language:PostLanguage,minor:number):string {
  if(!Number.isSafeInteger(minor)||minor<0)throw new Error("Invalid amount");
  const amount=minor%100===0?String(minor/100):(minor/100).toFixed(2);
  return language==="cs"?`${amount} EUR`:`EUR ${amount}`;
}

/** The sentence every post about the board carries, so none can be read as a verdict on quality. */
const DISCLOSURE={
  en:"A sponsored position is paid visibility, ordered by confirmed promotional support. It is not a quality ranking, and payment cannot buy a future Games result or the annual Trophy.",
  cs:"Sponzorovaná pozice je placená viditelnost, řazená podle potvrzené propagační podpory. Není hodnocením kvality a platba nemůže koupit budoucí výsledek Games ani výroční Trofej.",
} satisfies Record<PostLanguage,string>;
const DISCLOSURE_SHORT={
  en:"Sponsored position = paid visibility, not a quality ranking.",
  cs:"Sponzorovaná pozice = placená viditelnost, ne hodnocení kvality.",
} satisfies Record<PostLanguage,string>;
const MINIMUM_NOTE={
  en:"Minimum entry prices are not guaranteed positions.",
  cs:"Minimální vstupní částky nezaručují žádnou pozici.",
} satisfies Record<PostLanguage,string>;
const WAITLIST_STATE={
  en:"Founding Ten opens as a launch event after the announcement. You can leave your email now.",
  cs:"Founding Ten se otevře jako startovní událost po oznámení. E-mail můžeš nechat už teď.",
} satisfies Record<PostLanguage,string>;

const HASHTAGS="#OriginTrophy #FoundingTen";

export function milestoneTitle(definition:MilestoneDefinition):MilestoneTitle {
  const n=definition.threshold;
  switch(definition.kind) {
    case "founding_ten_full": return {en:`Founding Ten is full (${n} companies)`,cs:`Founding Ten je obsazeno (${n} firem)`};
    case "companies": return {en:`${n} companies confirmed`,cs:`${n} firem s potvrzeným vstupem`};
    case "price_change": return {
      en:`Entry price changes after company ${n}`,cs:`Změna vstupní částky po ${n}. firmě`};
    case "waitlist": return {en:`${number("en",n)} confirmed waitlist sign-ups`,cs:`${number("cs",n)} potvrzených lidí na čekací listině`};
  }
}

type Draft=Record<PostChannel,string>;

function draft(definition:MilestoneDefinition,language:PostLanguage,url:string):Draft {
  const n=definition.threshold;
  const count=number(language,n);
  const en=language==="en";
  switch(definition.kind) {
    case "founding_ten_full": {
      const next=formatEuro(language,definition.nextMinimumMinor!);
      return en?{
        linkedin:`Founding Ten is full. ${count} companies have confirmed their entry on Origin Trophy, and the founding places are taken.\n\nFrom company ${n+1}, the minimum entry is ${next}. ${MINIMUM_NOTE.en}\n\n${DISCLOSURE.en}\n\n${url}`,
        x:`Founding Ten is full: ${count} companies have confirmed their entry on Origin Trophy. From company ${n+1} the minimum entry is ${next}. ${DISCLOSURE_SHORT.en} ${url}`,
        instagram:`Founding Ten is full.\n\n${count} companies have confirmed their entry on Origin Trophy. From company ${n+1}, the minimum entry is ${next}.\n\n${DISCLOSURE_SHORT.en}\n\nLink in bio.\n\n${HASHTAGS}`,
      }:{
        linkedin:`Founding Ten je obsazeno. ${count} firem potvrdilo vstup do Origin Trophy a zakládající místa jsou obsazená.\n\nOd ${n+1}. firmy je minimální vstup ${next}. ${MINIMUM_NOTE.cs}\n\n${DISCLOSURE.cs}\n\n${url}`,
        x:`Founding Ten je obsazeno: ${count} firem potvrdilo vstup do Origin Trophy. Od ${n+1}. firmy je minimální vstup ${next}. ${DISCLOSURE_SHORT.cs} ${url}`,
        instagram:`Founding Ten je obsazeno.\n\n${count} firem potvrdilo vstup do Origin Trophy. Od ${n+1}. firmy je minimální vstup ${next}.\n\n${DISCLOSURE_SHORT.cs}\n\nOdkaz v biu.\n\n${HASHTAGS}`,
      };
    }
    case "companies":
      return en?{
        linkedin:`At least ${count} companies have confirmed their entry on Origin Trophy.\n\n${DISCLOSURE.en}\n\n${url}`,
        x:`At least ${count} companies have confirmed their entry on Origin Trophy. ${DISCLOSURE_SHORT.en} ${url}`,
        instagram:`At least ${count} companies have confirmed their entry on Origin Trophy.\n\n${DISCLOSURE_SHORT.en}\n\nLink in bio.\n\n${HASHTAGS}`,
      }:{
        linkedin:`Nejméně ${count} firem potvrdilo vstup do Origin Trophy.\n\n${DISCLOSURE.cs}\n\n${url}`,
        x:`Nejméně ${count} firem potvrdilo vstup do Origin Trophy. ${DISCLOSURE_SHORT.cs} ${url}`,
        instagram:`Nejméně ${count} firem potvrdilo vstup do Origin Trophy.\n\n${DISCLOSURE_SHORT.cs}\n\nOdkaz v biu.\n\n${HASHTAGS}`,
      };
    case "price_change": {
      const before=formatEuro(language,definition.previousMinimumMinor!);
      const after=formatEuro(language,definition.nextMinimumMinor!);
      return en?{
        linkedin:`The first ${count} companies have confirmed their entry on Origin Trophy. The minimum entry was ${before} up to company ${n}. From company ${n+1} it is ${after}.\n\n${MINIMUM_NOTE.en}\n\n${DISCLOSURE.en}\n\n${url}`,
        x:`${count} companies have confirmed their entry on Origin Trophy. Minimum entry was ${before} up to company ${n}; from company ${n+1} it is ${after}. ${MINIMUM_NOTE.en} ${DISCLOSURE_SHORT.en} ${url}`,
        instagram:`The minimum entry changes after company ${n}.\n\nUp to company ${n}: ${before}. From company ${n+1}: ${after}. ${MINIMUM_NOTE.en}\n\n${DISCLOSURE_SHORT.en}\n\nLink in bio.\n\n${HASHTAGS}`,
      }:{
        linkedin:`Prvních ${count} firem potvrdilo vstup do Origin Trophy. Minimální vstup byl do ${n}. firmy ${before}. Od ${n+1}. firmy je ${after}.\n\n${MINIMUM_NOTE.cs}\n\n${DISCLOSURE.cs}\n\n${url}`,
        x:`${count} firem potvrdilo vstup do Origin Trophy. Minimální vstup byl do ${n}. firmy ${before}, od ${n+1}. firmy je ${after}. ${MINIMUM_NOTE.cs} ${DISCLOSURE_SHORT.cs} ${url}`,
        instagram:`Minimální vstup se mění po ${n}. firmě.\n\nDo ${n}. firmy: ${before}. Od ${n+1}. firmy: ${after}. ${MINIMUM_NOTE.cs}\n\n${DISCLOSURE_SHORT.cs}\n\nOdkaz v biu.\n\n${HASHTAGS}`,
      };
    }
    case "waitlist": {
      const join=`${url}/join`;
      return en?{
        linkedin:`At least ${count} people have confirmed that they want an email when Founding Ten opens.\n\n${WAITLIST_STATE.en}\n\n${join}`,
        x:`At least ${count} people have confirmed that they want an email when Founding Ten opens on Origin Trophy. ${WAITLIST_STATE.en} ${join}`,
        instagram:`At least ${count} people have confirmed that they want an email when Founding Ten opens.\n\n${WAITLIST_STATE.en}\n\nLink in bio.\n\n${HASHTAGS}`,
      }:{
        linkedin:`Nejméně ${count} lidí potvrdilo, že chce e-mail, až se otevře Founding Ten.\n\n${WAITLIST_STATE.cs}\n\n${join}`,
        x:`Nejméně ${count} lidí potvrdilo, že chce e-mail, až se otevře Founding Ten v Origin Trophy. ${WAITLIST_STATE.cs} ${join}`,
        instagram:`Nejméně ${count} lidí potvrdilo, že chce e-mail, až se otevře Founding Ten.\n\n${WAITLIST_STATE.cs}\n\nOdkaz v biu.\n\n${HASHTAGS}`,
      };
    }
  }
}

/** The public origin a post links to: https, no path, no credentials, no query. */
export function postSiteUrl(value:string):string {
  const url=new URL(value);
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||url.pathname!=="/")
    throw new Error("Invalid site URL");
  return url.origin;
}

/**
 * The six posts (two languages, three channels) for one reached milestone. The
 * caller passes only milestones a real count reached.
 */
export function milestonePosts(definition:MilestoneDefinition,siteUrl:string):MilestonePost[] {
  const url=postSiteUrl(siteUrl);
  const posts:MilestonePost[]=[];
  for(const language of POST_LANGUAGES) {
    const texts=draft(definition,language,url);
    for(const channel of POST_CHANNELS)posts.push({language,channel,text:texts[channel]});
  }
  return posts;
}

/**
 * Length as a person counts it for X: every link counts 23 characters whatever
 * its length, and the rest counts by character, not by byte.
 */
export function xLength(text:string):number {
  return [...text.replace(/https?:\/\/\S+/g,"x".repeat(23))].length;
}

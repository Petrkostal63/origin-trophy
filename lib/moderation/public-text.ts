/**
 * Conservative local preflight for public user-supplied text.
 *
 * This is triage, not the final moderation policy. High-confidence technical
 * abuse and impersonation may be blocked immediately. Profanity/scam/obfuscated
 * text is routed to human review instead of being blindly rejected, because
 * legitimate names and multilingual text can collide with word lists.
 *
 * Business applications already receive human review before publication. This
 * module makes that moderation state explicit and gives future People/profile
 * flows a reusable first-pass classifier.
 */

export type PublicTextField=
  |"business_display_name"
  |"business_sector"
  |"business_summary"
  |"person_display_name"
  |"person_bio";

export type PublicTextModerationState="clear"|"review"|"blocked";

export type PublicTextModerationReason=
  |"unsafe_unicode"
  |"reserved_identity"
  |"obfuscated_text"
  |"profanity"
  |"sexual_content"
  |"scam_language";

export type PublicTextModerationResult={
  state:PublicTextModerationState;
  reasons:PublicTextModerationReason[];
  normalized:string;
};

const severity:Record<PublicTextModerationState,number>={clear:0,review:1,blocked:2};

const BIDI_CONTROLS=/[\u202A-\u202E\u2066-\u2069]/u;
const C0_CONTROLS=/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u;
const OBFUSCATED_RUN=/(?:[\p{L}\p{N}][._*~\-]){3,}[\p{L}\p{N}]/u;

const LEET:Readonly<Record<string,string>>=Object.freeze({
  "0":"o","1":"i","3":"e","4":"a","5":"s","7":"t","@":"a","$":"s",
});

/**
 * Deliberately conservative. A hit sends content to review; it is not a final
 * determination that the text violates policy.
 */
const REVIEW_TERMS=Object.freeze({
  profanity:[
    "fuck","fucker","fucking","shit","bullshit","bitch","cunt","dick","asshole",
    "kurva","pica","píča","curak","čurák","zmrd","kokot",
    "scheisse","scheiße","arschloch","fotze",
    "merde","putain","connard","salope",
    "puta","puto","mierda","pendejo","cabron","cabrón",
    "porra","caralho","foder",
    "cazzo","vaffanculo","stronzo",
    "kurwa","chuj","pierdolic","pierdolić",
    "сука","блядь","хуй","пизда",
    "сука","блять","хуй","пизда",
    "siktir","orospu",
  ],
  sexual:[
    "porn","porno","pornography","sex cam","sexcam","nude","nudes",
    "pornohub","onlyfans leak","escort sex",
    "порно","секс чат","成人视频","成人视频","アダルト動画","야동",
  ],
  scam:[
    "guaranteed profit","guaranteed returns","double your money","risk free profit",
    "send crypto","send bitcoin","investment guaranteed",
    "garantovaný zisk","zdvojnásobíme peníze","bezrizikový zisk",
    "garantierte rendite","garantierter gewinn",
    "ganancias garantizadas","beneficio garantizado",
    "rendement garanti","profit garanti",
    "доход гарантирован","гарантированная прибыль",
  ],
} as const);

function normalizeBase(value:string):string {
  return value.normalize("NFKC").toLocaleLowerCase("und")
    .replace(/[\u200B\uFEFF]/gu,"")
    .replace(/\s+/gu," ")
    .trim();
}

function leetFold(value:string):string {
  return Array.from(value).map(char=>LEET[char]??char).join("");
}

function compact(value:string):string {
  return leetFold(value).replace(/[^\p{L}\p{N}]+/gu,"");
}

function tokens(value:string):string[] {
  return value.match(/[\p{L}\p{N}]+/gu)??[];
}

function termHit(normalized:string,term:string):boolean {
  const needle=normalizeBase(term);
  if(!needle)return false;

  // Multi-word phrases are compared against normalized prose.
  if(needle.includes(" "))return normalized.includes(needle);

  // CJK and other scripts often do not use spaces, so substring matching is the
  // only practical local preflight. Hits are review-only, never auto-block.
  if(/[^\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{N}]/u.test(needle))
    return normalized.includes(needle);

  const foldedNeedle=leetFold(needle);
  return tokens(normalized).some(token=>leetFold(token)===foldedNeedle);
}

function add(
  result:{state:PublicTextModerationState;reasons:Set<PublicTextModerationReason>},
  state:PublicTextModerationState,
  reason:PublicTextModerationReason,
){
  if(severity[state]>severity[result.state])result.state=state;
  result.reasons.add(reason);
}

export function moderatePublicText(field:PublicTextField,value:string):PublicTextModerationResult {
  const normalized=normalizeBase(value);
  const result={
    state:"clear" as PublicTextModerationState,
    reasons:new Set<PublicTextModerationReason>(),
  };

  if(BIDI_CONTROLS.test(value)||C0_CONTROLS.test(value))
    add(result,"blocked","unsafe_unicode");

  if(field==="business_display_name"||field==="person_display_name"){
    const identity=compact(normalized);
    // Reserve the product identity and obvious official/support variants.
    if(identity==="origintrophy"||identity.startsWith("origintrophyofficial")
      ||identity.startsWith("origintrophysupport")||identity.startsWith("origintrophyadmin")
      ||identity.startsWith("origintrophysecurity")||identity.startsWith("origintrophyteam"))
      add(result,"blocked","reserved_identity");
  }

  if(OBFUSCATED_RUN.test(normalized))add(result,"review","obfuscated_text");

  for(const term of REVIEW_TERMS.profanity)
    if(termHit(normalized,term)){add(result,"review","profanity");break;}
  for(const term of REVIEW_TERMS.sexual)
    if(termHit(normalized,term)){add(result,"review","sexual_content");break;}
  for(const term of REVIEW_TERMS.scam)
    if(termHit(normalized,term)){add(result,"review","scam_language");break;}

  return {state:result.state,reasons:[...result.reasons],normalized};
}

export type BusinessPublicTextModeration={
  state:PublicTextModerationState;
  fields:Partial<Record<"displayName"|"sector"|"summary",PublicTextModerationResult>>;
};

export function moderateBusinessPublicText(input:{
  displayName:string;sector:string;summary?:string|null;
}):BusinessPublicTextModeration {
  const fields={
    displayName:moderatePublicText("business_display_name",input.displayName),
    sector:moderatePublicText("business_sector",input.sector),
    ...(input.summary?.trim()
      ?{summary:moderatePublicText("business_summary",input.summary)}
      :{}),
  };
  let state:PublicTextModerationState="clear";
  for(const decision of Object.values(fields))
    if(severity[decision.state]>severity[state])state=decision.state;
  return {state,fields};
}

/**
 * External providers can be added without changing callers or persistence.
 * A provider result is advisory until the product's moderation/appeal policy
 * defines which categories are review-only versus blocking.
 */
export interface PublicTextModerationProvider {
  moderate(input:{field:PublicTextField;text:string;locale?:string|null}):Promise<{
    state:PublicTextModerationState;
    reasons:string[];
  }>;
}

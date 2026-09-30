/**
 * Conservative first-pass moderation for public profile text.
 *
 * This module is intentionally deterministic, dependency-free and fail-safe:
 * - it never "approves" identity; it only finds reasons to block or review;
 * - ambiguous language is review, not an automatic rejection;
 * - only high-confidence platform impersonation and hostile formatting are blocked;
 * - the original text is never silently rewritten. Normalisation is analysis-only.
 *
 * Human review remains authoritative. This is a gate and triage layer, not a
 * substitute for a moderation policy or for identity verification.
 */
export const CONTENT_SAFETY_POLICY_VERSION="content-safety-2026-09-30";

export type ContentSafetyDecision="allow"|"manual_review"|"block";
export type ContentSafetySurface=
  |"business_display_name"|"business_summary"|"person_display_name";
export type ContentSafetyReason=
  |"dangerous_formatting"
  |"suspicious_invisible_text"
  |"reserved_platform_identity"
  |"deceptive_identity_claim"
  |"contact_or_url_in_name"
  |"abusive_language"
  |"scam_or_fraud_pattern"
  |"spam_pattern";

export type ContentSafetyFinding={
  surface:ContentSafetySurface;
  reason:ContentSafetyReason;
  decision:Exclude<ContentSafetyDecision,"allow">;
};

export type ContentSafetyResult={
  decision:ContentSafetyDecision;
  reasons:ContentSafetyReason[];
  findings:ContentSafetyFinding[];
};

export type BusinessPublicContentSafety=ContentSafetyResult&{
  fields:{
    displayName:ContentSafetyResult;
    summary:ContentSafetyResult;
  };
};

const DECISION_RANK:Record<ContentSafetyDecision,number>={
  allow:0,manual_review:1,block:2,
};

const BLOCK_CONTROLS=/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/u;
// Do not include ZWJ/ZWNJ: they are meaningful in several supported scripts.
const SUSPICIOUS_INVISIBLES=/[\u200B\u2060\uFEFF]/u;

const CONFUSABLES:Readonly<Record<string,string>>=Object.freeze({
  "а":"a","е":"e","о":"o","р":"p","с":"c","х":"x","і":"i","ј":"j","у":"y",
  "Α":"a","α":"a","Β":"b","Ε":"e","ε":"e","Ι":"i","ι":"i","Κ":"k","κ":"k",
  "Μ":"m","Ν":"n","Ο":"o","ο":"o","Ρ":"p","ρ":"p","Τ":"t","τ":"t","Χ":"x","χ":"x",
  "0":"o","1":"i","3":"e","4":"a","5":"s","7":"t","@":"a","$":"s",
});

function skeleton(value:string):string {
  const decomposed=value.normalize("NFKD").replace(/\p{M}+/gu,"").toLowerCase();
  let mapped="";
  for(const ch of decomposed)mapped+=CONFUSABLES[ch]??ch;
  return mapped.replace(/[^a-z0-9\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
}

function compactLatin(value:string):string {
  return skeleton(value).replace(/[^a-z0-9]+/g,"");
}

function unicodeTokens(value:string):string[] {
  return value.normalize("NFKC").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

function latinTokens(value:string):string[] {
  return skeleton(value).split(/[^a-z0-9]+/).filter(Boolean);
}

const RESERVED_PLATFORM_IDENTITIES=new Set([
  "origintrophy","origintrophysupport","origintrophyadmin","origintrophyadministrator",
  "origintrophymoderator","origintrophysecurity","origintrophyverification","origintrophyofficial",
  "origingames","foundingten","foundingphase","businessranking","peopleranking",
]);

const IDENTITY_ROLE_WORDS=new Set([
  "official","verified","admin","administrator","support","security","moderator","staff","team",
]);

const LATIN_ABUSE_WORDS=new Set([
  "fuck","fucking","shit","bitch","cunt","asshole",
  "kurva","pica","picus","curak","hovno",
  "scheisse","arschloch",
  "merde","putain","connard",
  "puta","mierda","cabron",
  "caralho","cazzo","stronzo",
  "chuj","pierdolic",
  "siktir","orospu","kontol","memek",
]);

const UNICODE_ABUSE_WORDS=new Set([
  "блядь","хуй","сука","бля",
  "địt","lồn",
  "चूतिया","मादरचोद",
  "চোদা",
  "くそ","死ね",
  "씨발","개새끼",
  "操你妈","傻逼",
  "شرموط",
]);

const SCAM_PATTERNS:RegExp[]=[
  /\bguaranteed?\s+(?:profit|return|returns|income)\b/i,
  /\bdouble\s+your\s+(?:money|crypto|bitcoin)\b/i,
  /\b(?:send|transfer)\s+(?:crypto|bitcoin|btc|eth|usdt)\b/i,
  /\b(?:seed|recovery)\s+phrase\b/i,
  /\bwallet\s+(?:verify|verification|validation)\b/i,
  /\bfree\s+(?:bitcoin|btc|crypto)\b/i,
  /\b(?:investment|trading)\s+guarantee(?:d)?\b/i,
];

const URL_PATTERN=/(?:https?:\/\/|www\.)[^\s]+/gi;
const DOMAINISH_PATTERN=/(?:^|\s)[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?:\s|$)/i;
const EMAILISH_PATTERN=/\b[^\s@]+@[^\s@]+\.[^\s@]+\b/i;
const HANDLE_PATTERN=/(?:^|\s)@[a-z0-9_.-]{3,}/i;
const PHONEISH_PATTERN=/(?:\+?\d[\d\s().-]{7,}\d)/;

function addFinding(findings:ContentSafetyFinding[],surface:ContentSafetySurface,
  reason:ContentSafetyReason,decision:Exclude<ContentSafetyDecision,"allow">) {
  if(findings.some(item=>item.reason===reason&&item.surface===surface))return;
  findings.push({surface,reason,decision});
}

function result(findings:ContentSafetyFinding[]):ContentSafetyResult {
  let decision:ContentSafetyDecision="allow";
  for(const finding of findings)
    if(DECISION_RANK[finding.decision]>DECISION_RANK[decision])decision=finding.decision;
  return {
    decision,
    reasons:[...new Set(findings.map(item=>item.reason))],
    findings,
  };
}

function hasAbuse(value:string):boolean {
  const latin=latinTokens(value);
  if(latin.some(token=>LATIN_ABUSE_WORDS.has(token)))return true;
  const unicode=unicodeTokens(value);
  return unicode.some(token=>UNICODE_ABUSE_WORDS.has(token));
}

function looksLikeSpam(value:string):boolean {
  const urls=value.match(URL_PATTERN)?.length??0;
  if(urls>=3)return true;
  if(/(.)\1{9,}/u.test(value))return true;
  const handles=value.match(/@[A-Za-z0-9_.-]{3,}/g)?.length??0;
  return handles>=4;
}

export function analyzePublicText(value:string,surface:ContentSafetySurface):ContentSafetyResult {
  const findings:ContentSafetyFinding[]=[];
  if(value==="")return result(findings);

  if(BLOCK_CONTROLS.test(value))
    addFinding(findings,surface,"dangerous_formatting","block");
  if(SUSPICIOUS_INVISIBLES.test(value))
    addFinding(findings,surface,"suspicious_invisible_text","manual_review");

  const compact=compactLatin(value);
  const skelTokens=new Set(skeleton(value).split(" ").filter(Boolean));

  if(surface==="business_display_name"||surface==="person_display_name") {
    if(RESERVED_PLATFORM_IDENTITIES.has(compact))
      addFinding(findings,surface,"reserved_platform_identity","block");

    const claimsPlatform=compact.includes("origintrophy");
    const claimsRole=[...IDENTITY_ROLE_WORDS].some(role=>
      skelTokens.has(role)||compact.includes("origintrophy"+role));
    if(claimsPlatform&&claimsRole)
      addFinding(findings,surface,"reserved_platform_identity","block");

    if(surface==="person_display_name"&&[...IDENTITY_ROLE_WORDS].some(role=>skelTokens.has(role)))
      addFinding(findings,surface,"deceptive_identity_claim","manual_review");

    if(EMAILISH_PATTERN.test(value)||HANDLE_PATTERN.test(value)||DOMAINISH_PATTERN.test(value)||PHONEISH_PATTERN.test(value))
      addFinding(findings,surface,"contact_or_url_in_name","manual_review");
  } else {
    if(compact.includes("origintrophy")
      &&[...IDENTITY_ROLE_WORDS].some(role=>
        skelTokens.has(role)||compact.includes("origintrophy"+role)))
      addFinding(findings,surface,"deceptive_identity_claim","manual_review");

    if(SCAM_PATTERNS.some(pattern=>pattern.test(value)))
      addFinding(findings,surface,"scam_or_fraud_pattern","manual_review");
    if(looksLikeSpam(value))
      addFinding(findings,surface,"spam_pattern","manual_review");
  }

  if(hasAbuse(value))
    addFinding(findings,surface,"abusive_language","manual_review");

  return result(findings);
}

export function analyzeBusinessPublicContent(input:{
  displayName:string|null|undefined;
  summary:string|null|undefined;
}):BusinessPublicContentSafety {
  const displayName=analyzePublicText(input.displayName??"","business_display_name");
  const summary=analyzePublicText(input.summary??"","business_summary");
  const findings=[...displayName.findings,...summary.findings];
  return {...result(findings),fields:{displayName,summary}};
}

export function analyzePersonDisplayName(displayName:string):ContentSafetyResult {
  return analyzePublicText(displayName,"person_display_name");
}

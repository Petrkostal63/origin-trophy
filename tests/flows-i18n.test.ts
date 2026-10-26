import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { flows, applicationStateLabelsFor, businessJoinActionsFor } from "../lib/i18n/flows-en.ts";
import { flowCatalogs, flowsFor } from "../lib/i18n/flows.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { authCopy } from "../lib/i18n/auth-copy.ts";
import { resetCopy } from "../lib/i18n/reset-copy.ts";
import { locales } from "../lib/i18n/locales.ts";
import { parseFlows } from "../lib/i18n/parse.ts";
import { authErrorMessage, credentialProblem } from "../lib/client/credentials.ts";

/**
 * The account and Business onboarding copy in every language.
 *
 * English (`flows-en.ts`) is the source; every other language has to carry the
 * same keys, the same placeholders and numbers, and must actually be in its own
 * language rather than a pasted English line. The last tests render the real
 * pages in Czech and assert Czech comes out, English does not, and English is
 * still what a visitor with no preference gets.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const english=flows as Record<string,string>;
const keys=Object.keys(english).sort();

test("every language has exactly the English keys, with real content",()=>{
  assert.equal(locales.length,20);
  assert.deepEqual(Object.keys(flowCatalogs).sort(),locales.map(([code])=>code).sort());
  for(const [locale] of locales) {
    const catalog=flowCatalogs[locale] as Record<string,string>;
    assert.deepEqual(Object.keys(catalog).sort(),keys,locale);
    for(const key of keys) {
      const value=catalog[key];
      assert.equal(typeof value,"string",locale+"/"+key);
      assert.ok(value.trim().length>0,locale+"/"+key);
      assert.equal(value,value.trim(),locale+"/"+key+" has stray whitespace");
      assert.ok(!/[�]/.test(value),locale+"/"+key+" has a replacement character");
      assert.ok(!/\r|\n|`|\$\{/.test(value),locale+"/"+key+" has a line break or template syntax");
    }
  }
});

test("a language file with a missing, duplicate, unknown or empty key cannot load",()=>{
  const all=keys.map(key=>key+": x").join("\n");
  assert.doesNotThrow(()=>parseFlows("ok",all));
  assert.throws(()=>parseFlows("short",keys.slice(1).map(key=>key+": x").join("\n")),/missing/);
  assert.throws(()=>parseFlows("dup",all+"\n"+keys[0]+": y"),/Invalid flows translation/);
  assert.throws(()=>parseFlows("unknown",all+"\nnotAKey: y"),/Invalid flows translation/);
  assert.throws(()=>parseFlows("empty",all.replace(keys[0]+": x",keys[0]+":")),/Invalid flows translation/);
});

/**
 * What must survive translation unchanged: named placeholders, every number
 * (limits, minimum lengths), the URL pieces and example values the form shows,
 * the file formats and the product name. Units (KB, Ko, КБ) and word forms are
 * the translator's to localise, so they are not compared.
 */
const INVARIANT=/\{[A-Za-z0-9_]+\}|\d+|https?:\/\/|example\.com|www\.|\bCZ\b|\bPNG\b|\bJPEG\b|\bWebP\b|\bSVG\b|Origin Trophy/g;
const invariants=(text:string):string[]=>(text.match(INVARIANT)??[]).sort();
/**
 * Every English invariant must be present in the translation, as many times as
 * in English. A translation may ADD a digit where English wrote a number as a
 * word ("six-digit" -> "6 桁", "one hour" -> "1시간"), but it may never drop or
 * alter a limit, a placeholder, a URL piece or the product name.
 */
function containsAll(have:string[],need:string[]):boolean {
  const pool=[...have];
  for(const item of need) {
    const index=pool.indexOf(item);
    if(index<0)return false;
    pool.splice(index,1);
  }
  return true;
}

test("placeholders, numbers, URLs and names survive in every language",()=>{
  const mismatches:string[]=[];
  for(const [locale] of locales) {
    const catalog=flowCatalogs[locale] as Record<string,string>;
    for(const key of keys)
      if(!containsAll(invariants(catalog[key]),invariants(english[key])))
        mismatches.push(`${locale}/${key}: expected [${invariants(english[key])}] in: ${catalog[key]}`);
  }
  assert.deepEqual(mismatches,[]);
  // The English source itself carries the pieces this protects.
  assert.ok(invariants(english.passwordHint).includes("12"));
  assert.ok(invariants(english.brandLimits).includes("4096"));
  assert.ok(invariants(english.domainHint).includes("example.com"));
  assert.ok(invariants(english.websiteHint).includes("https://"));
});

/** A script check for languages whose letters cannot be mistaken for English. */
const SCRIPT:Record<string,RegExp>={
  ru:/\p{Script=Cyrillic}/u, uk:/\p{Script=Cyrillic}/u, ar:/\p{Script=Arabic}/u,
  hi:/\p{Script=Devanagari}/u, bn:/\p{Script=Bengali}/u, zh:/\p{Script=Han}/u,
  ja:/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, ko:/\p{Script=Hangul}/u,
};

test("no language is English pasted in: translated text, in the language's own script",()=>{
  for(const [locale] of locales) {
    if(locale==="en")continue;
    const catalog=flowCatalogs[locale] as Record<string,string>;
    const identical=keys.filter(key=>catalog[key]===english[key]);
    assert.ok(identical.length<=8,`${locale} leaves ${identical.length} strings in English: ${identical.join(", ")}`);
    for(const key of keys)
      if(english[key].length>40)
        assert.notEqual(catalog[key],english[key],`${locale}/${key} is still English`);
    const script=SCRIPT[locale];
    if(script)
      for(const key of keys)
        if(english[key].length>40)
          assert.match(catalog[key],script,`${locale}/${key} has no ${locale} letters: ${catalog[key]}`);
  }
});

test("the legal and authorization sentences keep their meaning markers in every language",()=>{
  // Not a translation check - a tripwire. These are the sentences where a
  // careless edit changes what a person agrees to or is told is possible, so
  // each language must at least keep the numbers and the product name they carry
  // and must differ per sentence rather than collapsing two into one.
  for(const [locale] of locales) {
    const catalog=flowCatalogs[locale] as Record<string,string>;
    for(const [a,b] of [["paymentRoleMayPayLocked","paymentRoleMayPayUnlocked"],
      ["submitIntro","claimIntro"],["termsLead","submitNeedsTerms"],["attestation","attestationRecorded"],
      ["paymentGapLive","paymentGapProvider"],["paymentGapProvider","paymentGapTermsDraft"],["checkoutErrorReentry","checkoutReentry"],["topupDisputeOpen","topupDailyCap"],["verifyEmailVerified","claimVerified"]])
      assert.notEqual(catalog[a],catalog[b],`${locale}: ${a} and ${b} must stay distinct`);
    // Submitting must not read as a review having begun, so no two application
    // states may share a name in any language.
    const labels=Object.values(applicationStateLabelsFor(flowCatalogs[locale]));
    assert.equal(new Set(labels).size,labels.length,locale+": application states need distinct names");
  }
});

test("the accessor returns the visitor's catalogue and falls back to English",()=>{
  assert.equal(flowsFor("cs"),flowCatalogs.cs);
  assert.equal(flowsFor("ar"),flowCatalogs.ar);
  assert.equal(flowsFor(undefined),flowCatalogs.en);
  assert.equal(flowsFor("xx"),flowCatalogs.en);
  assert.equal(flowsFor("<script>"),flowCatalogs.en);
  assert.equal(flowsFor("cs").signUpTitle.includes("Origin Trophy"),true);
  assert.notEqual(flowsFor("cs").signUpTitle,flows.signUpTitle);
});

test("state labels and the Business call to action are built from the visitor's language",()=>{
  const cs=flowCatalogs.cs;
  const labels=applicationStateLabelsFor(cs);
  assert.equal(labels.submitted,cs.stateSubmitted);
  assert.equal(labels.under_review,cs.stateUnderReview);
  assert.notEqual(labels.submitted,labels.under_review);
  const actions=businessJoinActionsFor(cs);
  assert.equal(actions.sign_in.label,cs.signIn);
  assert.equal(actions.submitted.label,cs.joinBusinessView);
  assert.equal(actions.changes_requested.note,cs.joinChangesNote);
  assert.equal(actions.submitted.href,"/join/business");
});

test("credential messages come out in the language they are asked for",()=>{
  const cs=flowCatalogs.cs;
  assert.equal(credentialProblem("sign-up","","x",cs)?.message,cs.emailRequired);
  assert.equal(credentialProblem("sign-up","a@b.cz","short",cs)?.message,cs.passwordTooShort);
  assert.equal(authErrorMessage("invalid_request",400,cs),cs.credentialsRejected);
  assert.equal(authErrorMessage("rate_limited",429,cs),cs.rateLimited);
  assert.equal(authErrorMessage("x",0,cs),cs.offline);
  // The old two-argument form is English, so nothing that did not pass a language changed.
  assert.equal(authErrorMessage("invalid_request",400),flows.credentialsRejected);
  assert.equal(credentialProblem("sign-up","","x")?.message,flows.emailRequired);
});

/* ------------------------------------------------------------------ */
/* Rendered pages                                                      */
/* ------------------------------------------------------------------ */

type Globals={__otLang?:string;__otViewer?:unknown};
const state=globalThis as unknown as Globals;

/**
 * Bundles one real page with only the edges stubbed: the request (language
 * cookie, Accept-Language), the session, redirects, and the database reads. The
 * page, its components, the copy and the layout classes are the real ones.
 */
const STUBS:Record<string,string>={
  "cloudflare:workers":"export const env={};",
  "next/headers":`
    export async function cookies(){ const v=globalThis.__otLang; return {get:n=>n==="ot-language"&&v?{value:v}:undefined}; }
    export async function headers(){ return {get:()=>""}; }`,
  "next/navigation":`export function redirect(to){ throw new Error("REDIRECT:"+to); }`,
  "@/lib/auth/viewer":`export async function readViewer(){ return globalThis.__otViewer??null; }`,
  "@/lib/business/server":`
    export async function readDraftFor(){ return null; }
    export async function readCompanyProfileFor(){ return null; }
    export async function readOutboundFor(){ return null; }
    export async function readBrandAssetFor(){ return null; }
    export async function readPaymentStepFor(){ return null; }
    export async function readEntryQuoteFor(){ return null; }
    export async function readTopupQuoteFor(){ return null; }`,
  "@/lib/business/reviewer-server":`export async function canReviewFor(){ return false; }`,
  "@/lib/business/rank-server":`export async function readRankFor(){ return null; }`,
  "@/lib/people/reservation-server":`export async function readReservationFor(){ return null; } export async function reservationCount(){ return null; }`,
  // The join page shows the Founding Ten counter; with no readable count it renders nothing.
  "@/lib/preseason/runtime":`export async function foundingPlaces(){ return null; }`,
};

async function loadPage(relative:string) {
  const stubPlugin:esbuild.Plugin={name:"edges",setup(build) {
    build.onResolve({filter:/^(next\/headers|next\/navigation|@\/lib\/auth\/viewer|@\/lib\/business\/server|@\/lib\/business\/reviewer-server|@\/lib\/people\/reservation-server|@\/lib\/business\/rank-server|@\/lib\/preseason\/runtime|cloudflare:workers)$/},
      args=>({path:args.path,namespace:"stub"}));
    build.onLoad({filter:/.*/,namespace:"stub"},args=>({contents:STUBS[args.path],loader:"js"}));
  }};
  const built=await esbuild.build({
    entryPoints:[path.join(root,relative)],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"], plugins:[stubPlugin],
  });
  const tmp=path.join(root,`.flows-page-test-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try { return (await import(pathToFileURL(tmp).href)).default as (props:unknown)=>Promise<unknown>; }
  finally { fs.unlinkSync(tmp); }
}

async function renderPage(relative:string,lang:string|undefined,viewer:unknown=null,props:unknown={}) {
  state.__otLang=lang; state.__otViewer=viewer;
  try {
    const page=await loadPage(relative);
    const element=await page(props);
    const {renderToStaticMarkup}=await import("react-dom/server");
    return renderToStaticMarkup(element as never);
  } finally { state.__otLang=undefined; state.__otViewer=null; }
}

const esc=(value:string)=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
  .replace(/"/g,"&quot;").replace(/'/g,"&#x27;");
const VERIFIED={accountId:"a1",email:"founder@personal.test",emailVerified:true,workEmailVerified:false,
  lifecycleState:"active",platformRole:"member"};
const UNVERIFIED={...VERIFIED,emailVerified:false};
const cs=flowCatalogs.cs;
// Sign-in, sign-up and password reset are localised by the accepted auth slice
// (server-resolved catalogue copy handed to the forms), not by `flows`; their
// pages are asserted against that copy.
const csAuth=authCopy(catalogs.cs), enAuth=authCopy(catalogs.en);
const csReset=resetCopy(catalogs.cs);

test("the Czech sign-up page is Czech, not English",async()=>{
  const html=await renderPage("app/sign-up/page.tsx","cs");
  for(const key of ["register","signUpTitle","signUpIntro","email","password","passwordHint","signUpCta","haveAccount","signIn"] as const)
    assert.ok(html.includes(esc(csAuth[key])),`Czech ${key}: ${csAuth[key]}`);
  for(const key of ["signUpTitle","signUpIntro","passwordHint","signUpCta","haveAccount","register"] as const)
    assert.ok(!html.includes(esc(enAuth[key])),`English ${key} leaked: ${enAuth[key]}`);
  assert.doesNotMatch(html,/Create your Origin Trophy account|Already have an account|At least 12 characters/);
});

test("the Czech sign-in page and the password pages are Czech",async()=>{
  const signIn=await renderPage("app/sign-in/page.tsx","cs");
  for(const key of ["signInTitle","signInIntro","signInCta","noAccount","forgotPassword"] as const)
    assert.ok(signIn.includes(esc(csAuth[key])),`sign-in ${key}`);
  assert.doesNotMatch(signIn,/Use the email and password|No account yet|Forgot your password/);

  const forgot=await renderPage("app/forgot-password/page.tsx","cs");
  for(const key of ["forgotTitle","forgotIntro","forgotCta","email"] as const)
    assert.ok(forgot.includes(esc(csReset[key])),`forgot ${key}`);
  assert.doesNotMatch(forgot,/Reset your password|Send reset link/);

  const reset=await renderPage("app/reset-password/page.tsx","cs",null,
    {searchParams:Promise.resolve({token:"abc"})});
  for(const key of ["resetTitle","resetIntro","resetCodeLabel","newPassword","resetCta","passwordHint"] as const)
    assert.ok(reset.includes(esc(csReset[key])),`reset ${key}`);
  assert.doesNotMatch(reset,/Choose a new password|Save new password/);
});

test("the Czech verify-email, work-email verify, account and join pages are Czech",async()=>{
  const verify=await renderPage("app/verify-email/page.tsx","cs",null,{searchParams:Promise.resolve({})});
  for(const key of ["verifyEmailTitle","verifyEmailIntro","tokenLabel","verifyEmailCta"] as const)
    assert.ok(verify.includes(esc(cs[key])),`verify ${key}`);
  assert.doesNotMatch(verify,/Confirm your email|Confirmation code/);

  const claim=await renderPage("app/join/business/verify/page.tsx","cs",null,{searchParams:Promise.resolve({})});
  for(const key of ["claimVerifyTitle","claimIntro","claimVerifyCta","joinBusiness"] as const)
    assert.ok(claim.includes(esc(cs[key])),`claim verify ${key}`);

  const account=await renderPage("app/account/page.tsx","cs",UNVERIFIED);
  for(const key of ["accountTitle","accountEmail","accountWorkEmail","accountNotVerified","verifyEmailPending","verifyEmailResend","joinBusinessCta"] as const)
    assert.ok(account.includes(esc(cs[key])),`account ${key}`);
  assert.doesNotMatch(account,/Your account|Not confirmed|Send a new confirmation/);

  const join=await renderPage("app/join/page.tsx","cs",null);
  for(const key of ["joinTitleNew","joinIntroNew","joinBusiness","joinBusinessDesc","joinPeopleBadge","paymentTitle","paymentJoinNote"] as const)
    assert.ok(join.includes(esc(cs[key])),`join ${key}`);
  assert.ok(join.includes(esc(cs.signIn)),"the Business call to action is Czech");
  assert.doesNotMatch(join,/Take part in Origin Trophy|Coming later|Payment is not open|Sign in to start/);
});

test("the Czech Business application page is Czech, with format placeholders and no English",async()=>{
  const html=await renderPage("app/join/business/page.tsx","cs",VERIFIED,{searchParams:Promise.resolve({})});
  for(const key of ["applicationTitle","applicationIntro","legalName","legalNameHint","registrationNumber",
    "displayName","domain","domainHint","workEmail","workEmailHint","country","countryHint","sector","website",
    "websiteHint","summary","summaryHint","attestation","saveDraft","claimTitle","claimIntro","claimSend",
    "manualTitle","manualReason","submitTitle","termsTitle","termsLead","termsReadLink","submitCta",
    "submitNeedsWorkEmail","brandNotYetTitle","brandNotYet","paymentTitle","paymentNotYet"] as const)
    assert.ok(html.includes(esc(cs[key])),`Czech ${key}: ${cs[key]}`);
  for(const key of ["applicationTitle","legalName","domainHint","websiteHint","attestation","saveDraft",
    "claimTitle","manualTitle","submitTitle","submitCta","brandNotYet","paymentNotYet"] as const)
    assert.ok(!html.includes(esc(flows[key])),`English ${key} leaked: ${flows[key]}`);
  // Formats are shown as placeholders, in every language.
  assert.match(html,/placeholder="example\.com"/);
  assert.match(html,/placeholder="https:\/\/www\.example\.com"/);
  assert.match(html,/placeholder="name@example\.com"/);
  // The versioned legal wording is not translated here and says what language it is in.
  assert.match(html,/lang="en"/);
});

test("with no language preference the same pages are English, and a cookie wins over nothing",async()=>{
  const signUp=await renderPage("app/sign-up/page.tsx",undefined);
  assert.ok(signUp.includes(esc(enAuth.signUpTitle)));
  assert.ok(!signUp.includes(esc(csAuth.signUpTitle)));
  const application=await renderPage("app/join/business/page.tsx","en",VERIFIED,{searchParams:Promise.resolve({})});
  assert.ok(application.includes(esc(flows.applicationTitle)));
  assert.ok(application.includes(esc(flows.domainHint)));
  const german=await renderPage("app/sign-up/page.tsx","de");
  assert.ok(german.includes(esc(authCopy(catalogs.de).signUpTitle)));
  assert.ok(!german.includes(esc(csAuth.signUpTitle)));
});

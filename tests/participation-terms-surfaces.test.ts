import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { viewOf, type BusinessDraft, type BusinessDraftView } from "../lib/business/onboarding.ts";
import {
  BUSINESS_PARTICIPATION_TERMS, BUSINESS_PARTICIPATION_TERMS_PATH,
  BUSINESS_PARTICIPATION_TERMS_STATEMENT, BUSINESS_PARTICIPATION_TERMS_VERSION,
} from "../lib/business/participation-terms.ts";
import { flows as t } from "../lib/i18n/flows-en.ts";
import { en } from "../lib/i18n/en.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { PAGE_CHECKS, expectedPageText } from "../lib/i18n/page-checks.ts";
import { legalUi } from "../lib/i18n/legal-ui.ts";
import { legalPresentation } from "../lib/i18n/legal-presentations.ts";

/**
 * The two surfaces the participation terms appear on, rendered rather than
 * described: the public policy page and the submit panel.
 *
 * The thing being held here is that they are ONE document. The page publishes
 * it, the form links to it, the checkbox is about it, and the version beside
 * the checkbox is the version the server will record - all read from
 * `lib/business/participation-terms.ts`. A second copy of any of those is
 * exactly how a person ends up accepting wording that is not what was stored.
 *
 * The second thing: the checkbox starts unticked, on a first submission and on
 * a resubmission alike, because an acceptance is about one submission and a
 * pre-ticked box would claim one that was never given.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

/**
 * Next's navigation module and the localisation server helper are replaced with the
 * smallest honest stand-ins, so a server component can be rendered in a plain
 * Node test. Nothing about the document under test is stubbed. The helper reads
 * the real catalogs, in the locale a test sets, so a page can be rendered for a
 * visitor who is not reading English.
 */
const stubs:Record<string,string>={
  "next/navigation":`export function notFound(){throw new Error("NEXT_NOT_FOUND");}
    export function redirect(){throw new Error("NEXT_REDIRECT");}`,
  "@/lib/i18n/server":`import {catalogs} from "./lib/i18n/catalogs.ts";
    export async function getLanguage(){
      const locale=globalThis.__termsSurfaceLocale??"en";
      return {locale,t:catalogs[locale],dir:locale==="ar"?"rtl":"ltr"};}`,
};

async function load(entry:string) {
  const built=await esbuild.build({
    entryPoints:[path.join(root,entry)],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
    plugins:[{
      name:"stubs",
      setup(build) {
        build.onResolve({filter:/^(next\/navigation|@\/lib\/i18n\/server)$/},
          args=>({path:args.path,namespace:"stub"}));
        build.onLoad({filter:/.*/,namespace:"stub"},
          args=>({contents:stubs[args.path],loader:"js",resolveDir:root}));
      },
    }],
  });
  const tmp=path.join(root,`.terms-surface-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try { return await import(pathToFileURL(tmp).href); }
  finally { fs.unlinkSync(tmp); }
}

async function render(element:unknown):Promise<string> {
  const {renderToStaticMarkup}=await import("react-dom/server");
  return renderToStaticMarkup(element as never);
}

/** React escapes text nodes, so asserted copy has to be escaped the same way. */
const esc=(value:string):string=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;")
  .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#x27;");

/* ------------------------------------------------------------------ */
/* The public document                                                 */
/* ------------------------------------------------------------------ */

type Locale=keyof typeof catalogs;
const localeHolder=globalThis as {__termsSurfaceLocale?:Locale};

async function policyMarkup(slug:string,locale:Locale="en"):Promise<string> {
  const {default:PolicyPage}=await load("app/policies/[slug]/page.tsx");
  localeHolder.__termsSurfaceLocale=locale;
  try { return render(await PolicyPage({params:Promise.resolve({slug})})); }
  finally { delete localeHolder.__termsSurfaceLocale; }
}

const ENGLISH_TERMS_OPEN='<div lang="en" dir="ltr">';

/**
 * Splits the terms page at the one element that declares the document English
 * and left-to-right: what comes before it (the page's own chrome), what is
 * inside it (the accepted document) and what follows it.
 */
function termsBoundary(markup:string) {
  const open=markup.indexOf(ENGLISH_TERMS_OPEN);
  assert.ok(open>=0,"the canonical terms sit inside one English, left-to-right wrapper");
  assert.equal(markup.indexOf(ENGLISH_TERMS_OPEN,open+1),-1,"and only one");
  const bodyStart=open+ENGLISH_TERMS_OPEN.length;
  const close=markup.indexOf("</div>",bodyStart);
  assert.ok(close>bodyStart);
  const inside=markup.slice(bodyStart,close);
  assert.ok(!inside.includes("<div"),"no nested div can hide where the wrapper really closes");
  return {before:markup.slice(0,open),inside,after:markup.slice(close+"</div>".length)};
}

test("the terms page publishes the canonical document, at its exact version",async()=>{
  const markup=await policyMarkup("terms");
  assert.ok(termsBoundary(markup).inside.includes(esc(BUSINESS_PARTICIPATION_TERMS.title)));
  assert.ok(markup.includes(esc(BUSINESS_PARTICIPATION_TERMS.title)));
  assert.ok(markup.includes(esc(BUSINESS_PARTICIPATION_TERMS.lead)));
  assert.ok(markup.includes(BUSINESS_PARTICIPATION_TERMS_VERSION),
    "the published page names the version an acceptance will be recorded under");
  for(const section of BUSINESS_PARTICIPATION_TERMS.sections) {
    assert.ok(markup.includes(esc(section.heading)),section.heading);
    for(const point of section.points)
      assert.ok(markup.includes(esc(point)),`${section.id}: ${point.slice(0,40)}`);
  }
  for(const point of BUSINESS_PARTICIPATION_TERMS.outsidePoints)
    assert.ok(markup.includes(esc(point)),point.slice(0,40));
});

test("only the English terms are marked English and LTR; the localized page chrome is not",async()=>{
  // Arabic is the case that matters most: the layout makes the whole page
  // right-to-left, so the English document has to turn itself back, and the
  // Arabic back link must not be announced to a screen reader as English.
  assert.notEqual(catalogs.ar.back,en.back,"the check needs a visibly localized link");
  for(const locale of ["en","ar"] as const) {
    const markup=await policyMarkup("terms",locale);
    const {before,inside,after}=termsBoundary(markup);
    const mainTag=before.match(/<main[^>]*>/);
    assert.ok(mainTag,locale);
    assert.ok(!/\slang=/.test(mainTag[0]),`${locale}: main keeps the page locale from the layout`);
    assert.ok(!/\sdir=/.test(mainTag[0]),`${locale}: main keeps the page direction from the layout`);

    const backLink=`<a href="/" class="back-link">${esc(catalogs[locale].back)} · Origin Trophy</a>`;
    assert.ok(before.includes(backLink),`${locale}: the localized back link sits outside the English wrapper`);
    assert.ok(!inside.includes("back-link"),`${locale}: and not inside it`);
    assert.equal(after,"</main>",`${locale}: nothing localized trails inside the wrapper's scope either`);

    assert.ok(inside.includes(BUSINESS_PARTICIPATION_TERMS_VERSION),`${locale}: version`);
    for(const text of [BUSINESS_PARTICIPATION_TERMS.title,BUSINESS_PARTICIPATION_TERMS.lead,
      BUSINESS_PARTICIPATION_TERMS.outsideHeading,...BUSINESS_PARTICIPATION_TERMS.outsidePoints,
      ...BUSINESS_PARTICIPATION_TERMS.sections.flatMap(section=>[section.heading,...section.points])])
      assert.ok(inside.includes(esc(text)),`${locale}: ${text.slice(0,40)} is inside the English wrapper`);
    assert.ok(!before.includes(esc(BUSINESS_PARTICIPATION_TERMS.title)),
      `${locale}: no part of the English document leaks above the wrapper`);
  }
});

test("a non-English visitor is told when the legal document falls back to canonical English",async()=>{
  const english=await policyMarkup("terms","en");
  assert.ok(!english.includes(esc(legalUi.en.canonicalEnglishNotice)),
    "English visitors are already reading the canonical language");

  const arabic=await policyMarkup("terms","ar");
  const {before,inside}=termsBoundary(arabic);
  assert.ok(before.includes(esc(legalUi.ar.canonicalEnglishNotice)),
    "the explanation stays in the visitor's language outside the legal wrapper");
  assert.ok(inside.includes(esc(BUSINESS_PARTICIPATION_TERMS.title)));
  assert.ok(arabic.includes('<div lang="en" dir="ltr">'),
    "the canonical English legal text stays left-to-right inside an Arabic page");
});

test("the HTTP localization contract checks text each policy page actually renders",async()=>{
  for(const [route,key] of PAGE_CHECKS.filter(([path])=>path.startsWith("/policies/"))) {
    const markup=await policyMarkup(route.slice("/policies/".length));
    assert.ok(markup.includes(esc(expectedPageText("en",key))),route);
  }
  const terms=PAGE_CHECKS.find(([route])=>route==="/policies/terms");
  assert.ok(terms);
  for(const locale of Object.keys(catalogs) as Array<keyof typeof catalogs>)
    assert.equal(expectedPageText(locale,terms[1]),BUSINESS_PARTICIPATION_TERMS.title,
      `${locale}: accepted terms remain the canonical English document`);
});

test("the terms page no longer presents this document as missing or draft",async()=>{
  const markup=await policyMarkup("terms");
  assert.ok(!markup.includes(esc(en.draft)),
    "the pre-launch draft banner must be gone from a document people are asked to accept");
  assert.ok(!markup.includes(esc(en.draftDesc)));
  assert.ok(!markup.includes(esc(en.termsText)),
    "the accepted document contains only its canonical wording, not a second policy summary");
});

test("every other policy page is still honestly marked as a pre-launch draft",async()=>{
  for(const slug of ["privacy","commercial","preseason","refunds","verification"]) {
    const markup=await policyMarkup(slug);
    assert.ok(markup.includes(esc(en.draft)),`${slug} must still say it is a draft`);
    assert.ok(markup.includes(esc(en.draftDesc)),slug);
    assert.ok(!markup.includes(BUSINESS_PARTICIPATION_TERMS_VERSION),
      `${slug} must not borrow the participation-terms version`);
  }
  // The refund/cancellation terms in particular: the participation terms say
  // they do not exist, and this page must not start claiming they do.
  const refunds=await policyMarkup("refunds");
  assert.ok(refunds.includes(esc(en.refundsText)));
});

/* ------------------------------------------------------------------ */
/* The submit panel                                                    */
/* ------------------------------------------------------------------ */

const draftOf=(overrides:Partial<BusinessDraft>={},
  application:Parameters<typeof viewOf>[1]=null):BusinessDraftView=>viewOf({
  id:"draft-1", accountId:"account-1",
  legalName:"Acme s.r.o.", registrationNumber:"12345678", displayName:"Acme",
  domain:"acme.test", workEmail:"owner@acme.test", country:"CZ", sector:"Software",
  website:"https://acme.test", summary:"",
  attestedAt:1_700_000_000_000, attestationVersion:"business-representative-attestation-2026-09",
  workEmailState:"verified", workEmailVerifiedAt:2, manualReviewReason:null,
  claimGenerationId:"generation-1", claimTokenId:null,
  submittedAt:null, companyId:null,
  revision:1, createdAt:1, updatedAt:1,
  ...overrides,
},application);

/** The reopened form a reviewer's change request produces. */
const reopenedDraft=()=>draftOf({submittedAt:3_000,companyId:"company-1"},
  {state:"changes_requested",revision:4,
    changeRequest:{id:"round-1",notes:"The registered name does not match the register entry.",
      requestedAt:3_200,requestedRevision:4}});

const termsCheckbox=(markup:string):string=>{
  const tag=markup.match(/<input[^>]*name="termsAccepted"[^>]*>/);
  assert.ok(tag,"the submit panel must carry a distinct terms checkbox");
  return tag[0];
};

async function formMarkup(draft:BusinessDraftView,locale:Locale="en"):Promise<string> {
  const {BusinessApplicationForm}=await load("components/business-application-form.tsx");
  const React=await import("react");
  const legal=locale==="en"?undefined:{
    attestation:legalPresentation("business_representative_attestation",locale),
    terms:legalPresentation("business_participation_terms",locale),
    notice:legalUi[locale].canonicalEnglishNotice,
  };
  return render(React.createElement(BusinessApplicationForm,{initialDraft:draft,legal}));
}

test("the terms checkbox is unticked on arrival, on a first submission and on a resubmission",async()=>{
  for(const [label,draft] of [["first submission",draftOf()],
    ["resubmission",reopenedDraft()]] as const) {
    const markup=await formMarkup(draft);
    assert.ok(!/checked/.test(termsCheckbox(markup)),
      `${label}: the terms box must never arrive already ticked`);
    // The representative attestation is a different control with a different
    // rule: it reports a statement the server has recorded, so it DOES arrive
    // ticked here. The two must not be confused for one another.
    assert.ok(markup.includes(esc(t.attestation)));
    assert.ok(markup.includes(esc(t.attestationRecorded)),
      `${label}: the recorded attestation is still reported separately`);
  }
});

test("the submit control is shut until the terms are accepted, and says why",async()=>{
  const markup=await formMarkup(draftOf());
  // The draft itself is ready - everything the server asks for is present - so
  // the only thing holding the control is the unticked box, and the reason for
  // that is on screen beside it rather than discovered by pressing.
  assert.ok(markup.includes(esc(t.termsRequired)));
  assert.ok(!markup.includes(esc(t.submitBlocked)),
    "a ready application must not also be told it is incomplete");
  const submitButton=markup.match(/<button type="button"[^>]*>[^<]*(?:Submit application|Send back for review)/);
  assert.ok(submitButton);
  assert.ok(/disabled/.test(submitButton[0]),
    "the button is disabled while the terms have not been accepted");
});

test("non-English Business forms label canonical legal fallbacks without changing their text",async()=>{
  const markup=await formMarkup(draftOf(),"ar");
  assert.equal((markup.match(new RegExp(esc(legalUi.ar.canonicalEnglishNotice),"g"))??[]).length,2,
    "attestation and participation terms each explain their own fallback");
  assert.match(markup,/lang="en" dir="ltr">I am authorised to represent this company/);
  assert.match(markup,/lang="en" dir="ltr">I have read the Business participation terms/);
  for(const point of BUSINESS_PARTICIPATION_TERMS.summary)
    assert.ok(markup.includes(esc(point)),point.slice(0,40));
});

test("the form links to the exact published document and names the version it will post",async()=>{
  const markup=await formMarkup(draftOf());
  assert.ok(markup.includes(`href="${BUSINESS_PARTICIPATION_TERMS_PATH}"`),
    "the submit panel links to the terms page");
  assert.ok(markup.includes('target="_blank"'));
  assert.ok(markup.includes('rel="noopener noreferrer"'),
    "reading the terms must not discard unsaved form fields or expose the opener");
  assert.ok(markup.includes(esc(t.termsReadLink)));
  assert.ok(markup.includes(esc(t.termsLead)));
  assert.ok(!markup.includes("the only thing you are agreeing to here"),
    "the terms acceptance must not erase the separate representative and logo confirmations");
  assert.ok(markup.includes(BUSINESS_PARTICIPATION_TERMS_VERSION),
    "and states the version beside it");
  assert.ok(markup.includes(esc(BUSINESS_PARTICIPATION_TERMS_STATEMENT)),
    "the checkbox says exactly what the canonical module says it says");
  for(const point of BUSINESS_PARTICIPATION_TERMS.summary)
    assert.ok(markup.includes(esc(point)),"the short disclosure also comes from the canonical terms");
});

test("the page, the form and the recorded version are one source",async()=>{
  const page=await policyMarkup("terms");
  const form=await formMarkup(draftOf());
  // Same version string on both surfaces, and it is the module's own - not a
  // literal either file keeps its own copy of.
  assert.ok(page.includes(BUSINESS_PARTICIPATION_TERMS_VERSION));
  assert.ok(form.includes(BUSINESS_PARTICIPATION_TERMS_VERSION));
  assert.equal(BUSINESS_PARTICIPATION_TERMS.version,BUSINESS_PARTICIPATION_TERMS_VERSION);

  // Neither surface hard-codes the wording. If either did, changing the module
  // would leave the other one publishing the old text under the new version.
  for(const file of ["app/policies/[slug]/page.tsx","components/business-application-form.tsx"]) {
    const source=fs.readFileSync(path.join(root,file),"utf8");
    assert.ok(!source.includes(BUSINESS_PARTICIPATION_TERMS_VERSION),
      `${file} must read the version from the terms module, never repeat it`);
    assert.ok(!source.includes(BUSINESS_PARTICIPATION_TERMS.sections[0].points[0]),
      `${file} must not keep a second copy of the wording`);
  }
});

test("a stale-terms response withdraws the checked client acceptance",()=>{
  const source=fs.readFileSync(path.join(root,"components/business-application-form.tsx"),"utf8");
  assert.match(source,
    /result\.error==="terms_version_stale"[\s\S]{0,120}setTermsAccepted\(false\)/,
    "a stale version must leave the control unticked before another attempt");
  assert.match(source,
    /result\.error==="already_submitted"[\s\S]{0,120}setTermsAccepted\(false\)/,
    "a replayed completion must not carry an old tick into a later reopened round");
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import {
  ATTESTED_BUSINESS_DRAFT_FIELDS, BUSINESS_DRAFT_FIELDS, viewOf,
  type BusinessDraft, type BusinessDraftView,
} from "../lib/business/onboarding.ts";
import { flows as t } from "../lib/i18n/flows-en.ts";
import { businessFormFlows } from "../lib/i18n/business-form-flows.ts";
import { businessReviewFlows, businessReviewStateLabels } from "../lib/i18n/business-review-flows.ts";
import { authFlows } from "../lib/i18n/auth-flows.ts";

/**
 * The controls on the two onboarding forms, rendered rather than re-described.
 *
 * Both components are JSX, which Node's own `--experimental-strip-types` cannot
 * run, so they are bundled with esbuild exactly as `tests/brand-asset-panel.test.ts`
 * and `tests/payment-step-panel.test.ts` already do.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function load(component:string) {
  const built=await esbuild.build({
    entryPoints:[path.join(root,`components/${component}.tsx`)],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.${component}-test-${process.pid}-${Date.now()}.mjs`);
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

const occurrences=(haystack:string,needle:string):number=>
  haystack.split(needle).length-1;

/* ------------------------------------------------------------------ */
/* The single-use token field                                          */
/* ------------------------------------------------------------------ */

/**
 * The field used to be labelled with `cta`, the submit button's own text. On
 * `/verify-email` that gave the input and the button one identical accessible
 * name; on `/join/business/verify`, where the button reads "Confirm work email",
 * the field still announced itself as "Confirm email" - naming the account
 * mailbox on the one screen whose whole point is that the company mailbox is a
 * separate proof.
 */
test("the token field is named for what is typed into it, not for the button",async()=>{
  const {TokenConsumer}=await load("token-consumer");
  const React=await import("react");

  const account=await render(React.createElement(TokenConsumer,{
    path:"/api/auth/verify-email", initialToken:"", label:t.tokenLabel,
    cta:t.verifyEmailCta, doneMessage:t.verifyEmailDone, failedMessage:t.verifyEmailFailed,
  }));
  assert.match(account,new RegExp(`<span>${esc(t.tokenLabel)}</span>`));
  // The label and the action must not be the same words.
  assert.notEqual(t.tokenLabel,t.verifyEmailCta);

  const work=await render(React.createElement(TokenConsumer,{
    path:"/api/business/application/work-email/verify", initialToken:"", label:t.tokenLabel,
    cta:t.claimVerifyCta, doneMessage:t.claimVerifyDone, failedMessage:t.claimVerifyFailed,
  }));
  assert.match(work,new RegExp(`<span>${esc(t.tokenLabel)}</span>`));
  // The regression: the work-email form must not name the account mailbox's
  // action anywhere in itself.
  assert.ok(!work.includes(esc(t.verifyEmailCta)),
    "the work-email form must not be labelled with the account-email action");
  assert.ok(work.includes(esc(t.claimVerifyCta)),"its button is the work-email one");
});

test("a token field with nothing in it cannot post, and flags nothing as wrong yet",async()=>{
  const {TokenConsumer}=await load("token-consumer");
  const React=await import("react");
  const empty=await render(React.createElement(TokenConsumer,{
    path:"/api/auth/verify-email", initialToken:"", label:t.tokenLabel,
    cta:t.verifyEmailCta, doneMessage:t.verifyEmailDone, failedMessage:t.verifyEmailFailed,
  }));
  assert.match(empty,/<button type="submit"[^>]*disabled/);
  // No failure has happened, so nothing may be flagged as invalid and nothing
  // may point at an error element that is not on the page.
  assert.doesNotMatch(empty,/aria-invalid/);
  assert.doesNotMatch(empty,/aria-describedby/);

  // A token arriving from the link is prefilled and submittable.
  const prefilled=await render(React.createElement(TokenConsumer,{
    path:"/api/auth/verify-email", initialToken:"token-from-the-link", label:t.tokenLabel,
    cta:t.verifyEmailCta, doneMessage:t.verifyEmailDone, failedMessage:t.verifyEmailFailed,
  }));
  assert.match(prefilled,/value="token-from-the-link"/);
  assert.doesNotMatch(prefilled,/<button type="submit"[^>]*disabled/);
});

/* ------------------------------------------------------------------ */
/* The Business application form                                       */
/* ------------------------------------------------------------------ */

const draftOf=(overrides:Partial<BusinessDraft>={}):BusinessDraftView=>viewOf({
  id:"draft-1", accountId:"account-1",
  legalName:"Acme s.r.o.", registrationNumber:"12345678", displayName:"Acme",
  domain:"acme.test", workEmail:"owner@acme.test", country:"CZ", sector:"Software",
  website:"https://acme.test", summary:"",
  attestedAt:1_700_000_000_000, attestationVersion:"v1",
  workEmailState:"unverified", workEmailVerifiedAt:null, manualReviewReason:null,
  claimGenerationId:"generation-1", claimTokenId:null,
  submittedAt:null, companyId:null,
  revision:1, createdAt:1, updatedAt:1,
  ...overrides,
});

/**
 * Both controls that depend on a work email are disabled without one. The claim
 * panel always said so; the manual-review panel did not, so its button was a
 * control that looked available and did nothing, with the explanation printed
 * in a different panel.
 */
test("every control shut by a missing work email says so beside itself",async()=>{
  const {BusinessApplicationForm}=await load("business-application-form");
  const React=await import("react");

  const without=await render(React.createElement(BusinessApplicationForm,
    {initialDraft:draftOf({workEmail:null}),ui:businessFormFlows.en,review:businessReviewFlows.en,stateLabels:businessReviewStateLabels.en,system:authFlows.en}));
  const disabled=(without.match(/<button[^>]*disabled/g)??[]).length;
  assert.ok(disabled>=2,"the claim and manual-review buttons are both shut");
  assert.equal(occurrences(without,esc(t.claimNeedsEmail)),2,
    "the reason belongs in both panels, not only in the claim panel");

  // With a work email, neither control needs the excuse any more.
  const withEmail=await render(React.createElement(BusinessApplicationForm,
    {initialDraft:draftOf(),ui:businessFormFlows.en,review:businessReviewFlows.en,stateLabels:businessReviewStateLabels.en,system:authFlows.en}));
  assert.equal(occurrences(withEmail,esc(t.claimNeedsEmail)),0);
});

test("the manual-review panel is gone once the work email is confirmed",async()=>{
  const {BusinessApplicationForm}=await load("business-application-form");
  const React=await import("react");
  const verified=await render(React.createElement(BusinessApplicationForm,
    {initialDraft:draftOf({workEmailState:"verified",workEmailVerifiedAt:2}),ui:businessFormFlows.en,review:businessReviewFlows.en,stateLabels:businessReviewStateLabels.en,system:authFlows.en}));
  assert.ok(!verified.includes(esc(t.manualTitle)));
  assert.ok(verified.includes(esc(t.claimVerified)));
});

/**
 * The representative attestation is a statement about specific details, and the
 * server withdraws it the moment any of them move. The form ticks the box off in
 * step with that rule; what it never did was say so, although the wording had
 * been written for exactly this - and the list of covered details was a second
 * copy kept in step only by a comment.
 */
test("the covered details are the server's list, not a second copy",async()=>{
  const {attestationOutOfDate}=await load("business-application-form");
  const draft=draftOf();
  const values=Object.fromEntries(
    BUSINESS_DRAFT_FIELDS.map(field=>[field,draft[field]??""])) as Record<string,string>;

  assert.equal(attestationOutOfDate(draft,values),false,"an untouched form covers itself");

  for(const field of ATTESTED_BUSINESS_DRAFT_FIELDS)
    assert.equal(attestationOutOfDate(draft,{...values,[field]:"something else"}),true,field);

  // The details the statement is not about must not withdraw it.
  const uncovered=BUSINESS_DRAFT_FIELDS
    .filter(field=>!ATTESTED_BUSINESS_DRAFT_FIELDS.includes(field));
  assert.deepEqual(uncovered,["website","summary"]);
  for(const field of uncovered)
    assert.equal(attestationOutOfDate(draft,{...values,[field]:"https://elsewhere.test"}),false,field);

  // Nothing to withdraw: no draft, or a statement that was never given.
  assert.equal(attestationOutOfDate(null,values),false);
  assert.equal(attestationOutOfDate(draftOf({attestedAt:null,attestationVersion:null}),
    {...values,legalName:"something else"}),false);
});

test("a recorded attestation is reported, and nothing claims it was withdrawn on arrival",async()=>{
  const {BusinessApplicationForm}=await load("business-application-form");
  const React=await import("react");
  const markup=await render(React.createElement(BusinessApplicationForm,
    {initialDraft:draftOf(),ui:businessFormFlows.en,review:businessReviewFlows.en,stateLabels:businessReviewStateLabels.en,system:authFlows.en}));
  assert.ok(markup.includes(esc(t.attestationRecorded)));
  assert.ok(!markup.includes(esc(t.attestationWithdrawn)),
    "a form nobody has edited must not announce a withdrawal");
});

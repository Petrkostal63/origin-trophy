import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { flows as t } from "../lib/i18n/flows-en.ts";
import { PAYMENT_CHECKOUT_AVAILABLE, platformGapsFor, type PaymentStepView } from "../lib/business/payment-step.ts";

/**
 * The regression behind the review finding that `companyId===null` and
 * `payment===null` were rendered as the same screen.
 *
 * They are different facts. The first is "there is no company yet", which the
 * page knows for itself. The second is "there IS a company and the readiness
 * read did not come back" - `readPaymentStepFor` returns null for a missing
 * binding, a throwing query or a gate refusal - and a submitted, possibly
 * approved company was being told its application had not been submitted.
 *
 * The panel is JSX, which Node's own `--experimental-strip-types` cannot run, so
 * this bundles it with esbuild exactly as `tests/brand-asset-panel.test.ts`
 * already does and asserts against the real rendered component rather than a
 * re-description of it.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function loadPanel() {
  const built=await esbuild.build({
    entryPoints:[path.join(root,"components/payment-step-panel.tsx")],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.payment-step-panel-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try { return await import(pathToFileURL(tmp).href); }
  finally { fs.unlinkSync(tmp); }
}

async function render(companyId:string|null,payment:PaymentStepView|null):Promise<string> {
  const {PaymentStepPanel}=await loadPanel();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  return renderToStaticMarkup(React.createElement(PaymentStepPanel,{companyId,payment}));
}

const locked:PaymentStepView={
  companyId:"company-1", unlocked:false, blockers:["application_not_accepted"],
  role:"owner", roleMayPay:true, checkoutAvailable:PAYMENT_CHECKOUT_AVAILABLE,
  platformGaps:platformGapsFor(true,"test"),
};
const unlocked:PaymentStepView={...locked,unlocked:true,blockers:[]};

/**
 * React escapes text nodes, so copy asserted against rendered markup has to be
 * escaped the same way - otherwise every apostrophe in these sentences would
 * make the negative assertions below pass for the wrong reason.
 */
const esc=(value:string):string=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;")
  .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#x27;");

/** Every blocker sentence, so "no blocker was inferred" can be asserted whole. */
const blockerCopy=[
  t.paymentBlockerApplicationMissing, t.paymentBlockerNotAccepted,
  t.paymentBlockerCompanyNotVerified, t.paymentBlockerParticipantMissing,
  t.paymentBlockerNotBusiness, t.paymentBlockerParticipantNotActive,
  t.paymentBlockerUnknown,
].map(esc);
const roleCopy=[t.paymentRoleReadOnly,t.paymentRoleMayPayLocked,t.paymentRoleMayPayUnlocked].map(esc);

test("the three panel situations are distinct at the pure boundary",async()=>{
  const {paymentPanelState}=await loadPanel();
  assert.deepEqual(paymentPanelState(null,null),{kind:"pre_submission"});
  // A company with no readable payment state is NOT the pre-submission case.
  assert.deepEqual(paymentPanelState("company-1",null),{kind:"unavailable"});
  assert.deepEqual(paymentPanelState("company-1",locked),{kind:"resolved",payment:locked});
  // A stale `payment` with no company id cannot resurrect a step: the company
  // id is what says a company record exists at all.
  assert.deepEqual(paymentPanelState(null,locked),{kind:"pre_submission"});
});

test("a submitted company whose readiness read failed is told so, not told it has no company",async()=>{
  const markup=await render("company-1",null);
  assert.match(markup,/could not be read just now/);
  assert.match(markup,/Reload the page to try again/);
  assert.match(markup,/>Unavailable</);
  // The defect this test exists for: never tell a company that has a record
  // that the step opens once an application has been submitted.
  assert.doesNotMatch(markup,/opens once the application has been submitted/);
});

test("the unavailable state infers no lock, unlock, blocker, gap or role",async()=>{
  const markup=await render("company-1",null);
  // No decision the panel never received, in either direction.
  assert.doesNotMatch(markup,/>Locked</);
  assert.doesNotMatch(markup,/>Unlocked</);
  assert.doesNotMatch(markup,/state-ok/);
  assert.doesNotMatch(markup,new RegExp(t.paymentLockedWhy));
  for(const line of blockerCopy)assert.ok(!markup.includes(line),line);
  for(const line of roleCopy)assert.ok(!markup.includes(line),line);
  for(const line of [t.paymentGapLive,t.paymentGapTermsDraft,t.paymentGapProvider].map(esc))assert.ok(!markup.includes(line),line);
});

test("the pre-submission state still describes the company record, and claims nothing else",async()=>{
  const markup=await render(null,null);
  assert.match(markup,/opens once the application has been submitted/);
  assert.ok(!markup.includes(esc(t.paymentUnavailable)));
  assert.doesNotMatch(markup,/>Locked</);
  assert.doesNotMatch(markup,/>Unlocked</);
  for(const line of roleCopy)assert.ok(!markup.includes(line),line);
});

test("a resolved answer is rendered, and neither null branch leaks into it",async()=>{
  const shut=await render("company-1",locked);
  assert.match(shut,/>Locked</);
  assert.ok(shut.includes(esc(t.paymentBlockerNotAccepted)));
  assert.ok(!shut.includes(esc(t.paymentUnavailable)));
  assert.doesNotMatch(shut,/opens once the application has been submitted/);

  const open=await render("company-1",unlocked);
  assert.match(open,/>Unlocked</);
  assert.ok(!open.includes(esc(t.paymentUnavailable)));
  for(const line of blockerCopy)assert.ok(!open.includes(line),line);
});

test("an Owner is never told the role alone opens the step",async()=>{
  const shut=await render("company-1",locked);
  // While the company is locked, the Owner/Admin line has to name the approval
  // that is missing rather than sounding like the role is what matters.
  assert.ok(shut.includes(esc(t.paymentRoleMayPayLocked)));
  assert.match(shut,/does not unlock anything by itself/);
  assert.match(shut,/until a reviewer approves it/);

  // And once approved, "you can pay" appears only next to the form it
  // describes: with no checkout able to open here, our own gaps say why.
  const open=await render("company-1",unlocked);
  assert.ok(!open.includes(esc(t.paymentRoleMayPayUnlocked)));
  assert.ok(open.includes(esc(t.paymentGapLive)));
  assert.ok(open.includes(esc(t.paymentGapTermsDraft)));

  // A Viewer is told the role limit AND that being an Owner would not be enough.
  const viewer=await render("company-1",{...unlocked,role:"viewer",roleMayPay:false});
  assert.ok(viewer.includes(esc(t.paymentRoleReadOnly)));
  assert.match(viewer,/only an Owner or an Admin can pay/);
});

// P0.5 checkout: the form appears only when everything that may pay says yes.
test("the checkout form appears only for a payer, on an open step, where a checkout can open, with a quoted price",async()=>{
  const {PaymentStepPanel}=await loadPanel();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  const quote={status:"quotable",pricingVersionId:"preseason-eur-v1",launchPricing:false,pricingTierId:"founding-ten",
    minimumMinor:2500,currency:"EUR",tierCapacity:10,foundingPlacesOpen:7,pending:null};
  const show=(payment:PaymentStepView,props:Record<string,unknown>={})=>
    renderToStaticMarkup(React.createElement(PaymentStepPanel,{companyId:"company-1",payment,quote,...props}));
  const ready={...unlocked,checkoutAvailable:true};
  const form=show(ready);
  assert.match(form,/class="checkout-form"/);
  assert.ok(form.includes(esc(t.checkoutPay)));
  assert.match(form,/€25\.00/);
  assert.ok(form.includes(esc(t.checkoutAmountHint)),"the sponsored-ranking rule is shown before paying");
  assert.ok(form.includes(esc(t.paymentRoleMayPayUnlocked)),"and next to the form, the role line");
  // Any one "no" and there is no form.
  for(const [name,payment,props] of [
    ["locked",{...locked,checkoutAvailable:true},{}],
    ["viewer",{...ready,role:"viewer",roleMayPay:false},{}],
    ["no provider",{...unlocked,checkoutAvailable:false},{}],
    ["no quote",ready,{quote:null}],
    ["entered",ready,{quote:{status:"entered"}}],
  ] as [string,PaymentStepView,Record<string,unknown>][])
    assert.doesNotMatch(show(payment,props),/class="checkout-form"/,name);
  // Coming back from the provider is never shown as a confirmation, and only
  // when the server knows of a checkout of this company's.
  const open={...quote,pending:{orderId:"order-1",amountMinor:2500,expiresAt:1_800_000_000_000}};
  const back=show(ready,{returned:"processing",quote:open});
  assert.ok(back.includes(esc(t.checkoutProcessing)));
  assert.match(t.checkoutProcessing,/not a confirmation/);
  assert.match(t.checkoutProcessing,/test payments never appear on the public board/);
  assert.ok(show(ready,{returned:"cancelled",quote:open}).includes(esc(t.checkoutCancelled)));
  for(const returned of ["processing","cancelled"]){
    assert.ok(!show(ready,{returned}).includes(esc(t.checkoutProcessing)),`${returned}: the address alone proves nothing`);
    assert.ok(!show(ready,{returned}).includes(esc(t.checkoutCancelled)),`${returned}: the address alone proves nothing`);
  }
  // A price that could not be read, and a checkout that may still be confirming, are said plainly.
  assert.ok(show(ready,{quote:null}).includes(esc(t.checkoutQuoteUnavailable)));
  const settling=show(ready,{quote:{status:"settling",until:1_800_000_000_000}});
  assert.ok(settling.includes(esc(t.checkoutSettling)));
  assert.doesNotMatch(settling,/class="checkout-form"/);
});

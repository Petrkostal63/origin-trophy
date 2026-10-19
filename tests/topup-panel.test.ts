import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { flows as t } from "../lib/i18n/flows-en.ts";
import { flowCatalogs } from "../lib/i18n/flows.ts";
import { BUSINESS_TOPUP_MINIMUM_MINOR } from "../lib/preseason/rules.ts";
import { BUSINESS_TOPUP_PRESETS_MINOR, BUSINESS_TOPUP_SUGGESTED_MINOR } from "../lib/business/topup-presets.ts";
import { platformGapsFor, type PaymentStepView } from "../lib/business/payment-step.ts";

/**
 * The top-up section renders a decision the server made: the form only for a
 * payer on an open step with a provider and quoted terms; honest text for every
 * other state, including "the server did not answer". Bundled with esbuild like
 * tests/payment-step-panel.test.ts, so the real component is rendered.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function loadModule(entry:string) {
  const built=await esbuild.build({
    entryPoints:[path.join(root,entry)],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.topup-panel-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try { return await import(pathToFileURL(tmp).href); }
  finally { fs.unlinkSync(tmp); }
}

const loadPanel=()=>loadModule("components/topup-panel.tsx");

const unlocked:PaymentStepView={companyId:"company-1",unlocked:true,blockers:[],role:"owner",roleMayPay:true,
  checkoutAvailable:true,platformGaps:platformGapsFor(true,"test")};
const quote={status:"quotable",pricingVersionId:"preseason-eur-v1",minimumMinor:1000,maximumMinor:99_999_999,currency:"EUR",
  standing:{currentSupportMinor:2500,currentRank:2,boardSize:3,listable:true},pending:null,dailyCap:3,dailyLeft:2};
const esc=(value:string):string=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;")
  .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#x27;");

async function show(props:Record<string,unknown>):Promise<string> {
  const {TopupPanel}=await loadPanel();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  return renderToStaticMarkup(React.createElement(TopupPanel,{companyId:"company-1",payment:unlocked,quote,...props}));
}

test("the top-up form shows current support and position and the commercial meaning; it appears only for a payer",async()=>{
  const html=await show({});
  assert.match(html,/class="checkout-form"/);
  assert.match(html,/€25\.00/,"current support");
  assert.match(html,/#2/,"current position");
  assert.match(html,/€10\.00/,"the business minimum");
  assert.ok(html.includes(esc(t.topupIntro)),"commercial visibility, not quality or achievement");
  assert.match(t.topupIntro,/not a quality rating/);
  assert.ok(html.includes(esc(t.topupPay)));
  for(const [name,props] of [
    ["viewer",{payment:{...unlocked,role:"viewer",roleMayPay:false}}],
    ["no provider",{payment:{...unlocked,checkoutAvailable:false}}],
    ["locked",{payment:{...unlocked,unlocked:false}}],
    ["no quote",{quote:null}],
    ["no entry",{quote:{status:"no_entry"}}],
    ["switched off",{quote:{status:"topups_disabled"}}],
    ["closed",{quote:{status:"campaign_closed"}}],
    ["settling",{quote:{status:"settling",until:1_800_000_000_000}}],
  ] as [string,Record<string,unknown>][])
    assert.doesNotMatch(await show(props),/class="checkout-form"/,name);
});

test("every other state is said plainly, and the server's silence is not reported as 'no entry'",async()=>{
  assert.ok((await show({quote:null})).includes(esc(t.topupUnavailable)));
  assert.doesNotMatch(await show({quote:null}),new RegExp(esc(t.topupNoEntry).slice(0,30)));
  assert.ok((await show({quote:{status:"no_entry"}})).includes(esc(t.topupNoEntry)));
  assert.ok((await show({quote:{status:"topups_disabled"}})).includes(esc(t.topupDisabled)));
  assert.ok((await show({quote:{status:"campaign_closed"}})).includes(esc(t.topupClosed)));
  assert.ok((await show({quote:{status:"settling",until:1_800_000_000_000}})).includes(esc(t.topupSettling)));
  assert.ok((await show({payment:{...unlocked,role:"viewer",roleMayPay:false}})).includes(esc(t.topupViewerOnly)));
  // Nothing at all before the step is open or before a company exists.
  assert.equal(await show({payment:{...unlocked,unlocked:false}}),"");
  assert.equal(await show({companyId:null}),"");
});

test("coming back from the provider is never a confirmation, and only when a top-up of this company is known",async()=>{
  const open={...quote,pending:{orderId:"order-1",amountMinor:1000,expiresAt:1_800_000_000_000}};
  const back=await show({returned:"processing",quote:open});
  assert.ok(back.includes(esc(t.topupProcessing)));
  assert.ok(back.includes(esc(t.topupResumeCta)),"the open top-up is resumed, not repeated");
  assert.match(back,/€10\.00/);
  assert.doesNotMatch(await show({returned:"processing"}),new RegExp(esc(t.topupProcessing).slice(0,30)),"no top-up known: the address proves nothing");
  assert.ok((await show({returned:"cancelled",quote:open})).includes(esc(t.topupCancelled)));
});

test("the provisional label and the not-listed refusal are part of the copy",()=>{
  assert.match(t.topupProvisional,/^Provisional/);
  assert.match(t.topupProvisional,/only once the payment is confirmed/);
  assert.match(t.topupNotListed,/no position is shown/);
  assert.match(t.topupIntro,/none of those can be bought/);
});

test("a resumed top-up shows its own amount, and a refusal that names a different open amount flips the form to it",async()=>{
  const open={...quote,pending:{orderId:"order-1",amountMinor:2000,expiresAt:1_800_000_000_000}};
  const html=await show({quote:open});
  assert.ok(html.includes(esc(t.topupResume)));
  assert.match(html,/<strong>€20\.00<\/strong>/,"the open amount is shown, not an input for another");
  assert.doesNotMatch(html,/<input inputMode/,"no amount to type while one is open");
  assert.ok(html.includes(esc(t.topupResumeCta)));

  const {refusalView}=await loadModule("components/topup-form.tsx");
  // A stale tab typed 50 while a 20 top-up is open: the server refuses with that quote.
  const flipped=refusalView("quote_changed",open,"50");
  assert.equal(flipped.quote.pending.amountMinor,2000);
  assert.equal(flipped.message,t.topupErrorPendingDiffers);
  assert.match(flipped.message,/different amount is already open/);
  // Without an open top-up, quote_changed keeps its own wording and resets the amount to the suggested preset.
  const changed=refusalView("quote_changed",quote,"75");
  assert.equal(changed.message,t.topupErrorQuoteChanged);
  assert.equal(changed.amount,"50");
  // Any other refusal keeps what was typed; an unknown one is the generic message; no quote leaves the form as it is.
  assert.equal(refusalView("amount_below_minimum",quote,"0.5").message,t.topupErrorBelowMinimum);
  assert.equal(refusalView("nonsense",undefined,"7").message,t.checkoutErrorGeneric);
  assert.deepEqual([refusalView("forbidden",undefined,"7").quote,refusalView("forbidden",undefined,"7").amount],[null,"7"]);
});

test("the amount choices are 25 / 50 / 100 / 250 EUR plus a custom field; 50 is highlighted and preselected",async()=>{
  const html=await show({});
  const buttons=[...html.matchAll(/<button type="button"([^>]*)>(.*?)<\/button>/g)];
  assert.deepEqual(buttons.map(match=>match[2].match(/<strong>(.*?)<\/strong>/)?.[1]),["€25.00","€50.00","€100.00","€250.00"]);
  const suggested=buttons.filter(match=>/data-suggested="true"/.test(match[1]));
  assert.equal(suggested.length,1,"exactly one suggested choice");
  assert.match(suggested[0][2],/€50\.00/);
  assert.ok(suggested[0][2].includes(esc(t.topupSuggested)),"labelled as suggested");
  assert.match(suggested[0][1],/topup-preset-suggested/,"visually highlighted");
  // Preselected: 50 is the pressed one, every other is not, and the custom field starts at 50.
  const pressed=buttons.filter(match=>/aria-pressed="true"/.test(match[1]));
  assert.deepEqual(pressed.map(match=>match[2].match(/<strong>(.*?)<\/strong>/)?.[1]),["€50.00"]);
  assert.match(pressed[0][1],/topup-preset-selected/);
  assert.match(html,/<input inputMode="decimal"[^>]*value="50"/,"the custom amount field starts at the suggested amount");
  assert.ok(html.includes(esc(t.topupAmountLabel)));
  // No preset is below the server's business minimum, and the suggested one is a preset.
  for(const preset of BUSINESS_TOPUP_PRESETS_MINOR)assert.ok(preset>=BUSINESS_TOPUP_MINIMUM_MINOR,String(preset));
  assert.ok((BUSINESS_TOPUP_PRESETS_MINOR as readonly number[]).includes(BUSINESS_TOPUP_SUGGESTED_MINOR));
  assert.equal(BUSINESS_TOPUP_SUGGESTED_MINOR,5000);
});

test("presets follow the server's minimum: those below a raised minimum are dropped; the form starts at an allowed amount",async()=>{
  const {topupPresets}=await loadModule("components/topup-form.tsx");
  assert.deepEqual(topupPresets(1000),{presets:[2500,5000,10000,25000],suggested:5000,initialMinor:5000});
  assert.deepEqual(topupPresets(6000),{presets:[10000,25000],suggested:null,initialMinor:10000});
  assert.deepEqual(topupPresets(30000),{presets:[],suggested:null,initialMinor:30000});
  const raised=await show({quote:{...quote,minimumMinor:6000}});
  assert.deepEqual([...raised.matchAll(/<button type="button"[^>]*><strong>(.*?)<\/strong>/g)].map(match=>match[1]),["€100.00","€250.00"],"presets under the minimum are not offered");
  assert.match(raised,/value="100"/);
});

test("an open dispute is said plainly and offers no form",async()=>{
  const html=await show({quote:{status:"dispute_open"}});
  assert.ok(html.includes(esc(t.topupDisputeOpen)));
  assert.doesNotMatch(html,/class="checkout-form"/);
  assert.doesNotMatch(html,new RegExp(esc(t.topupIntro).slice(0,30)),"no invitation to pay while a dispute is open");
  const {refusalView}=await loadModule("components/topup-form.tsx");
  assert.equal(refusalView("dispute_open",{status:"dispute_open"},"50").message,t.topupErrorDisputeOpen);
});

test("the panel says how many top-ups are left today; at the cap it explains the limit, how to ask for an exception, and offers no form",async()=>{
  assert.ok((await show({})).includes(esc(t.topupLeftMany.replace("{n}","2"))));
  assert.ok((await show({quote:{...quote,dailyLeft:1}})).includes(esc(t.topupLeftOne)));
  // An open top-up may still be continued with none left: the form (resume) stays, with the honest count.
  const resume=await show({quote:{...quote,dailyLeft:0,pending:{orderId:"o",amountMinor:2000,expiresAt:1_800_000_000_000}}});
  assert.ok(resume.includes(esc(t.topupLeftNone)));
  assert.match(resume,/class="checkout-form"/);
  const capped=await show({quote:{status:"topup_daily_cap",cap:3,used:3}});
  assert.ok(capped.includes(esc(t.topupDailyCap)));
  assert.match(t.topupDailyCap,/contact support to ask for a temporary exception/);
  assert.match(t.topupDailyCap,/Nothing was charged/);
  assert.doesNotMatch(capped,/class="checkout-form"/);
  assert.doesNotMatch(capped,new RegExp(esc(t.topupIntro).slice(0,30)));
  const {refusalView}=await loadModule("components/topup-form.tsx");
  assert.equal(refusalView("topup_daily_cap",{status:"topup_daily_cap",cap:3,used:3},"50").message,t.topupErrorDailyCap);
});

test("approval-required top-up explains the bank-dispute block without a payment form or promotional invitation",async()=>{
  const blocked={status:"reentry_needs_approval"};
  const html=await show({quote:blocked});
  assert.ok(html.includes(esc(t.checkoutErrorReentry)));
  assert.doesNotMatch(html,/class="checkout-form"/);
  assert.doesNotMatch(html,new RegExp(esc(t.topupIntro).slice(0,30)));
  const {refusalView}=await loadModule("components/topup-form.tsx");
  const refused=refusalView("reentry_needs_approval",blocked,"50");
  assert.equal(refused.message,t.checkoutErrorReentry);
  assert.equal(refused.quote,null);
  assert.equal(refused.amount,"50");
});
test("the payment surfaces render in the visitor's language: Czech messages reach the top-up, entry checkout and refusal texts",async()=>{
  const cs=flowCatalogs.cs;
  const html=await show({messages:cs});
  for(const key of ["topupTitle","topupIntro","topupCurrent","topupCurrentRank","topupMinimum","topupPay","checkoutTermsTitle","checkoutMethods","topupLeftMany"] as const) {
    const text=key==="topupLeftMany"?cs.topupLeftMany.replace("{n}","2"):cs[key];
    assert.ok(html.includes(esc(text)),`Czech ${key}`);
  }
  for(const key of ["topupTitle","topupIntro","topupMinimum","topupPay","checkoutTermsTitle","checkoutMethods"] as const)
    assert.ok(!html.includes(esc(t[key])),`English ${key} leaked`);
  // Every state text, not only the form, comes from the supplied language.
  for(const [quoteState,key] of [[{status:"no_entry"},"topupNoEntry"],[{status:"topups_disabled"},"topupDisabled"],
    [{status:"campaign_closed"},"topupClosed"],[{status:"dispute_open"},"topupDisputeOpen"],
    [{status:"reentry_needs_approval"},"checkoutErrorReentry"]] as const) {
    const out=await show({messages:cs,quote:quoteState});
    assert.ok(out.includes(esc(cs[key])),`Czech ${key}`);
    assert.ok(!out.includes(esc(t[key])),`English ${key} leaked`);
  }
  const {refusalView,}=await loadModule("components/topup-form.tsx");
  assert.equal(refusalView("topup_daily_cap",undefined,"50",cs).message,cs.topupErrorDailyCap);
  assert.equal(refusalView("nonsense",undefined,"50",cs).message,cs.checkoutErrorGeneric);
  const {leftToday}=await loadPanel();
  assert.equal(leftToday(0,cs),cs.topupLeftNone);
  assert.equal(leftToday(1,cs),cs.topupLeftOne);
  assert.equal(leftToday(4,cs),cs.topupLeftMany.replace("{n}","4"));
  // The entry checkout is localised too, including the tier name.
  const {PaymentStepPanel}=await loadModule("components/payment-step-panel.tsx");
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  const entry={status:"quotable",pricingVersionId:"preseason-eur-v1",launchPricing:false,pricingTierId:"standard",
    minimumMinor:10000,currency:"EUR",tierCapacity:0,foundingPlacesOpen:0,pending:null};
  const checkout=renderToStaticMarkup(React.createElement(PaymentStepPanel,{companyId:"company-1",payment:unlocked,quote:entry,messages:cs}));
  for(const key of ["checkoutTitle","checkoutTierStandard","checkoutAmountHint","checkoutPay","paymentTitle","paymentRoleMayPayUnlocked"] as const)
    assert.ok(checkout.includes(esc(cs[key])),`Czech ${key}`);
  assert.ok(!checkout.includes(esc(t.checkoutPay)));
  assert.ok(!checkout.includes(esc(t.checkoutAmountHint)));
});

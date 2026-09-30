import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { legalPresentation } from "../lib/i18n/legal-presentations.ts";
import { legalUi } from "../lib/i18n/legal-ui.ts";
import {
  BRAND_ASSET_LIMITS, BRAND_ASSET_PERMISSION_DISCLOSURE, BRAND_ASSET_PERMISSION_STATEMENT,
  BRAND_ASSET_PERMISSION_VERSION, type BrandAssetView,
} from "../lib/business/brand-assets.ts";

/**
 * The panel is JSX, which Node's own `--experimental-strip-types` cannot run -
 * it erases TypeScript types, not JSX syntax. Bundling it with esbuild here,
 * the same compiler the app's own build already depends on, lets this test
 * exercise the real component instead of a re-description of it.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function loadPanel() {
  const built=await esbuild.build({
    entryPoints:[path.join(root,"components/brand-asset-panel.tsx")],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.brand-asset-panel-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try { return await import(pathToFileURL(tmp).href); }
  finally { fs.unlinkSync(tmp); }
}

const asset:BrandAssetView={
  id:"asset-1", companyId:"company-1", state:"pending",
  mimeType:"image/png", byteSize:2048, width:512, height:512,
  checksum:"deadbeef", permissionVersion:BRAND_ASSET_PERMISSION_VERSION,
  submittedAt:1_700_000_000_000, revision:1,
  reviewedAt:null, reviewNotes:null, approvedAt:null,
  contentPath:"/api/brand-assets/asset-1",
};

test("a successful upload from a first-ever submission renders the pending logo, not a blank panel",async()=>{
  const {BrandAssetPanel,afterUpload}=await loadPanel();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");

  const before=renderToStaticMarkup(React.createElement(BrandAssetPanel,{companyId:"company-1",initial:null}));
  assert.match(before,/No logo submitted yet\./);
  assert.doesNotMatch(before,/asset-1/);

  const nextState=afterUpload("company-1",null,asset);
  const after=renderToStaticMarkup(React.createElement(BrandAssetPanel,{companyId:"company-1",initial:nextState}));
  assert.match(after,/Waiting for review/);
  assert.match(after,/\/api\/brand-assets\/asset-1/);
  assert.doesNotMatch(after,/No logo submitted yet\./);
});

test("afterUpload from a null prior state uses the exported canonical constants",async()=>{
  const {afterUpload}=await loadPanel();
  const status=afterUpload("company-1",null,asset);
  assert.deepEqual(status,{
    companyId:"company-1", current:asset, approved:null,
    permissionVersion:BRAND_ASSET_PERMISSION_VERSION,
    permissionStatement:BRAND_ASSET_PERMISSION_STATEMENT,
    permissionDisclosure:BRAND_ASSET_PERMISSION_DISCLOSURE,
    limits:BRAND_ASSET_LIMITS,
  });
});

test("afterUpload from an existing status preserves the currently approved asset",async()=>{
  const {afterUpload}=await loadPanel();
  const approved:BrandAssetView={...asset,id:"asset-0",state:"approved",approvedAt:1_700_000_000_001};
  const prior={
    companyId:"company-1", current:approved, approved,
    permissionVersion:BRAND_ASSET_PERMISSION_VERSION,
    permissionStatement:BRAND_ASSET_PERMISSION_STATEMENT,
    permissionDisclosure:BRAND_ASSET_PERMISSION_DISCLOSURE,
    limits:BRAND_ASSET_LIMITS,
  };
  const status=afterUpload("company-1",prior,asset);
  assert.equal(status.approved,approved);
  assert.equal(status.current,asset);
});

test("an unreviewed locale explains the fallback while the logo permission stays English LTR",async()=>{
  const {BrandAssetPanel}=await loadPanel();
  const {renderToStaticMarkup}=await import("react-dom/server");
  const React=await import("react");
  const presentation=legalPresentation("business_brand_asset_confirmation","ar");

  const markup=renderToStaticMarkup(React.createElement(BrandAssetPanel,{
    companyId:"company-1",initial:null,
    legal:{presentation,notice:legalUi.ar.canonicalEnglishNotice},
  }));

  assert.ok(markup.includes(legalUi.ar.canonicalEnglishNotice));
  assert.match(markup,/lang="en" dir="ltr">I am authorised to upload this file/);
  assert.match(markup,/lang="en" dir="ltr">Uploading is not approval:/);
});

test("selected logo preview uses canonical dimensions and releases its local object URL",()=>{
  const source=fs.readFileSync(path.join(root,"components/brand-asset-panel.tsx"),"utf8");
  assert.match(source,/URL\.createObjectURL\(file\)/);
  assert.match(source,/URL\.revokeObjectURL\(url\)/);
  assert.match(source,/width<BRAND_ASSET_LIMITS\.minPixels/);
  assert.match(source,/height<BRAND_ASSET_LIMITS\.minPixels/);
  assert.match(source,/width>BRAND_ASSET_LIMITS\.maxPixels/);
  assert.match(source,/height>BRAND_ASSET_LIMITS\.maxPixels/);
  assert.match(source,/disabled=\{working\|\|!file\|\|!permitted\|\|localDimensionsInvalid\}/);
});

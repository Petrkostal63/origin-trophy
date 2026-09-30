import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { locales } from "../lib/i18n/locales.ts";
import { brandAssetUi } from "../lib/i18n/brand-asset-ui.ts";

const functionKeys=["tooLarge","tooSmall","tooManyPixels","limits"] as const;

test("brand asset UI is complete in all 20 supported locales",()=>{
  assert.equal(locales.length,20);
  const expected=Object.keys(brandAssetUi.en).sort();
  for(const [locale] of locales){
    const copy=brandAssetUi[locale];
    assert.deepEqual(Object.keys(copy).sort(),expected,locale);
    for(const [key,value] of Object.entries(copy)){
      if(typeof value==="string"){
        assert.ok(value.trim().length>0,locale+"/"+key);
        assert.ok(!value.includes("\uFFFD"),locale+"/"+key);
      } else {
        assert.equal(typeof value,"function",locale+"/"+key);
      }
    }
  }
});

test("dynamic logo limits render the canonical values in every locale",()=>{
  for(const [locale] of locales){
    const copy=brandAssetUi[locale];
    assert.match(copy.tooLarge(256),/256/,locale+"/tooLarge");
    assert.match(copy.tooSmall(64),/64/,locale+"/tooSmall");
    assert.match(copy.tooManyPixels(4096),/4096/,locale+"/tooManyPixels");
    const limits=copy.limits(256,64,4096);
    for(const value of ["256","64","4096"])assert.ok(limits.includes(value),locale+"/limits/"+value);
    for(const key of functionKeys)assert.equal(typeof copy[key],"function",locale+"/"+key);
  }
});

test("non-English logo UI does not silently use the English panel",()=>{
  for(const [locale] of locales){
    if(locale==="en")continue;
    assert.notEqual(brandAssetUi[locale].title,brandAssetUi.en.title,locale+"/title");
    assert.notEqual(brandAssetUi[locale].choose,brandAssetUi.en.choose,locale+"/choose");
    assert.notEqual(brandAssetUi[locale].submitted,brandAssetUi.en.submitted,locale+"/submitted");
  }
});

test("brand asset panel no longer imports the English-only flow catalogue",()=>{
  const source=readFileSync("components/brand-asset-panel.tsx","utf8");
  assert.doesNotMatch(source,/i18n\/flows-en/);
  assert.match(source,/brandAssetUi/);
  assert.match(source,/BRAND_ASSET_LIMITS\.maxBytes/);
  assert.match(source,/copy\.limits\(maxKb,BRAND_ASSET_LIMITS\.minPixels,BRAND_ASSET_LIMITS\.maxPixels\)/);
});

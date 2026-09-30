import test from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import { businessStatusUi } from "../lib/i18n/business-status-ui.ts";

test("Business review-state copy is complete in all 20 locales",()=>{
  assert.equal(locales.length,20);
  const keys=Object.keys(businessStatusUi.en).sort();
  const stateKeys=Object.keys(businessStatusUi.en.stateLabels).sort();

  for(const [locale] of locales){
    const copy=businessStatusUi[locale];
    assert.deepEqual(Object.keys(copy).sort(),keys,locale+"/keys");
    assert.deepEqual(Object.keys(copy.stateLabels).sort(),stateKeys,locale+"/stateLabels");

    for(const [key,value] of Object.entries(copy)){
      if(key==="stateLabels")continue;
      assert.ok(typeof value==="string"&&value.trim().length>0,locale+"/"+key);
      assert.ok(!value.includes("\uFFFD"),locale+"/"+key);
    }
    for(const [state,value] of Object.entries(copy.stateLabels)){
      assert.ok(value.trim().length>0,locale+"/stateLabels/"+state);
    }
  }
});

test("non-English review flows do not silently fall back to English",()=>{
  for(const [locale] of locales){
    if(locale==="en")continue;
    assert.notEqual(businessStatusUi[locale].manualTitle,businessStatusUi.en.manualTitle,locale+"/manualTitle");
    assert.notEqual(businessStatusUi[locale].changesTitle,businessStatusUi.en.changesTitle,locale+"/changesTitle");
    assert.notEqual(businessStatusUi[locale].submittedTitle,businessStatusUi.en.submittedTitle,locale+"/submittedTitle");
  }
});

test("review-state catalog stays outside legal and payment copy",()=>{
  const forbidden=/attestation|terms|payment|refund|cancel|permission|consent|checkout|ranking/i;
  for(const key of Object.keys(businessStatusUi.en))
    assert.doesNotMatch(key,forbidden,key);
});

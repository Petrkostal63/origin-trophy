import test from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import { businessApplicationUi } from "../lib/i18n/business-application-ui.ts";

test("Business application core UI is complete in all 20 locales",()=>{
  assert.equal(locales.length,20);
  const expected=Object.keys(businessApplicationUi.en).sort();
  for(const [locale] of locales){
    const copy=businessApplicationUi[locale];
    assert.deepEqual(Object.keys(copy).sort(),expected,locale);
    for(const [key,value] of Object.entries(copy)){
      assert.ok(value.trim().length>0,locale+"/"+key);
      assert.ok(!value.includes("\uFFFD"),locale+"/"+key);
    }
  }
});

test("non-English Business application core UI is genuinely localized",()=>{
  for(const [locale] of locales){
    if(locale==="en")continue;
    assert.notEqual(businessApplicationUi[locale].applicationTitle,businessApplicationUi.en.applicationTitle,locale+"/applicationTitle");
    assert.notEqual(businessApplicationUi[locale].legalName,businessApplicationUi.en.legalName,locale+"/legalName");
    assert.notEqual(businessApplicationUi[locale].claimTitle,businessApplicationUi.en.claimTitle,locale+"/claimTitle");
  }
});

test("safe UI catalog cannot silently absorb legal or payment copy",()=>{
  const forbidden=/attestation|terms|payment|refund|cancel|permission|consent/i;
  for(const key of Object.keys(businessApplicationUi.en))
    assert.doesNotMatch(key,forbidden,key);
});

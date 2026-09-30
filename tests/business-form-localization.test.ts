import test from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import { businessFormFlows } from "../lib/i18n/business-form-flows.ts";
import { businessReviewFlows, businessReviewStateLabels } from "../lib/i18n/business-review-flows.ts";

test("Business application field and draft copy exists in every supported locale",()=>{
  const expected=Object.keys(businessFormFlows.en).sort();
  for(const [locale] of locales){
    const copy=businessFormFlows[locale];
    assert.deepEqual(Object.keys(copy).sort(),expected,locale);
    for(const [key,value] of Object.entries(copy)){
      assert.ok(value.trim().length>0,locale+"/"+key);
      assert.ok(!value.includes("\uFFFD"),locale+"/"+key);
    }
    if(locale!=="en"){
      assert.notEqual(copy.applicationTitle,businessFormFlows.en.applicationTitle,locale+"/applicationTitle");
      assert.notEqual(copy.legalName,businessFormFlows.en.legalName,locale+"/legalName");
      assert.notEqual(copy.saveDraft,businessFormFlows.en.saveDraft,locale+"/saveDraft");
    }
  }
});

test("every Business field has a localized label in every locale",()=>{
  const fieldKeys=[
    "legalName","registrationNumber","displayName","domain","workEmail",
    "country","sector","website","summary",
  ] as const;
  for(const [locale] of locales)
    for(const key of fieldKeys)
      assert.ok(businessFormFlows[locale][key].trim().length>0,locale+"/"+key);
});


test("Business verification and review copy exists in every supported locale",()=>{
  const expected=Object.keys(businessReviewFlows.en).sort();
  const stateKeys=Object.keys(businessReviewStateLabels.en).sort();
  for(const [locale] of locales){
    const copy=businessReviewFlows[locale];
    assert.deepEqual(Object.keys(copy).sort(),expected,locale+"/review");
    assert.deepEqual(Object.keys(businessReviewStateLabels[locale]).sort(),stateKeys,locale+"/states");
    for(const [key,value] of Object.entries(copy)){
      assert.ok(value.trim().length>0,locale+"/review/"+key);
      assert.ok(!value.includes("\uFFFD"),locale+"/review/"+key);
    }
    for(const [key,value] of Object.entries(businessReviewStateLabels[locale])){
      assert.ok(value.trim().length>0,locale+"/state/"+key);
    }
    if(locale!=="en"){
      assert.notEqual(copy.claimTitle,businessReviewFlows.en.claimTitle,locale+"/claimTitle");
      assert.notEqual(copy.manualCta,businessReviewFlows.en.manualCta,locale+"/manualCta");
      assert.notEqual(businessReviewStateLabels[locale].under_review,
        businessReviewStateLabels.en.under_review,locale+"/under_review");
    }
  }
});

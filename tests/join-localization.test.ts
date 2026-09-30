import test from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import { joinFlows, joinActionFor } from "../lib/i18n/join-flows.ts";

test("participant entry copy is complete in every supported locale",()=>{
  const expected=Object.keys(joinFlows.en).sort();
  for(const [locale] of locales){
    const copy=joinFlows[locale];
    assert.deepEqual(Object.keys(copy).sort(),expected,locale);
    for(const [key,value] of Object.entries(copy)){
      assert.ok(value.trim().length>0,locale+"/"+key);
      assert.ok(!value.includes("\uFFFD"),locale+"/"+key);
    }
  }
});

test("localized prose does not leak English workflow jargon outside English",()=>{
  for(const [locale] of locales){
    if(locale==="en")continue;
    const prose=Object.values(joinFlows[locale]).join(" ");
    assert.doesNotMatch(prose,/\bonboarding\b|\bcheckout\b/i,locale);
  }
});

test("every Business join state keeps the same safe route while labels localize",()=>{
  const expected={
    sign_in:"/sign-in", verify_email:"/account", start:"/join/business",
    resume:"/join/business", changes_requested:"/join/business", submitted:"/join/business",
  } as const;
  for(const [locale] of locales){
    for(const [step,href] of Object.entries(expected)){
      const action=joinActionFor(locale,step as keyof typeof expected);
      assert.equal(action.href,href,locale+"/"+step);
      assert.ok(action.label.trim().length>0,locale+"/"+step+"/label");
    }
  }
});

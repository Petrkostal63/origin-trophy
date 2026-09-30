import test from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import { joinActionFor, joinFlows } from "../lib/i18n/join-flows.ts";
import type { BusinessJoinStep } from "../lib/business/onboarding.ts";

test("join entry copy exists for every supported locale",()=>{
  const expected=Object.keys(joinFlows.en).sort();
  for(const [locale] of locales){
    assert.deepEqual(Object.keys(joinFlows[locale]).sort(),expected,locale);
    for(const [key,value] of Object.entries(joinFlows[locale])){
      assert.ok(value.trim().length>0,locale+"/"+key);
      assert.ok(!value.includes("\uFFFD"),locale+"/"+key);
    }
    if(locale!=="en"){
      assert.notEqual(joinFlows[locale].joinTitleNew,joinFlows.en.joinTitleNew,locale+"/joinTitleNew");
      assert.notEqual(joinFlows[locale].paymentJoinNote,joinFlows.en.paymentJoinNote,locale+"/paymentJoinNote");
    }
  }
});

test("localization never changes the real next route for a Business applicant",()=>{
  const expected:Record<BusinessJoinStep,string>={
    sign_in:"/sign-in",
    verify_email:"/account",
    start:"/join/business",
    resume:"/join/business",
    changes_requested:"/join/business",
    submitted:"/join/business",
  };
  const steps=Object.keys(expected) as BusinessJoinStep[];
  for(const [locale] of locales){
    for(const step of steps){
      const action=joinActionFor(locale,step);
      assert.equal(action.href,expected[step],locale+"/"+step);
      assert.ok(action.label.trim().length>0,locale+"/"+step+"/label");
      if(step==="sign_in"||step==="verify_email"||step==="changes_requested"||step==="submitted")
        assert.ok(action.note&&action.note.trim().length>0,locale+"/"+step+"/note");
      else assert.equal(action.note,null,locale+"/"+step+"/note");
    }
  }
});

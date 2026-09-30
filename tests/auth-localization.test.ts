import test from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import { authFlows } from "../lib/i18n/auth-flows.ts";
import { recoveryFlows } from "../lib/i18n/recovery-flows.ts";

test("auth and recovery copy exists for all 20 supported locales",()=>{
  assert.equal(locales.length,20);
  const authKeys=Object.keys(authFlows.en).sort();
  const recoveryKeys=Object.keys(recoveryFlows.en).sort();

  for(const [locale] of locales){
    const auth=authFlows[locale];
    const recovery=recoveryFlows[locale];

    assert.deepEqual(Object.keys(auth).sort(),authKeys,locale+": auth keys");
    assert.deepEqual(Object.keys(recovery).sort(),recoveryKeys,locale+": recovery keys");

    for(const [key,value] of Object.entries(auth)){
      assert.ok(value.trim().length>0,locale+"/auth/"+key);
      assert.ok(!value.includes("\uFFFD"),locale+"/auth/"+key);
    }
    for(const [key,value] of Object.entries(recovery)){
      assert.ok(value.trim().length>0,locale+"/recovery/"+key);
      assert.ok(!value.includes("\uFFFD"),locale+"/recovery/"+key);
    }
  }
});

test("non-English auth flows are actually localized rather than silent English fallbacks",()=>{
  for(const [locale] of locales){
    if(locale==="en")continue;
    assert.notEqual(authFlows[locale].signInTitle,authFlows.en.signInTitle,locale+"/signInTitle");
    assert.notEqual(authFlows[locale].credentialsRejected,authFlows.en.credentialsRejected,locale+"/credentialsRejected");
    assert.notEqual(recoveryFlows[locale].forgotTitle,recoveryFlows.en.forgotTitle,locale+"/forgotTitle");
    assert.notEqual(recoveryFlows[locale].resetInvalid,recoveryFlows.en.resetInvalid,locale+"/resetInvalid");
  }
});

test("security-neutral account discovery copy remains present in every locale",()=>{
  for(const [locale] of locales){
    assert.ok(authFlows[locale].signUpAccepted.length>20,locale+"/signUpAccepted");
    assert.ok(authFlows[locale].signUpNeutral.length>30,locale+"/signUpNeutral");
    assert.ok(recoveryFlows[locale].forgotIntro.length>30,locale+"/forgotIntro");
    assert.ok(recoveryFlows[locale].resetRequested.length>30,locale+"/resetRequested");
  }
});

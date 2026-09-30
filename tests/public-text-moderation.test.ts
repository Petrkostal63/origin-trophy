import test from "node:test";
import assert from "node:assert/strict";
import {
  moderateBusinessPublicText, moderatePublicText,
} from "../lib/moderation/public-text.ts";
import { businessDraftFieldSchemas } from "../lib/business/onboarding.ts";

test("ordinary multilingual public text stays clear",()=>{
  for(const [field,text] of [
    ["business_display_name","Acme Works"],
    ["business_display_name","Česká dílna"],
    ["business_display_name","未来科技"],
    ["business_summary","We build precision tools for manufacturers."],
    ["business_sector","Industrial technology"],
  ] as const){
    const result=moderatePublicText(field,text);
    assert.equal(result.state,"clear",field+"/"+text);
    assert.deepEqual(result.reasons,[]);
  }
});

test("Origin Trophy official/support identities are reserved",()=>{
  for(const name of [
    "Origin Trophy",
    "Origin Trophy Support",
    "ORIGIN-TROPHY official",
    "Origin.Trophy.Admin",
    "Origin Trophy Security",
  ]){
    const result=moderatePublicText("business_display_name",name);
    assert.equal(result.state,"blocked",name);
    assert.ok(result.reasons.includes("reserved_identity"),name);
  }

  // Mentioning the product in prose is not the same as impersonating it.
  assert.equal(
    moderatePublicText("business_summary","We participate in Origin Trophy.").state,
    "clear",
  );
});

test("direction-control and unsafe control characters are blocked",()=>{
  const bidi=moderatePublicText("business_display_name","Acme\u202Eofficial");
  assert.equal(bidi.state,"blocked");
  assert.ok(bidi.reasons.includes("unsafe_unicode"));

  const control=moderatePublicText("business_summary","hello\u0000world");
  assert.equal(control.state,"blocked");
  assert.ok(control.reasons.includes("unsafe_unicode"));
});

test("profanity, sexual and scam language routes to review rather than auto-rejection",()=>{
  const profanity=moderatePublicText("business_summary","Tohle je kurva dobrý produkt");
  assert.equal(profanity.state,"review");
  assert.ok(profanity.reasons.includes("profanity"));

  const scam=moderatePublicText("business_summary","Guaranteed profit and double your money");
  assert.equal(scam.state,"review");
  assert.ok(scam.reasons.includes("scam_language"));

  const sexual=moderatePublicText("person_bio","成人视频");
  assert.equal(sexual.state,"review");
  assert.ok(sexual.reasons.includes("sexual_content"));
});

test("obfuscation is review-only and does not create broad substring false positives",()=>{
  const obfuscated=moderatePublicText("business_summary","f.u.c.k");
  assert.equal(obfuscated.state,"review");
  assert.ok(obfuscated.reasons.includes("obfuscated_text"));

  // Exact-token matching avoids classic/Glass accidentally matching short
  // English profanity fragments.
  assert.equal(
    moderatePublicText("business_display_name","Classic Glass Studio").state,
    "clear",
  );
});

test("Business aggregate takes the strictest field result",()=>{
  const review=moderateBusinessPublicText({
    displayName:"Acme Works",sector:"Technology",
    summary:"Guaranteed returns for every customer",
  });
  assert.equal(review.state,"review");
  assert.equal(review.fields.summary?.state,"review");

  const blocked=moderateBusinessPublicText({
    displayName:"Origin Trophy Support",sector:"Technology",summary:"",
  });
  assert.equal(blocked.state,"blocked");
  assert.equal(blocked.fields.displayName.state,"blocked");
});

test("Business field validation blocks only high-confidence moderation failures",()=>{
  assert.equal(
    businessDraftFieldSchemas.displayName.safeParse("Origin Trophy Support").success,
    false,
  );
  assert.equal(
    businessDraftFieldSchemas.displayName.safeParse("Acme\u202EOfficial").success,
    false,
  );

  // Review-only language remains submittable so the human reviewer, not a word
  // list, makes the final decision.
  assert.equal(
    businessDraftFieldSchemas.summary.safeParse("This is kurva good").success,
    true,
  );
  assert.equal(
    businessDraftFieldSchemas.summary.safeParse("Guaranteed profit").success,
    true,
  );
});

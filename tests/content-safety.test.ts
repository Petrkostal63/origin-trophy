import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeBusinessPublicContent, analyzePersonDisplayName, analyzePublicText,
  CONTENT_SAFETY_POLICY_VERSION,
} from "../lib/moderation/content-safety.ts";

test("ordinary international profile text remains allowed",()=>{
  for(const name of ["Acme Works","Česká dílna","株式会社未来","미래 연구소","شركة المستقبل","भारत निर्माण"])
    assert.equal(analyzePublicText(name,"business_display_name").decision,"allow",name);
  assert.equal(analyzePublicText("Výroba nábytku pro domácnosti a firmy.","business_summary").decision,"allow");
  assert.ok(CONTENT_SAFETY_POLICY_VERSION.startsWith("content-safety-"));
});

test("Origin Trophy product identities are reserved even through simple confusables and leetspeak",()=>{
  for(const name of ["Origin Trophy","ORIGIN TROPHY","Оrigin Tr0phy","Origin Trophy Support",
    "Origin Games","Founding Ten","People Ranking"]) {
    const result=analyzePublicText(name,"business_display_name");
    assert.equal(result.decision,"block",name);
    assert.ok(result.reasons.includes("reserved_platform_identity"),name);
  }
});

test("hostile bidi controls block but language-useful joiners are not treated as hostile",()=>{
  assert.deepEqual(
    analyzePublicText("Acme\u202Eevil","business_display_name").decision,
    "block",
  );
  // ZWJ/ZWNJ are legitimate shaping characters in supported scripts and are
  // deliberately not part of the hostile-control rule.
  assert.notEqual(analyzePublicText("हिन्‍दी","business_display_name").decision,"block");
});

test("ambiguous or inappropriate language is triaged to a human rather than auto-rejected",()=>{
  const samples=[
    ["kurva","business_summary"],["scheisse","business_summary"],["блядь","business_summary"],
    ["씨발","business_summary"],["操你妈","business_summary"],["شرموط","business_summary"],
  ] as const;
  for(const [value,surface] of samples) {
    const result=analyzePublicText(value,surface);
    assert.equal(result.decision,"manual_review",value);
    assert.ok(result.reasons.includes("abusive_language"),value);
  }
});

test("scam and spam patterns request human review",()=>{
  assert.equal(analyzePublicText("Guaranteed returns. Double your money today.","business_summary").decision,
    "manual_review");
  assert.equal(analyzePublicText("See https://a.test https://b.test https://c.test","business_summary").decision,
    "manual_review");
});

test("contact details in a public name are reviewed and future People names reuse the same policy",()=>{
  assert.equal(analyzePublicText("@acme_support","business_display_name").decision,"manual_review");
  const person=analyzePersonDisplayName("Jane Doe Official");
  assert.equal(person.decision,"manual_review");
  assert.ok(person.reasons.includes("deceptive_identity_claim"));
});

test("business aggregation reports the strictest decision without storing a rewritten version",()=>{
  const result=analyzeBusinessPublicContent({
    displayName:"Acme Works",
    summary:"Guaranteed profit for every customer",
  });
  assert.equal(result.fields.displayName.decision,"allow");
  assert.equal(result.fields.summary.decision,"manual_review");
  assert.equal(result.decision,"manual_review");
  assert.ok(result.reasons.includes("scam_or_fraud_pattern"));
});

test("token matching avoids classic substring false positives",()=>{
  assert.equal(analyzePublicText("Scunthorpe Engineering","business_display_name").decision,"allow");
});

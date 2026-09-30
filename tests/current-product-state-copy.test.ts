import test from "node:test";
import assert from "node:assert/strict";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { locales } from "../lib/i18n/locales.ts";

test("public current-state copy agrees that Business applications are open while payments remain closed",()=>{
  assert.equal(locales.length,20);

  for(const [locale] of locales){
    const copy=catalogs[locale];
    // Business is a global product name, so every localized state statement can
    // name the exact flow that is open without guessing at translated synonyms.
    assert.match(copy.closedDesc,/Business/,locale+"/closedDesc");
    assert.match(copy.privacyText,/Business/,locale+"/privacyText");
    assert.ok(copy.closed.trim().length>5,locale+"/closed");
    assert.ok(copy.draftDesc.trim().length>20,locale+"/draftDesc");
  }

  assert.equal(catalogs.en.closed,"Payments are not open yet");
  assert.match(catalogs.en.closedDesc,/Account registration and Business applications are open/);
  assert.match(catalogs.en.closedDesc,/no payment is collected/i);
  assert.match(catalogs.en.privacyText,/accepts account registration and Business applications/i);
  assert.match(catalogs.en.privacyText,/but no payments/i);
  assert.doesNotMatch(catalogs.en.privacyText,/accepts no applications/i);
  assert.doesNotMatch(catalogs.en.draftDesc,/before registration and payments open/i);
});

test("the old contradictory English launch-state claims cannot return silently",()=>{
  const publicState=[
    catalogs.en.closed,
    catalogs.en.closedDesc,
    catalogs.en.draftDesc,
    catalogs.en.privacyText,
  ].join(" ");
  for(const stale of [
    "Registration is not open yet",
    "This release accepts no applications or payments",
    "before registration and payments open",
  ]) assert.ok(!publicState.includes(stale),stale);
});

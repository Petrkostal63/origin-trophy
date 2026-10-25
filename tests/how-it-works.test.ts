import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { HOW_NAV, howCopy } from "../lib/i18n/how-it-works.ts";
import { locales } from "../lib/i18n/locales.ts";

test("the house rules are named in every language and linked from header and footer",()=>{
  for(const [code] of locales)assert.ok(HOW_NAV[code]?.trim(),code);
  assert.equal(howCopy("cs").lang,"cs");
  assert.equal(howCopy("de").lang,"de","every site language has its own text");
  assert.equal(howCopy("de").copy.principles.length,howCopy("en").copy.principles.length);
  assert.equal(howCopy("cs").copy.principles.length,howCopy("en").copy.principles.length);
  const header=fs.readFileSync(new URL("../components/site-header.tsx",import.meta.url),"utf8");
  const footer=fs.readFileSync(new URL("../components/site-footer.tsx",import.meta.url),"utf8");
  assert.match(header,/href="\/how-it-works"/);
  assert.match(footer,/href="\/how-it-works"/);
});

test("the rules say what the product enforces: support orders, results cannot be bought, refunds leave",()=>{
  const text=JSON.stringify(howCopy("en").copy);
  assert.match(text,/confirmed promotional support/);
  assert.match(text,/No payment, support or advertising can buy them/);
  assert.match(text,/refunded or charged back/);
  assert.match(text,/not a quality rating/i);
});

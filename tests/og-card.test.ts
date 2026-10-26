import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** Link previews: PNG via next/og, sponsored disclosure on every card, live data only. */
test("each link-preview image is a PNG route that carries the sponsored disclosure",()=>{
  const card=readFileSync("lib/og/card.tsx","utf8");
  assert.match(card,/Sponsored ranking: order = confirmed paid support\. Not a quality award\./);
  for(const file of ["app/opengraph-image.tsx","app/rankings/opengraph-image.tsx","app/companies/[slug]/opengraph-image.tsx"]) {
    const source=readFileSync(file,"utf8");
    assert.match(source,/from "next\/og"/,file);
    assert.match(source,/contentType="image\/png"/,file);
    assert.match(source,/<OgCard /,file);
  }
  const company=readFileSync("app/companies/[slug]/opengraph-image.tsx","utf8");
  assert.match(company,/publicBoard\(\)/,"company previews come from the live board only");
});

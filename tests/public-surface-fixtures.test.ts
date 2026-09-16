import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// P0.0 audit: lib/origin-data.ts and components/ranking-table.tsx were an
// orphaned fixture roster (fake companies, fake support amounts, a fake
// "originScore" quality metric) that no live route rendered, but that a
// future wiring mistake could have presented as real participants. They
// were deleted; this guards against reintroduction.
test("orphaned fixture roster and its consumer stay deleted",()=>{
  assert.equal(existsSync("lib/origin-data.ts"),false,"lib/origin-data.ts must not return as a fixture-as-real data source");
  assert.equal(existsSync("components/ranking-table.tsx"),false,"components/ranking-table.tsx must not return as a fixture-backed ranking table");
});

function collectSourceFiles(dir:string,files:string[]=[]):string[] {
  for(const entry of readdirSync(dir)) {
    const full=path.join(dir,entry);
    const stats=statSync(full);
    if(stats.isDirectory()) {
      if(entry==="ui")continue; // third-party-derived primitives, not presentation data
      collectSourceFiles(full,files);
    } else if(/\.(ts|tsx)$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

test("public app/components surface never re-imports the fixture roster or its fabricated fields",()=>{
  const files=[...collectSourceFiles("app"),...collectSourceFiles("components")];
  const bannedPatterns=[
    /lib\/origin-data/,
    /\borigin-data\b/,
    /\boriginScore\b/,
    /\bverifiedSpend\b/,
    /Northstar Works/,
    /Aurelia Motors/,
  ];
  for(const file of files) {
    const contents=readFileSync(file,"utf8");
    for(const pattern of bannedPatterns) {
      assert.equal(pattern.test(contents),false,`${file} must not reference fixture marker ${pattern}`);
    }
  }
});

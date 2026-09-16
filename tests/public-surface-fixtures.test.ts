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

// Integration audit: app/chatgpt-auth.ts was template scaffolding that treated
// the request headers oai-authenticated-user-id / -email as proof of identity.
// Nothing imported it, it redirected to routes that do not exist, and this
// deployment sits behind no header-stripping proxy, so any client could have set
// those headers and become any user. It exported requireChatGPTUser(), which
// reads exactly like the server-side auth guard P0.2 is about to need. Deleted,
// and kept out: authentication must verify a credential, never trust a header.
test("no request-header-trusted authentication helper exists",()=>{
  assert.equal(existsSync("app/chatgpt-auth.ts"),false,"header-trusted auth scaffolding must not return");
  const files=[...collectSourceFiles("app"),...collectSourceFiles("lib"),...collectSourceFiles("components")];
  for(const file of files) {
    const contents=readFileSync(file,"utf8");
    assert.equal(/oai-authenticated-user/i.test(contents),false,
      `${file} must not treat a request header as proof of identity`);
    assert.equal(/requireChatGPTUser|getChatGPTUser/.test(contents),false,
      `${file} must not use header-trusted identity helpers`);
  }
});

// Integration audit: lib/preseason/policies.ts held a second, more detailed copy
// of the public legal/ranking copy that no route rendered. The policy route
// builds its text from the localized catalogs instead, so the unused copy could
// drift from what the site actually publishes and be mistaken for live terms.
test("public policy copy has a single source",()=>{
  assert.equal(existsSync("lib/preseason/policies.ts"),false,
    "unrendered duplicate of public policy copy must not return");
});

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

import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, unlinkSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import * as esbuild from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReviewedApplication } from "../lib/business/review.ts";

const root=process.cwd();
const built=await esbuild.build({entryPoints:[path.join(root,"components/business-review-workspace.tsx")],
  bundle:true,write:false,format:"esm",platform:"node",target:"es2022",jsx:"automatic",
  tsconfig:path.join(root,"tsconfig.json"),external:["react","react-dom","react-dom/server"]});
const modulePath=path.join(root,`.business-review-ui-${process.pid}.mjs`);
writeFileSync(modulePath,built.outputFiles[0].text);
let Workspace;
try { Workspace=(await import(pathToFileURL(modulePath).href)).BusinessReviewWorkspace; }
finally {unlinkSync(modulePath);}

const app:ReviewedApplication={applicationId:"application",companyId:"company",companyName:"Acme Works",
  domain:"acme.test",state:"under_review",revision:3,updatedAt:1000,outstandingChangeRequest:null,
  evidence:{legalName:"Acme Works s.r.o.",registrationNumber:"CZ123",country:"CZ",sector:"Manufacturing",
    summary:"We make things.",website:"https://acme.test",attestedAt:500,termsVersion:"test-terms-v1",autoReview:null}};
const render=(initial:ReviewedApplication[]|null,locale="en")=>
  renderToStaticMarkup(createElement(Workspace,{initial,locale}));

test("review workspace distinguishes a genuinely empty queue from unavailable data and offers retry",()=>{
  const empty=render([]);
  const unavailable=render(null);
  assert.match(empty,/No applications are waiting/);
  assert.doesNotMatch(unavailable,/No applications are waiting/);
  assert.match(unavailable,/could not be loaded/);
  for(const html of [empty,unavailable])assert.match(html,/>Reload queue<\/button>/);
});

test("review cards show durable evidence, start with unchecked controls and never render supplied HTML or website links",()=>{
  const html=render([{...app,companyName:'<img src=x onerror="alert(1)">',
    evidence:{...app.evidence,website:"javascript:alert(1)"}}]);
  assert.ok(html.includes("Acme Works s.r.o."));
  assert.ok(html.includes("CZ123"));
  assert.ok(html.includes("test-terms-v1"));
  assert.doesNotMatch(html,/<img|onerror="alert|<a /);
  assert.ok(html.includes("&lt;img"));
  assert.equal((html.match(/type="checkbox"/g)??[]).length,3);
  assert.doesNotMatch(html,/checked=""/);
  for(const text of ["Approve Business","Reject application","Request changes"])
    assert.match(html,new RegExp('<button type="button" disabled="">'+text+'<'));
  assert.match(html,/maxLength="2000"/);
});

test("submitted applications offer start, and change-requested applications show notes without final-decision controls",()=>{
  const submitted=render([{...app,state:"submitted",revision:2}]);
  assert.match(submitted,/>Start review<\/button>/);
  assert.doesNotMatch(submitted,/>Approve Business<|type="checkbox"/);
  const waiting=render([{...app,state:"changes_requested",
    outstandingChangeRequest:{id:"changes",notes:"Please correct the register evidence.",requestedAt:1000}}]);
  assert.match(waiting,/Please correct the register evidence/);
  assert.match(waiting,/Waiting for the applicant/);
  assert.doesNotMatch(waiting,/<textarea|type="checkbox"|>Approve Business<|>Reject application</);
});

test("the operator workspace speaks every site language with its own language and direction",()=>{
  assert.match(render([],"cs"),/Obnovit frontu/);
  const arabic=render([],"ar");
  assert.match(arabic,/إعادة تحميل القائمة/);
  assert.match(arabic,/<section[^>]*lang="ar"[^>]*dir="rtl"/);
  assert.doesNotMatch(arabic,/currently available in English and Czech/);
});

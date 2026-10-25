import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { topupCapCopy } from "../lib/i18n/topup-caps.ts";

/** The operator top-up cap workspace renders its empty, unavailable and listed states in Czech and English; bundled like tests/topup-panel.test.ts. */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
async function render(initial:unknown,locale:string):Promise<string> {
  const built=await esbuild.build({entryPoints:[path.join(root,"components/topup-cap-workspace.tsx")],
    bundle:true,write:false,format:"esm",platform:"node",target:"es2022",jsx:"automatic",tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"]});
  const tmp=path.join(root,`.topup-cap-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try {
    const {TopupCapWorkspace}=await import(pathToFileURL(tmp).href);
    const {renderToStaticMarkup}=await import("react-dom/server");
    const React=await import("react");
    return renderToStaticMarkup(React.createElement(TopupCapWorkspace,{initial,locale}));
  } finally { fs.unlinkSync(tmp); }
}
const esc=(value:string):string=>value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#x27;");

test("the workspace says empty and unavailable plainly, in both languages, and lists companies with a grant form",async()=>{
  for(const locale of ["en","cs"]){
    const t=topupCapCopy(locale);
    assert.ok((await render([],locale)).includes(esc(t.empty)),`${locale} empty`);
    const failed=await render(null,locale);
    assert.ok(failed.includes(esc(t.unavailable)),`${locale} unavailable`);
    assert.doesNotMatch(failed,/<form/,"no controls when the list is unavailable");
    const listed=await render([{companyId:"acme",companyName:"Acme",domain:"acme.test",used:3,cap:3,exceptionCap:null,exceptionEndsAt:null}],locale);
    assert.ok(listed.includes("Acme")&&listed.includes(esc(t.grant))&&listed.includes(esc(t.noteHelp)),`${locale} list`);
    assert.match(listed,/<textarea[^>]*required/);
  }
  assert.notEqual(topupCapCopy("cs").title,topupCapCopy("en").title);
  assert.notEqual(topupCapCopy("de").title,topupCapCopy("en").title,"other languages have their own copy");
});

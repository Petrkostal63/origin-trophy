import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { ESLint } from "eslint";
import { businessJoinActions } from "../lib/i18n/flows-en.ts";

/**
 * Site navigation is a native anchor.
 *
 * On the built local Worker preview, clicking a `next/link` left the visitor where they
 * were while a direct request to the same URL worked, so every call to action
 * was dead. `SiteLink` renders a plain `<a>` the browser follows by itself.
 * These tests hold three things: it renders exactly that anchor and nothing
 * more, it will not render an href that leaves the site, and `next/link`
 * cannot come back into first-party code without failing a gate.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function load(entry:string,stubs:Record<string,string>={}) {
  const filter=Object.keys(stubs).length
    ?new RegExp(`^(${Object.keys(stubs).map(k=>k.replace(/[/.]/g,"\\$&")).join("|")})$`):null;
  const built=await esbuild.build({
    entryPoints:[path.join(root,entry)],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
    plugins:filter?[{
      name:"stubs",
      setup(build) {
        build.onResolve({filter},args=>({path:args.path,namespace:"stub"}));
        build.onLoad({filter:/.*/,namespace:"stub"},
          args=>({contents:stubs[args.path],loader:"js",resolveDir:root}));
      },
    }]:[],
  });
  const tmp=path.join(root,`.site-link-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try { return await import(pathToFileURL(tmp).href); }
  finally { fs.unlinkSync(tmp); }
}

async function render(element:unknown):Promise<string> {
  const {renderToStaticMarkup}=await import("react-dom/server");
  return renderToStaticMarkup(element as never);
}

const {createElement}=await import("react");
const {SiteLink,isSitePath}=await load("components/site-link.tsx");

test("a site link is a plain anchor carrying exactly the props it was given",async()=>{
  assert.equal(await render(createElement(SiteLink,{href:"/join",className:"nav-cta hero-entry"},"Join")),
    '<a href="/join" class="nav-cta hero-entry">Join</a>');
  assert.equal(await render(createElement(SiteLink,
    {href:"/",className:"brand","aria-label":"Origin Trophy",title:"t@example.com",translate:"no"},
    createElement("span",{"aria-hidden":"true"}))),
  '<a href="/" class="brand" aria-label="Origin Trophy" title="t@example.com" translate="no"><span aria-hidden="true"></span></a>');
});

test("same-origin paths, including encoded queries, are accepted",async()=>{
  for(const href of ["/","/join","/join/business","/policies/terms","/companies/acme-2",
    "/rankings?country=Czech%20Republic","/rankings?sector=%C3%9Ab","/rankings#board"]) {
    assert.ok(isSitePath(href),href);
    assert.equal(await render(createElement(SiteLink,{href},"x")),`<a href="${href.replace(/&/g,"&amp;")}">x</a>`);
  }
});

test("an href that could leave the site is refused, not rendered",async()=>{
  for(const href of ["javascript:alert(1)","JAVASCRIPT:alert(1)","data:text/html,x","https://evil.example",
    "//evil.example","/\\evil.example","\\/evil.example","/\t/evil.example","/\n/evil.example",
    " /join","/join ","/jo\u0000in","join","", "#top","?q=1",null,undefined,42]) {
    assert.equal(isSitePath(href),false,JSON.stringify(href));
    await assert.rejects(render(createElement(SiteLink,{href},"x")),
      /same-origin paths/,JSON.stringify(href));
  }
});

test("the dynamic Business entry href is a site path in every state",()=>{
  for(const [step,action] of Object.entries(businessJoinActions))
    assert.ok(isSitePath(action.href),step);
});

test("a real surface renders its navigation through the boundary",async()=>{
  const {SiteFooter}=await load("components/site-footer.tsx",{
    "@/lib/i18n/server":`import {catalogs} from "./lib/i18n/catalogs.ts";
      export async function getLanguage(){return {locale:"en",t:catalogs.en,dir:"ltr"};}`,
  });
  const markup=await render(await SiteFooter());
  for(const slug of ["terms","privacy","commercial","preseason","refunds","verification"])
    assert.ok(markup.includes(`<a href="/policies/${slug}">`),slug);
  // The foot of every page signs off with the mark, the untranslated name and
  // the motto in the visitor's language; the mark is decoration only.
  assert.match(markup,/<span class="footer-mark" aria-hidden="true"><\/span><span class="footer-wordmark" translate="no">ORIGIN TROPHY<\/span>/);
  const {catalogs}=await import("../lib/i18n/catalogs.ts");
  // Each of the motto's sentences is kept whole, so a narrow phone breaks it
  // only between them.
  assert.ok(markup.includes(`<span class="footer-motto"><span>ONE WORLD.</span> <span>ONE PODIUM.</span></span>`));
  assert.equal(catalogs.en.ambition,"ONE WORLD. ONE PODIUM.");
});

/* ------------------------------------------------------------------ */
/* next/link stays out                                                 */
/* ------------------------------------------------------------------ */

const FIRST_PARTY=["app","components","lib","hooks"];

function sources(dir:string):string[] {
  return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(entry=>{
    const rel=path.join(dir,entry.name);
    if(entry.isDirectory())return sources(rel);
    return /\.(tsx?|jsx?|mjs)$/.test(entry.name)?[rel]:[];
  });
}

test("no first-party module loads next/link, statically or dynamically",()=>{
  const files=FIRST_PARTY.flatMap(sources);
  assert.ok(files.includes(path.join("components","site-header.tsx")),"the scan reaches the header");
  const offenders=files.filter(file=>/["']next\/link["']/.test(fs.readFileSync(path.join(root,file),"utf8")));
  assert.deepEqual(offenders,[]);
});

test("lint fails a first-party file that imports next/link",async()=>{
  // The project's own config, running only the rule under test.
  const eslint=new ESLint({cwd:root,ruleFilter:({ruleId})=>ruleId==="no-restricted-imports"});
  const ruleIds=async(code:string)=>(await eslint.lintText(code,
    {filePath:path.join(root,"app","navigation-guard.tsx")}))[0].messages.map(m=>m.ruleId);
  assert.ok((await ruleIds('import Link from "next/link";\nexport default Link;\n'))
    .includes("no-restricted-imports"));
  assert.ok((await ruleIds('export { default } from "next/link";\n'))
    .includes("no-restricted-imports"));
  assert.ok(!(await ruleIds('import { SiteLink } from "@/components/site-link";\nexport default SiteLink;\n'))
    .includes("no-restricted-imports"));
});

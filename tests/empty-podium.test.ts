import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";

/**
 * The empty podium is decoration on the one surface that must never imply a
 * participant who does not exist, so what it may contain is pinned: three place
 * numbers in the visitor's own digits, nothing a reader or a screen reader could
 * take for a company, an amount, a link or activity.
 *
 * Bundled with esbuild for the same reason the brand-asset panel test is: Node
 * strips TypeScript types but cannot run JSX.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function render(locale:string):Promise<string> {
  const built=await esbuild.build({
    entryPoints:[path.join(root,"components/empty-podium.tsx")],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.empty-podium-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try {
    const {EmptyPodium}=await import(pathToFileURL(tmp).href);
    const {renderToStaticMarkup}=await import("react-dom/server");
    const React=await import("react");
    return renderToStaticMarkup(React.createElement(EmptyPodium,{locale}));
  } finally { fs.unlinkSync(tmp); }
}

/** Every piece of text the SVG would draw, in document order. */
const drawnText=(markup:string)=>[...markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(match=>match[1]);

test("it draws three places, second-first-third, and nothing else",async()=>{
  const markup=await render("en");
  assert.deepEqual(drawnText(markup),["02","01","03"]);
  // Nothing else is written anywhere in it: no name, no amount, no label.
  assert.equal(markup.replace(/<[^>]*>/g,"").replace(/\s+/g,""),"020103");
});

test("the places are numbered in the visitor's own digits",async()=>{
  const format=(locale:string,rank:number)=>new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(rank);
  for(const locale of ["ar","bn","hi","cs","ja"]) {
    assert.deepEqual(drawnText(await render(locale)),[format(locale,2),format(locale,1),format(locale,3)],locale);
  }
  // Not a formality: Bengali really does use other digits.
  assert.equal(format("bn",1),"০১");
});

test("it is decoration: hidden from assistive technology, not focusable, not a link, no animation of its own",async()=>{
  const markup=await render("en");
  assert.match(markup,/^<svg[^>]* aria-hidden="true"/);
  assert.match(markup,/^<svg[^>]* focusable="false"/);
  assert.doesNotMatch(markup,/<a[\s>]|href=/);
  assert.doesNotMatch(markup,/<animate|<set[\s>]|<animateTransform|<animateMotion/);
});

async function renderWith(props:Record<string,string>):Promise<string> {
  const built=await esbuild.build({
    entryPoints:[path.join(root,"components/empty-podium.tsx")],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.empty-podium-test-${process.pid}-${Date.now()}-with.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try {
    const {EmptyPodium}=await import(pathToFileURL(tmp).href);
    const {renderToStaticMarkup}=await import("react-dom/server");
    const React=await import("react");
    return renderToStaticMarkup(React.createElement(EmptyPodium,props));
  } finally { fs.unlinkSync(tmp); }
}

test("the preview draws the visitor's own name on the first place, marked as a preview, and nothing more",async()=>{
  const markup=await renderWith({locale:"cs",claimant:"Pekárna U Nováků",tag:"NÁHLED"});
  assert.deepEqual(drawnText(markup),["02","01","03","Pekárna U Nováků","NÁHLED"]);
  // The first place's reserved mark gives way to the plate; the others stay.
  assert.equal(markup.match(/class="empty-podium-seat/g)?.length,2);
  // A long name sets on two lines, whole, and narrower where it must - never cut short.
  const long=await renderWith({locale:"en",claimant:"International Consolidated Holdings",tag:"PREVIEW"});
  assert.deepEqual(drawnText(long).slice(3,5),["International","Consolidated Holdings"]);
  assert.match(long,/textLength="/);
});

/** The plate's width and every line's fitted length, from the drawn markup. */
function plateOf(markup:string) {
  const width=Number(markup.match(/<rect x="[^"]*" y="[^"]*" width="([^"]*)" height="62" fill="#16140f"/)?.[1]);
  const lengths=[...markup.matchAll(/class="empty-podium-claimant-name"[^>]*textLength="([^"]*)"/g)].map(match=>Number(match[1]));
  return {width,lengths};
}

test("a name in any script, or a row of capitals, is fitted inside its plate rather than spilling past it",async()=>{
  for(const claimant of ["株式会社トヨタ自動車","株式会社トヨタ自動車工業株式会社","삼성전자주식회사 서울본사","MMMMMMMMMMMMM","WWW INTERNATIONAL HOLDINGS GROUP","Supercalifragilisticexpialidocious1234"]){
    const markup=await renderWith({locale:"en",claimant,tag:"PREVIEW"});
    const {width,lengths}=plateOf(markup);
    assert.ok(width>=62&&width<=228,`${claimant}: plate ${width}`);
    assert.ok(lengths.length>0,`${claimant} is fitted`);
    for(const length of lengths)assert.ok(length<=width-24,`${claimant}: ${length} within ${width}`);
  }
});

test("a typed name is set in one face: the wordmark's Bodoni for Latin-1 letters, one serif otherwise",async()=>{
  const plain=await renderWith({locale:"cs",claimant:"Kovárna Novák",tag:"NÁHLED"});
  assert.match(plain,/class="empty-podium-claimant-name" data-face="mark"/);
  for(const claimant of ["Česká spořitelna","Łódź Studio","İş Bankası","株式会社"])
    assert.match(await renderWith({locale:"cs",claimant,tag:"NÁHLED"}),/class="empty-podium-claimant-name" data-face="serif"/,claimant);
});

test("the preview keeps the name on the visitor's screen: nothing stores or sends it",()=>{
  // Every module the typed name passes through.
  for(const file of ["components/podium-preview.tsx","components/name-preview.tsx","components/perk-art.tsx","lib/preview-name.ts"]){
    const source=fs.readFileSync(path.join(root,file),"utf8");
    assert.doesNotMatch(source,/fetch\(|localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon|XMLHttpRequest|WebSocket|"use server"|history\.|location\.(href|search|hash)\s*=/,file);
  }
  // It lives in one variable of the tab's memory, and the field shows it.
  const store=fs.readFileSync(path.join(root,"lib/preview-name.ts"),"utf8");
  assert.match(store,/^let current="";$/m);
  assert.equal(store.match(/current=/g)?.length,2,"set once at load, and only by setPreviewName");
  const field=fs.readFileSync(path.join(root,"components/podium-preview.tsx"),"utf8");
  assert.match(field,/setPreviewName\(next\)/);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { firstPlaceTaken, regionName, visitorCountryCode } from "../lib/i18n/visitor-country.ts";

/**
 * The first-visit vision the founder asked for: picture yourself climbing to
 * number one. The founder's first sketch had the visitor jump from 215th
 * place; that would have claimed 214 competitors on a board that is empty, so
 * what is pinned here is the honest version:
 *
 * - it says "Picture it." before anything moves;
 * - what it says about the visitor's country is true of the real board;
 * - it shows no position number but the podium's own 01 to 03, and no count;
 * - the country comes from the request and is nothing but a name.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function render(props:Record<string,unknown>) {
  const built=await esbuild.build({
    entryPoints:[path.join(root,"components/vision-sequence.tsx")],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.vision-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try {
    const {VisionSequence}=await import(pathToFileURL(tmp).href);
    const {renderToStaticMarkup}=await import("react-dom/server");
    const React=await import("react");
    return renderToStaticMarkup(React.createElement(VisionSequence,{onProceed(){},...props}));
  } finally { fs.unlinkSync(tmp); }
}

const cs=catalogs.cs;
const copy={imagine:cs.visionImagine,free:cs.visionFree,taken:cs.visionTaken,win:cs.visionWin,you:cs.visionYou,
  cta:cs.discover,proceed:cs.visionContinue};
const visibleText=(markup:string)=>markup.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();

test("the visitor's country is a two-letter code or nothing",()=>{
  assert.equal(visitorCountryCode("CZ"),"CZ");
  assert.equal(visitorCountryCode(" cz "),"CZ");
  for(const header of [null,undefined,"","XX","T1","CZE","1A","C","cz-CZ"])
    assert.equal(visitorCountryCode(header),null,String(header));
  assert.equal(regionName("CZ","cs"),"Česko");
  assert.equal(regionName("DE","en"),"Germany");
});

test("first place is only called free when the real board says so",()=>{
  const rows=[{country:"DE"},{country:"CZ"}];
  assert.equal(firstPlaceTaken(rows,"CZ"),true);
  assert.equal(firstPlaceTaken(rows,"PL"),false);
  assert.equal(firstPlaceTaken([],"CZ"),false);
  // Without a country, "free" may only describe an empty board.
  assert.equal(firstPlaceTaken(rows,null),true);
  assert.equal(firstPlaceTaken([],null),false);
});

test("it says it is imagination before it shows anything, and says true things",async()=>{
  const free=await render({copy,locale:"cs",country:"Česko",taken:false,ctaHref:"/join"});
  const text=visibleText(free);
  assert.ok(text.startsWith("Představ si to."),text);
  assert.ok(text.includes("Česko: první místo je zatím volné."),text);
  assert.ok(text.includes("Jednička. Teď ji udrž."),text);
  assert.ok(free.indexOf("Představ si to.")<free.indexOf("<svg"),"the label comes before the picture");
  assert.match(free,/href="\/join"/);

  const taken=visibleText(await render({copy,locale:"cs",country:"Česko",taken:true,ctaHref:"/join"}));
  assert.ok(taken.includes("Česko: jednička je obsazená. Na jak dlouho?"),taken);
  assert.ok(!taken.includes("volné"),"never both");

  const nowhere=visibleText(await render({copy,locale:"cs",country:null,taken:false,ctaHref:"/sign-up"}));
  assert.ok(nowhere.includes("První místo je zatím volné."),nowhere);
});

test("it never shows a position or a count the visitor does not have",async()=>{
  const markup=await render({copy,locale:"cs",country:"Česko",taken:false,ctaHref:"/join"});
  const drawn=[...markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(match=>match[1]);
  assert.deepEqual(drawn,["02","01","03",cs.visionYou]);
  // No digit anywhere in the words: no "215th", no "214 ahead of you".
  const words=visibleText(markup).replace(/\b0[123]\b/g,"");
  assert.doesNotMatch(words,/\d/,words);
});

test("every language has the vision, and none of it shouts",()=>{
  for(const [locale,catalog] of Object.entries(catalogs))
    for(const key of ["visionImagine","visionFree","visionTaken","visionWin","visionYou","visionContinue"] as const) {
      assert.ok(catalog[key].trim().length>0,`${locale}/${key}`);
      assert.doesNotMatch(catalog[key],/[!¡！]/,`${locale}/${key}`);
    }
});

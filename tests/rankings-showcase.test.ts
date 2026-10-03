import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { launchPricing, quoteEntry, tiersOf } from "../lib/preseason/rules.ts";
import { en, type Messages } from "../lib/i18n/en.ts";
import { cs } from "../lib/i18n/cs.ts";

/**
 * The rankings page now says why a company would want a place on the board.
 * What it may say is pinned here: the Founding Ten seats light up only for
 * confirmed entries, the tiers are the pricing's own numbers, the badge is never
 * tied to a position, and the sponsored board is named before the promise.
 *
 * Bundled with esbuild, like the other component tests: Node strips types but
 * cannot run JSX.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function showcase() {
  const built=await esbuild.build({
    entryPoints:[path.join(root,"components/rankings-showcase.tsx")],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.rankings-showcase-test-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp,built.outputFiles[0].text);
  try {
    const components=await import(pathToFileURL(tmp).href);
    const {renderToStaticMarkup}=await import("react-dom/server");
    const React=await import("react");
    return {...components,html:(component:unknown,props:Record<string,unknown>)=>
      renderToStaticMarkup(React.createElement(component as never,props))};
  } finally { fs.unlinkSync(tmp); }
}

test("the tiers shown are the pricing's own ordinals and amounts, the badge only on the founding places",()=>{
  assert.deepEqual(tiersOf(launchPricing),[
    {from:1,through:10,minimumMinor:2500,badge:true},
    {from:11,through:50,minimumMinor:5000,badge:false},
    {from:51,through:null,minimumMinor:10000,badge:false},
  ]);
  // Each tier is what checkout would quote for its first entry.
  for(const tier of tiersOf(launchPricing))
    assert.equal(quoteEntry(launchPricing,tier.from-1,1).minimumMinor,tier.minimumMinor);
});

test("the Founding Ten seats light up only for confirmed entries, and the count is the open places",async()=>{
  const {FoundingHall,html}=await showcase();
  const markup:string=html(FoundingHall,{places:{limit:10,taken:3,open:7},openLabel:cs.foundingOpen,note:cs.foundingHall,locale:"cs"});
  assert.equal(markup.match(/<li /g)?.length,10);
  assert.equal(markup.match(/class="taken"/g)?.length,3);
  assert.match(markup,/<strong dir="ltr">7<span> \/ 10<\/span><\/strong>/);
  assert.ok(markup.includes(cs.foundingOpen));
  const empty:string=html(FoundingHall,{places:{limit:10,taken:0,open:10},openLabel:en.foundingOpen,note:en.foundingHall,locale:"en"});
  assert.doesNotMatch(empty,/class="taken"/,"nothing lit before anyone has entered");
});

test("the tiers read in the visitor's language and money, from the pricing",async()=>{
  const {EntryTiers,html}=await showcase();
  const copy=(t:Messages)=>({title:t.tiersTitle,range:t.tierRange,open:t.tierOpen,from:t.tierFrom,badge:t.tierBadge,note:t.tierNote});
  // Currency formatting puts a no-break space between amount and sign.
  const czech:string=html(EntryTiers,{tiers:tiersOf(launchPricing),copy:copy(cs),locale:"cs"}).replace(/[  ]/g," ");
  for(const piece of ["1. až 10. firma","11. až 50. firma","Od 51. firmy","od 25 €","od 50 €","od 100 €",cs.tierBadge,cs.tierNote])
    assert.ok(czech.includes(piece),piece);
  assert.equal(czech.split(cs.tierBadge).length-1,1,"the badge goes with the founding tier only");
  const english:string=html(EntryTiers,{tiers:tiersOf(launchPricing),copy:copy(en),locale:"en"}).replace(/[  ]/g," ");
  for(const piece of ["Companies 1 to 10","From company 51","from €25"])assert.ok(english.includes(piece),piece);
});

test("the page names the sponsored board first, keeps the disclosure, and shows nothing it cannot read",()=>{
  const page=fs.readFileSync(path.join(root,"app/rankings/page.tsx"),"utf8");
  assert.ok(page.includes('<div className="page-kicker">{t.board}</div>'),"the board is named before the promise");
  assert.ok(page.includes("<SponsoredDisclosure/>"));
  assert.ok(page.includes("{places&&<FoundingHall"),"no founding count when it cannot be read");
  assert.ok(page.includes("{tiers&&<EntryTiers"),"no tiers when the pricing cannot be read");
  const component=fs.readFileSync(path.join(root,"components/rankings-showcase.tsx"),"utf8");
  assert.doesNotMatch(component,/fetch\(|localStorage|Math\.random|Date\.now/,"no invented or live-looking numbers");
});

test("the copy keeps the badge apart from position and never sells a result",()=>{
  for(const t of [en,cs] as Messages[])
    for(const key of ["rankHero","foundingHall","perk1Desc","perk5Desc","tierBadge","tierNote"] as const)
      assert.doesNotMatch(t[key],/!/,key);
  assert.match(en.foundingHall,/never the position/);
  assert.match(cs.foundingHall,/nikdy pozici/);
  assert.match(en.perk5Desc,/not to whoever pays most/);
  assert.match(cs.perk5Desc,/ne těm, kdo zaplatí nejvíc/);
});

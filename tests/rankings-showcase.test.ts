import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";
import esbuild from "esbuild";
import { campaignOpen, launchPricing, quoteEntry, tiersOf, type Pricing } from "../lib/preseason/rules.ts";
import { en, type Messages } from "../lib/i18n/en.ts";
import { cs } from "../lib/i18n/cs.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";

/**
 * The rankings page now says why a company would want a place on the board.
 * What it may say is pinned here: a Founding Ten seat goes dark only for a
 * confirmed entry, the tiers are the pricing's own numbers, the badge is never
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
    {from:11,through:100,minimumMinor:5000,badge:false},
    {from:101,through:null,minimumMinor:10000,badge:false},
  ]);
  // Each tier is what checkout would quote for its first entry.
  for(const tier of tiersOf(launchPricing))
    assert.equal(quoteEntry(launchPricing,tier.from-1,1).minimumMinor,tier.minimumMinor);
});

test("the price list and the Founding Ten panel show only while the campaign takes entries, by checkout's own window",()=>{
  const windowed:Pricing={...launchPricing,startsAt:1000,endsAt:2000};
  for(const now of [0,999,1000,1500,1999,2000,5000]){
    let quotes=true;
    try { quoteEntry(windowed,0,now); } catch { quotes=false; }
    assert.equal(campaignOpen(windowed,now),quotes,String(now));
  }
  assert.equal(campaignOpen(launchPricing,Date.now()),true,"the launch pricing is open");
  // Both readers on the page use it: no tiers and no open places for a closed campaign.
  const runtime=fs.readFileSync(path.join(root,"lib/preseason/runtime.ts"),"utf8");
  assert.equal(runtime.match(/campaignOpen\(pricing,Date\.now\(\)\)/g)?.length,2);
});

test("every price shown is checkout's own, ordinal by ordinal, and the badge never reaches an entry past the limit",()=>{
  const configs:Pricing[]=[
    launchPricing,
    {...launchPricing,tiers:[{id:"all",throughOrdinal:null,minimumMinor:2500}]},
    {...launchPricing,foundingBadgeLimit:10,tiers:[{id:"a",throughOrdinal:5,minimumMinor:2550},{id:"b",throughOrdinal:50,minimumMinor:5000},{id:"c",throughOrdinal:null,minimumMinor:9999}]},
    {...launchPricing,foundingBadgeLimit:5},
    {...launchPricing,foundingBadgeLimit:0},
    {...launchPricing,foundingBadgeLimit:50},
  ];
  for(const config of configs){
    const tiers=tiersOf(config);
    for(let ordinal=1;ordinal<=120;ordinal++){
      const tier=tiers.find(row=>ordinal>=row.from&&(row.through===null||ordinal<=row.through))!;
      assert.equal(tier.minimumMinor,quoteEntry(config,ordinal-1,1).minimumMinor,`ordinal ${ordinal}`);
      if(tier.badge)assert.ok(ordinal<=config.foundingBadgeLimit,`no badge promised to entry ${ordinal} at limit ${config.foundingBadgeLimit}`);
    }
  }
  assert.deepEqual(tiersOf(configs[1]).map(row=>row.badge),[false],"an open-ended single tier never promises the badge");
  assert.deepEqual(tiersOf(configs[2]).map(row=>row.badge),[true,false,false],"a tier that runs past the limit carries no badge");
  assert.deepEqual(tiersOf(configs[3]).map(row=>row.badge),[false,false,false],"a limit inside the first tier promises nothing");
  assert.deepEqual(tiersOf(configs[4]).map(row=>row.badge),[false,false,false]);
  assert.deepEqual(tiersOf(configs[5]).map(row=>row.badge),[true,false,false],"only a tier wholly within the limit carries the badge (early founders now run to 100)");
});

test("a Founding Ten seat goes dark only for a confirmed entry, and the count is the open places",async()=>{
  const {FoundingHall,html}=await showcase();
  const markup:string=html(FoundingHall,{places:{limit:10,taken:3,open:7},openLabel:cs.foundingOpen,note:cs.foundingHall,locale:"cs"});
  assert.equal(markup.match(/<li /g)?.length,10);
  assert.equal(markup.match(/class="taken"/g)?.length,3);
  assert.match(markup,/<strong dir="ltr">7<span> \/ 10<\/span><\/strong>/);
  assert.ok(markup.includes(cs.foundingOpen));
  const empty:string=html(FoundingHall,{places:{limit:10,taken:0,open:10},openLabel:en.foundingOpen,note:en.foundingHall,locale:"en"});
  assert.doesNotMatch(empty,/class="taken"/,"no seat dark before anyone has entered");
  // The panel and its copy speak of ten places: any other limit, or a count
  // the shared meter cannot draw, gets no panel at all.
  for(const places of [{limit:0,taken:0,open:0},{limit:12,taken:2,open:10},{limit:5,taken:1,open:4},{limit:10,taken:11,open:0}])
    assert.equal(html(FoundingHall,{places,openLabel:en.foundingOpen,note:en.foundingHall,locale:"en"}),"",JSON.stringify(places));
});

test("the tiers read in the visitor's language and money, from the pricing",async()=>{
  const {EntryTiers,html}=await showcase();
  const copy=(t:Messages)=>({title:t.tiersTitle,range:t.tierRange,open:t.tierOpen,from:t.tierFrom,badge:t.tierBadge,note:t.tierNote});
  // Currency formatting puts a no-break space between amount and sign.
  const czech:string=html(EntryTiers,{tiers:tiersOf(launchPricing),copy:copy(cs),locale:"cs"}).replace(/[  ]/g," ");
  for(const piece of ["1. až 10. firma","11. až 100. firma","Od 101. firmy","od 25 €","od 50 €","od 100 €",cs.tierBadge,cs.tierNote])
    assert.ok(czech.includes(piece),piece);
  assert.equal(czech.split(cs.tierBadge).length-1,1,"the badge goes with the founding tier only");
  const english:string=html(EntryTiers,{tiers:tiersOf(launchPricing),copy:copy(en),locale:"en"}).replace(/[  ]/g," ");
  for(const piece of ["Companies 1 to 10","From company 101","from €25"])assert.ok(english.includes(piece),piece);
  // A minimum that is not a whole euro keeps its cents.
  const cents:string=html(EntryTiers,{tiers:[{from:1,through:null,minimumMinor:2550,badge:false}],copy:copy(cs),locale:"cs"}).replace(/[  ]/g," ");
  assert.ok(cents.includes("od 25,50 €"),cents);
});

test("the page names the sponsored board first, keeps the disclosure, and shows nothing it cannot read",()=>{
  const page=fs.readFileSync(path.join(root,"app/rankings/page.tsx"),"utf8");
  assert.ok(page.includes('<h1><span className="page-kicker">{t.board}</span>'),"the board is named before the promise, inside the heading");
  assert.ok(page.includes("{t.disclosureLead}"),"the page owns what it sells up front");
  assert.match(page,/<div className="rank-board">\s*\{\(filters\.country\|\|filters\.sector\)&&/,"a filter's notice stays with the board");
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

test("in every language the promises claim only what ships, and the price list says a minimum buys entry, not a position",()=>{
  for(const [locale,t] of Object.entries(catalogs)){
    // The board shows names, not logos, until approved logos render there.
    assert.doesNotMatch(t.perk1Desc,/logo|логотип|شعار|लोगो|লোগো|标志|ロゴ|로고/i,`${locale}.perk1Desc`);
    for(const key of ["rankHero","foundingHall","perk1","perk1Desc","perk3","perk5Desc","perk6Desc","tierBadge","tierNote"] as const)
      assert.doesNotMatch(t[key],/!/,`${locale}.${key}`);
  }
  // "First at home" is about entering first, never about ranking first.
  assert.doesNotMatch(catalogs.ja.perk3,/一番/);
  assert.doesNotMatch(catalogs.zh.perk3,/第一/);
  assert.doesNotMatch(catalogs.vi.perk3,/Đứng đầu/);
  assert.match(en.tierNote,/buys entry, not a position/);
  assert.match(cs.tierNote,/vstup, ne pozici/);
});

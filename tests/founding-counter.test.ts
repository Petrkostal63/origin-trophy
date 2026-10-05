import { test } from "node:test";
import assert from "node:assert/strict";
import { foundingCounter, emptyBoardAction, emptyClaimLabel, type FoundingPlacesData } from "../lib/founding-counter.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { locales } from "../lib/i18n/locales.ts";
import { launchPricing } from "../lib/preseason/rules.ts";

const tiers=launchPricing.tiers.map(({throughOrdinal,minimumMinor})=>({throughOrdinal,minimumMinor}));
const places=(taken:number,limit=10):FoundingPlacesData=>({limit,taken,open:limit-taken,tiers});

test("an unreadable count shows no counter at all",()=>{
  assert.equal(foundingCounter(null,catalogs.cs,"cs"),null);
  assert.equal(foundingCounter(undefined,catalogs.en,"en"),null);
});
test("inconsistent or invalid data is hidden rather than guessed",()=>{
  const bad:FoundingPlacesData[]=[
    {...places(3),open:9},{...places(3),taken:11,open:-1},{...places(3),limit:0,open:0},
    {...places(3),taken:1.5,open:8.5},{...places(3),tiers:[]},
    // the first tier is not the Founding Ten tier being counted
    {...places(3),tiers:[{throughOrdinal:50,minimumMinor:2500}]},
    {...places(3),tiers:[{throughOrdinal:10,minimumMinor:0}]},
    {...places(3),tiers:[{throughOrdinal:10,minimumMinor:2500},{throughOrdinal:50,minimumMinor:-1}]},
  ];
  for(const value of bad)assert.equal(foundingCounter(value,catalogs.en,"en"),null,JSON.stringify(value));
});
test("open places name the Founding Ten price and the next tier, from tier config",()=>{
  assert.equal(foundingCounter(places(3),catalogs.cs,"cs")?.text,"Zbývá 7 z 10 míst za 25 EUR. Dál 50 EUR.");
  assert.equal(foundingCounter(places(3),catalogs.en,"en")?.text,"7 of 10 places left at EUR 25. Next: EUR 50.");
  assert.equal(foundingCounter(places(0),catalogs.en,"en")?.soldOut,false);
  // a re-priced campaign changes the text; nothing is hard-coded in the copy
  const repriced={...places(9),tiers:[{throughOrdinal:10,minimumMinor:3000},{throughOrdinal:null,minimumMinor:7500}]};
  assert.equal(foundingCounter(repriced,catalogs.en,"en")?.text,"1 of 10 places left at EUR 30. Next: EUR 75.");
});
test("a tier-less tail leaves out the next price instead of inventing one",()=>{
  const only={...places(2),tiers:[{throughOrdinal:10,minimumMinor:2500}]};
  assert.equal(foundingCounter(only,catalogs.en,"en")?.text,"8 of 10 places left at EUR 25.");
});
test("sold out says so and names the new price, without a count for later tiers",()=>{
  assert.equal(foundingCounter(places(10),catalogs.cs,"cs")?.text,"Founding Ten je obsazená. Nově 50 EUR.");
  assert.equal(foundingCounter(places(10),catalogs.en,"en")?.text,"Founding Ten is full. Now EUR 50.");
  assert.equal(foundingCounter(places(10),catalogs.en,"en")?.soldOut,true);
});
test("the rule that a place counts only after confirmed payment is always stated",()=>{
  assert.equal(foundingCounter(places(3),catalogs.cs,"cs")?.rule,"Místo se počítá po potvrzené platbě.");
  assert.equal(foundingCounter(places(10),catalogs.en,"en")?.rule,"A place counts once payment is confirmed.");
});
test("every locale renders the counter with all placeholders filled",()=>{
  for(const [locale] of locales)for(const taken of [0,4,10]) {
    const counter=foundingCounter(places(taken),catalogs[locale],locale);
    assert.ok(counter,locale);
    assert.doesNotMatch(counter.text+counter.rule,/[{}]/,locale);
    assert.equal(counter.soldOut,taken===10,locale);
  }
});
test("the empty board offers an account until payments open, and a price only afterwards",()=>{
  assert.deepEqual(emptyBoardAction({paymentsOpen:false,entryMinor:2500,signedIn:false}),{kind:"register"});
  assert.deepEqual(emptyBoardAction({paymentsOpen:false,entryMinor:2500,signedIn:true}),{kind:"claim"});
  assert.deepEqual(emptyBoardAction({paymentsOpen:true,entryMinor:2500,signedIn:false}),{kind:"claim-priced",minor:2500});
  assert.deepEqual(emptyBoardAction({paymentsOpen:true,entryMinor:null,signedIn:false}),{kind:"claim"});
  assert.equal(emptyClaimLabel(catalogs.cs.emptyClaim,2500,"cs"),"Obsadit 1. místo od 25 EUR");
});
test("payments are not open while the platform still lists missing payment pieces",async()=>{
  const {paymentsOpen}=await import("../lib/preseason/payments-open.ts");
  assert.equal(paymentsOpen,false);
});
test("new marketing keys keep the same placeholders in every locale",()=>{
  for(const key of ["foundingLeft","foundingThen","foundingNow","emptyClaim"] as const) {
    const wanted=(catalogs.en[key].match(/\{\w+\}/g)??[]).sort().join();
    for(const [locale] of locales)assert.equal((catalogs[locale][key].match(/\{\w+\}/g)??[]).sort().join(),wanted,locale+"/"+key);
  }
});
test("the home hero keeps one primary action and no gambling-style scarcity",()=>{
  for(const [locale] of locales)for(const key of ["claim","seeBoard","homeLede"] as const)
    assert.doesNotMatch(catalogs[locale][key],/[!¡！]/,locale+"/"+key);
});

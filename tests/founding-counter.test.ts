import { test } from "node:test";
import assert from "node:assert/strict";
import { foundingCounter, foundingTitle, entryDoorCopy, emptyBoardAction, emptyClaimLabel, type FoundingPlacesData } from "../lib/founding-counter.ts";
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
  assert.equal(foundingCounter(places(3),catalogs.cs,"cs",true)?.text,"Zbývá 7 z 10 míst za 25 EUR. Další: 50 EUR.");
  assert.equal(foundingCounter(places(3),catalogs.en,"en",true)?.text,"7 of 10 places left at EUR 25. Next: EUR 50.");
  assert.equal(foundingCounter(places(0),catalogs.en,"en",true)?.soldOut,false);
  // a re-priced campaign changes the text; nothing is hard-coded in the copy
  const repriced={...places(9),tiers:[{throughOrdinal:10,minimumMinor:3000},{throughOrdinal:null,minimumMinor:7500}]};
  assert.equal(foundingCounter(repriced,catalogs.en,"en",true)?.text,"1 of 10 places left at EUR 30. Next: EUR 75.");
});
test("a tier-less tail leaves out the next price instead of inventing one",()=>{
  const only={...places(2),tiers:[{throughOrdinal:10,minimumMinor:2500}]};
  assert.equal(foundingCounter(only,catalogs.en,"en",true)?.text,"8 of 10 places left at EUR 25.");
});
test("sold out says so and names the new price, without a count for later tiers",()=>{
  assert.equal(foundingCounter(places(10),catalogs.cs,"cs",true)?.text,"Founding Ten je obsazená. Nově 50 EUR.");
  assert.equal(foundingCounter(places(10),catalogs.en,"en",true)?.text,"Founding Ten is full. Now EUR 50.");
  assert.equal(foundingCounter(places(10),catalogs.en,"en",true)?.soldOut,true);
});
test("the rule that a place counts only after confirmed payment is always stated",()=>{
  assert.equal(foundingCounter(places(3),catalogs.cs,"cs")?.rule,"Místo se počítá po potvrzené platbě.");
  assert.equal(foundingCounter(places(10),catalogs.en,"en")?.rule,"A place counts once payment is confirmed.");
});
test("every locale renders the counter with all placeholders filled",()=>{
  for(const [locale] of locales)for(const taken of [0,4,10])for(const open of [true,false]) {
    const counter=foundingCounter(places(taken),catalogs[locale],locale,open);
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
  for(const key of ["foundingLeft","foundingThen","foundingNow","emptyClaim","foundingSoon","foundingTitle","foundingTitleShort","foundingTitleSoon","foundingTitleBare","chooseBusinessDesc","chooseBusinessDescSoon"] as const) {
    const wanted=(catalogs.en[key].match(/\{\w+\}/g)??[]).sort().join();
    for(const [locale] of locales)assert.equal((catalogs[locale][key].match(/\{\w+\}/g)??[]).sort().join(),wanted,locale+"/"+key);
  }
});
test("the home hero keeps one primary action and no gambling-style scarcity",()=>{
  for(const [locale] of locales)for(const key of ["claim","seeBoard","homeLede"] as const)
    assert.doesNotMatch(catalogs[locale][key],/[!¡！]/,locale+"/"+key);
});

const closed=false,open=true;
const noPrice=/\d+\s*(EUR|€)|EUR\s*\d+/;
test("while payments are closed the counter shows the real count and no scarcity or price",()=>{
  assert.equal(foundingCounter(places(0),catalogs.cs,"cs",closed)?.text,"Founding Ten: zatím obsazeno 0 z 10. Otevíráme brzy.");
  assert.equal(foundingCounter(places(0),catalogs.en,"en",closed)?.text,"Founding Ten: 0 of 10 taken so far. Opening soon.");
  assert.equal(foundingCounter(places(3),catalogs.en,"en",closed)?.text,"Founding Ten: 3 of 10 taken so far. Opening soon.");
  assert.equal(foundingCounter(places(0),catalogs.cs,"cs",closed)?.rule,"Místo se počítá po potvrzené platbě.");
  assert.equal(foundingCounter(null,catalogs.en,"en",closed),null);
  for(const [locale] of locales) {
    const text=foundingCounter(places(3),catalogs[locale],locale,closed)?.text??"";
    assert.doesNotMatch(text,noPrice,locale);
    assert.ok(text.includes(new Intl.NumberFormat(locale).format(3)),locale);
    assert.ok(!text.includes(new Intl.NumberFormat(locale).format(7)),locale+": no places-left figure");
  }
});
test("the founding title takes its prices from the tier config",()=>{
  assert.equal(foundingTitle(places(0),catalogs.cs,"cs",open),"Prvních 10 firem od 25 EUR. Pak 50, pak 100.");
  assert.equal(foundingTitle(places(0),catalogs.en,"en",open),"The first 10 companies from EUR 25. Then 50, then 100.");
  assert.equal(foundingTitle(places(0),catalogs.cs,"cs",closed),"Prvních 10 firem za plánovaných 25 EUR. Pak cena roste.");
  assert.equal(foundingTitle(places(0),catalogs.en,"en",closed),"The first 10 companies at a planned EUR 25. Then the price rises.");
  const repriced={...places(0),tiers:[{throughOrdinal:10,minimumMinor:3000},{throughOrdinal:100,minimumMinor:10000},{throughOrdinal:null,minimumMinor:10000}]};
  assert.equal(foundingTitle(repriced,catalogs.en,"en",open),"The first 10 companies from EUR 30. Then 100, then 100.");
  assert.equal(foundingTitle(repriced,catalogs.en,"en",closed),"The first 10 companies at a planned EUR 30. Then the price rises.");
});
test("the title degrades gracefully with fewer or more tiers, or no data",()=>{
  const two={...places(0),tiers:[{throughOrdinal:10,minimumMinor:2500},{throughOrdinal:null,minimumMinor:5000}]};
  const four={...places(0),tiers:[...tiers,{throughOrdinal:null,minimumMinor:20000}]};
  const one={...places(0),tiers:[{throughOrdinal:10,minimumMinor:2500}]};
  for(const value of [two,four,one])
    assert.equal(foundingTitle(value,catalogs.en,"en",open),"The first 10 companies from EUR 25. Then the price rises.");
  assert.equal(foundingTitle(null,catalogs.en,"en",open),"The first 10 companies. Then the price rises.");
  assert.equal(foundingTitle(null,catalogs.cs,"cs",closed),"Prvních 10 firem. Pak cena roste.");
  assert.equal(foundingTitle({...places(0),tiers:[]},catalogs.en,"en",open),"The first 10 companies. Then the price rises.");
});
test("every locale fills every placeholder of the title and door copy, open or closed",()=>{
  for(const [locale] of locales)for(const state of [open,closed])for(const data of [places(2),null,{...places(2),tiers:[tiers[0],tiers[1]]}]) {
    const title=foundingTitle(data,catalogs[locale],locale,state);
    const doors=entryDoorCopy(data,catalogs[locale],locale,state);
    assert.doesNotMatch(title+doors.businessDesc+doors.personDesc,/[{}]/,locale);
  }
});
test("while payments are closed the prices read as plans, not offers",()=>{
  assert.equal(entryDoorCopy(places(0),catalogs.cs,"cs",closed).businessDesc,"Obsaď místo na žebříčku firem. Plánovaný vstup od 25 EUR.");
  assert.equal(entryDoorCopy(places(0),catalogs.en,"en",closed).businessDesc,"Take a place on the company board. Planned entry from EUR 25.");
  assert.equal(entryDoorCopy(places(0),catalogs.cs,"cs",open).businessDesc,"Obsaď místo na žebříčku firem. Od 25 EUR.");
  assert.equal(entryDoorCopy(places(0),catalogs.en,"en",open).businessDesc,"Take a place on the company board. From EUR 25.");
  assert.equal(entryDoorCopy(null,catalogs.en,"en",open).businessDesc,"Take a place on the company board.");
  // never a bare "from" price while closed, in any language
  for(const [locale] of locales) {
    const closedDoors=entryDoorCopy(places(0),catalogs[locale],locale,closed);
    assert.equal(closedDoors.businessDesc,fillSoon(locale));
    const title=foundingTitle(places(0),catalogs[locale],locale,closed);
    assert.ok(!title.includes("50")&&!title.includes("100"),locale+": no later tier prices while closed: "+title);
  }
});
const fillSoon=(locale:string)=>catalogs[locale as keyof typeof catalogs].chooseBusinessDescSoon.replace("{first}",new Intl.NumberFormat(locale).format(25));
test("the People door never shows a price, open or closed",()=>{
  for(const [locale] of locales)for(const state of [open,closed]) {
    const {personDesc}=entryDoorCopy(places(0),catalogs[locale],locale,state);
    assert.doesNotMatch(personDesc,/\d/,locale);
    assert.doesNotMatch(personDesc,/EUR|€/,locale);
  }
  assert.equal(catalogs.cs.choosePersonDesc,"Vlastní žebříček, oddělený od firem.");
  assert.equal(catalogs.en.choosePersonDesc,"Your own board, separate from companies.");
});
test("the claim button carries no podium or achievement wording",()=>{
  assert.equal(catalogs.cs.claim,"Získat své místo");
  assert.equal(catalogs.en.claim,"Claim your place");
  for(const [locale] of locales)assert.doesNotMatch(catalogs[locale].claim,/podi|pódi|podest|подиум|пьедестал|п’єдестал|奖台|表彰台|시상대|kürsü|bục|मंच|মঞ্চ|منصة|Podest/i,locale);
});
test("the home page gates the dot meter on the same validated counter and the open payments state",async()=>{
  const {readFileSync}=await import("node:fs");
  const page=readFileSync("app/page.tsx","utf8");
  assert.match(page,/\{places&&counter&&paymentsOpen&&<p className="founding-places"/);
  assert.match(page,/foundingTitle\(places,t,locale\)/);
});

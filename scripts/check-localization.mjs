// HTTP integration checks (not browser/visual QA). Run against an existing preview.
import assert from "node:assert/strict";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { locales } from "../lib/i18n/locales.ts";
const origin=process.argv[2]??"http://localhost:5174";
const escape=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#x27;");
const pages=[["/","titleA"],["/join","closed"],["/rankings","board"],["/countries","countriesDesc"],["/sectors","sectorsDesc"],["/games","gamesTitle"],["/policies/terms","termsText"],["/policies/privacy","privacyText"],["/policies/commercial","disclosure"],["/policies/preseason","prices"],["/policies/refunds","refundsText"],["/policies/verification","verificationText"]];
const jobs=locales.flatMap(([locale])=>pages.map(([path,key])=>({locale,path,key})));
let completed=0;
async function check(){
  while(jobs.length){
    const {locale,path,key}=jobs.shift();
    const response=await fetch(new URL(path,origin),{headers:{"Accept-Language":locale}});
    assert.equal(response.status,200,locale+path);
    const html=await response.text();
    assert.ok(html.includes(`<html lang="${locale}" dir="${locale==="ar"?"rtl":"ltr"}"`),locale+path+" language");
    assert.ok(html.includes(escape(catalogs[locale][key])),locale+path+" translation");
    if(path==="/")assert.ok(html.includes("brand-intro brand-intro-sequence"),"Intro must exist in server HTML");
    completed++;
  }
}
await Promise.all(Array.from({length:4},check));
const override=await fetch(new URL("/join",origin),{headers:{Cookie:"ot-language=cs","Accept-Language":"ja"}});
assert.ok((await override.text()).includes(escape(catalogs.cs.closed)),"Saved language overrides browser preference");
console.log(`Passed ${completed} localized page requests and cookie override.`);

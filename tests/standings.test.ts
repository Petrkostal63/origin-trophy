import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { missingCountry, sectorKey, standings, standingsResult, surroundings } from "../lib/preseason/standings.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";
import type { BoardRow } from "../lib/preseason/rules.ts";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=(file:string)=>fs.readFileSync(path.join(root,file),"utf8");
const row=(rank:number,id:string,country:string,sector:string,supportMinor:number):BoardRow=>({
  id,slug:id,name:`Company ${id}`,country,sector,summary:"",website:null,verification:"verified",rankingEligible:true,rank,supportMinor,attainedAt:rank,
});
const board=[
  row(1,"a","CZ","Steel",90_00), row(2,"b","DE","Glass",80_00), row(3,"c","CZ","Glass",50_00),
  row(4,"d","DE","Steel",45_00), row(5,"e","CZ","Steel",10_00), row(6,"f","PL","Wood",10_00),
];

test("the board by country: confirmed support decides the order, the best-placed company leads",()=>{
  const countries=standings(board,company=>company.country);
  assert.deepEqual(countries.map(item=>[item.key,item.count,item.supportMinor,item.leader.id]),
    [["CZ",3,150_00,"a"],["DE",2,125_00,"b"],["PL",1,10_00,"f"]]);
  // Equal support: the group whose leader stands higher comes first.
  const tied=standings([row(1,"x","AT","Wood",10_00),row(2,"y","SK","Wood",10_00)],company=>company.country);
  assert.deepEqual(tied.map(item=>item.key),["AT","SK"]);
  // The order of the input does not matter, and nothing is invented.
  assert.deepEqual(standings([...board].reverse(),company=>company.sector).map(item=>item.key),["Steel","Glass","Wood"]);
  assert.deepEqual(standings([],company=>company.country),[]);
});

test("a company's surroundings: its place in country and sector, its neighbours and the gap above",()=>{
  const c=surroundings(board,board[2]);
  assert.equal(c.countryPlace,2); assert.equal(c.countryCount,3);
  assert.equal(c.sectorPlace,2); assert.equal(c.sectorCount,2);
  assert.equal(c.above?.id,"b"); assert.equal(c.below?.id,"d");
  assert.equal(c.gapMinor,30_00);
  const first=surroundings(board,board[0]);
  assert.equal(first.above,null); assert.equal(first.gapMinor,null); assert.equal(first.below?.id,"b");
  const last=surroundings(board,board[5]);
  assert.equal(last.below,null); assert.equal(last.gapMinor,0,"a tie shows no difference, never a negative one");
});


test("countries and sectors read the board through the standings, and invite honestly when a place is empty",()=>{
  const countries=read("app/countries/page.tsx"), sectors=read("app/sectors/page.tsx");
  assert.match(countries,/standingsResult\(board\.rows,row=>row\.country\)/);
  assert.match(sectors,/standingsResult\(board\.rows,row=>sectorKey\(row\.sector\),row=>row\.sector\.trim\(\)\)/);
  assert.match(read("app/rankings/page.tsx"),/sectorKey\(c\.sector\)===sectorKey\(filters\.sector\)/,"the board's filter matches the grouping");
  assert.match(countries,/regionName\(code,locale\)\?\?code/,"countries are named in the visitor's language");
  assert.match(countries,/t\.countryEmpty\.replace\("\{country\}",missing\)/);
  for(const page of [countries,sectors])assert.match(page,/!readable\?<SponsoredBoard/);
  for(const [locale,t] of Object.entries(catalogs)){
    for(const key of ["leads","yourCountry","countryEmpty","noCountries","noSectors","countryPosition","sectorPosition","placeAbove","placeBelow","supportGap","supportTie"] as const)
      assert.ok(t[key]?.trim(),`${locale}.${key}`);
    assert.ok(t.countryEmpty.includes("{country}"),`${locale}: the country is named`);
  }
  assert.equal(catalogs.cs.countryEmpty,"{country} zatím na žebříčku nemá žádnou firmu. První firma odtud, která se na žebříček dostane, povede svou zemi.");
  // Applying does not put anybody on the board: the copy says "listed", never "join".
  assert.doesNotMatch(catalogs.en.countryEmpty+catalogs.en.noSectors,/join/i);
});

test("one sector written three ways is one group, shown as most of its companies wrote it",()=>{
  assert.equal(sectorKey("  Steel  Works "),"steel works");
  assert.equal(sectorKey("Ste\u0301el"),sectorKey("Stéel"),"composed and decomposed accents are one key");
  const rows=[row(1,"a","CZ","Steel",50_00),row(2,"b","CZ","steel",40_00),row(3,"c","DE"," Steel ",30_00),row(4,"d","DE","Wood",20_00)];
  const sectors=standings(rows,company=>sectorKey(company.sector),company=>company.sector.trim());
  assert.deepEqual(sectors.map(item=>[item.key,item.label,item.count,item.supportMinor,item.leader.id]),
    [["steel","Steel",3,120_00,"a"],["wood","Wood",1,20_00,"d"]]);
  // A company that typed its sector in lower case still learns its real place in it.
  const place=surroundings(rows,rows[1]);
  assert.equal(place.sectorPlace,2); assert.equal(place.sectorCount,3);
});

test("the countries page names the visitor's country only when it has no company on the board",()=>{
  const items=standings(board,company=>company.country);
  assert.equal(missingCountry(items,"SK"),"SK");
  assert.equal(missingCountry(items,"CZ"),null,"a country on the board is not called empty");
  assert.equal(missingCountry(items,null),null,"no readable country, nothing said");
  assert.equal(missingCountry([],"CZ"),"CZ");
});

test("a tie is explained by the tie-break, never shown as a difference of nothing; the list keeps its semantics",()=>{
  const profile=read("app/companies/[slug]/page.tsx");
  assert.match(profile,/around\.gapMinor===0\?<small>\{t\.supportTie\}<\/small>/);
  assert.match(catalogs.en.supportTie,/reached it first/);
  assert.match(read("components/standings-view.tsx"),/<ol className="standings-list" role="list">/);
});


test("unsafe group totals fail closed instead of rounding different amounts into a false tie",()=>{
  // Both per-company values are exact safe integers; each aggregate is not.
  const lower=BigInt("9007199254740992"),higher=BigInt("9007199254740993");
  const rows=[row(1,"low-a","CZ","Lower",4503599627370496),row(2,"high-a","DE","Higher",4503599627370496),
    row(3,"low-b","CZ","Lower",4503599627370496),row(4,"high-b","DE","Higher",4503599627370497)];
  assert.equal(BigInt(rows[0].supportMinor)+BigInt(rows[2].supportMinor),lower);
  assert.equal(BigInt(rows[1].supportMinor)+BigInt(rows[3].supportMinor),higher);
  assert.throws(()=>standings(rows,row=>row.country),/cannot be represented exactly/);
  assert.deepEqual(standingsResult(rows,row=>row.country),{state:"unavailable",items:[]});
  assert.deepEqual(standingsResult(rows,row=>sectorKey(row.sector)),{state:"unavailable",items:[]});
  const exact=[row(1,"large","CZ","Exact",Number.MAX_SAFE_INTEGER-1),row(2,"one","CZ","Exact",1)];
  assert.equal(standings(exact,row=>row.country)[0].supportMinor,Number.MAX_SAFE_INTEGER);
});

test("the standings boundary rejects invalid units without swallowing unrelated failures",()=>{
  for(const support of [-1,0.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])
    assert.deepEqual(standingsResult([row(1,"bad","CZ","Steel",support)],row=>row.country),{state:"unavailable",items:[]});
  const databaseFailure=new Error("unrelated lookup failure");
  assert.throws(()=>standingsResult(board,()=>{throw databaseFailure;}),error=>error===databaseFailure);
  assert.deepEqual(standingsResult([],row=>row.country),{state:"ready",items:[]});
});

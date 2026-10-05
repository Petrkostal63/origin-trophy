import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { standings, surroundings } from "../lib/preseason/standings.ts";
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
  assert.match(countries,/standings\(board\.rows,row=>row\.country\)/);
  assert.match(sectors,/standings\(board\.rows,row=>row\.sector\)/);
  assert.match(countries,/regionName\(code,locale\)\?\?code/,"countries are named in the visitor's language");
  assert.match(countries,/t\.countryEmpty\.replace\("\{country\}",missing\)/);
  for(const page of [countries,sectors])assert.match(page,/board\.state==="unavailable"\?<SponsoredBoard/);
  for(const [locale,t] of Object.entries(catalogs)){
    for(const key of ["leads","yourCountry","countryEmpty","noCountries","noSectors","countryPosition","sectorPosition","placeAbove","placeBelow","supportGap"] as const)
      assert.ok(t[key]?.trim(),`${locale}.${key}`);
    assert.ok(t.countryEmpty.includes("{country}"),`${locale}: the country is named`);
  }
  assert.equal(catalogs.cs.countryEmpty,"{country} zatím na žebříčku nemá žádnou firmu. První, která se zapojí, povede svou zemi.");
});

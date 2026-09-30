import test from "node:test";
import assert from "node:assert/strict";
import { applyRankingFilters } from "../lib/preseason/ranking-filters.ts";
import type { BoardRow } from "../lib/preseason/rules.ts";
import { locales } from "../lib/i18n/locales.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";

const row=(id:string,rank:number,country:string,sector:string):BoardRow=>({
  id,slug:id,name:id,country,sector,summary:"",website:null,
  verification:"verified",rankingEligible:true,
  rank,supportMinor:(100-rank)*100,attainedAt:rank,
});

const board=[
  row("alpha",1,"CZ","Technology"),
  row("beta",2,"DE","Technology"),
  row("gamma",3,"CZ","Manufacturing"),
];

test("filters select canonical board rows without renumbering world rank",()=>{
  const result=applyRankingFilters(board,{country:"cz"});
  assert.equal(result.country,"CZ");
  assert.deepEqual(result.rows.map(entry=>[entry.id,entry.rank]),[
    ["alpha",1],["gamma",3],
  ]);
  assert.equal(result.noMatches,false);
});

test("country and sector filters compose without inventing a local position",()=>{
  const result=applyRankingFilters(board,{country:"CZ",sector:"Manufacturing"});
  assert.deepEqual(result.rows.map(entry=>[entry.id,entry.rank]),[["gamma",3]]);
});

test("a valid filter with no result is distinct from an empty global ranking",()=>{
  const noMatch=applyRankingFilters(board,{country:"FR"});
  assert.equal(noMatch.active,true);
  assert.equal(noMatch.rows.length,0);
  assert.equal(noMatch.noMatches,true);

  const globallyEmpty=applyRankingFilters([],{country:"FR"});
  assert.equal(globallyEmpty.active,true);
  assert.equal(globallyEmpty.rows.length,0);
  assert.equal(globallyEmpty.noMatches,false);
});

test("malformed filter input is ignored rather than changing ranking semantics",()=>{
  for(const input of [
    {country:"Czech Republic"},
    {country:"C"},
    {country:"X".repeat(81)},
    {sector:" ".repeat(4)},
  ]){
    const result=applyRankingFilters(board,input);
    assert.equal(result.active,false,JSON.stringify(input));
    assert.deepEqual(result.rows,board,JSON.stringify(input));
  }
});

test("repeated query params use one deterministic value",()=>{
  const result=applyRankingFilters(board,{
    country:["DE","CZ"],
    sector:["Technology","Manufacturing"],
  });
  assert.equal(result.country,"DE");
  assert.equal(result.sector,"Technology");
  assert.deepEqual(result.rows.map(entry=>entry.id),["beta"]);
});

test("every supported locale explains a filtered-empty Business Ranking",()=>{
  assert.equal(locales.length,20);
  for(const [locale] of locales){
    const message=catalogs[locale].noMatches;
    assert.ok(message.trim().length>10,locale);
    assert.match(message,/Business/,locale);
  }
});

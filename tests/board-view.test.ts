import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { cleanQuery, matchesQuery, pageNumber, pageOfRank, paginate, seatNames, PAGE_SIZE, MAX_QUERY } from "../lib/rankings/view.ts";
import { boardToolsCopy } from "../lib/i18n/board-tools.ts";
import { locales } from "../lib/i18n/locales.ts";

const rows=Array.from({length:123},(_,i)=>({id:`c${i+1}`,rank:i+1,name:`Company ${i+1}`,slug:`company-${i+1}`}));

test("the board is shown in pages of fifty, and a page number cannot leave the board",()=>{
  assert.equal(PAGE_SIZE,50);
  const first=paginate(rows,undefined);
  assert.deepEqual([first.page,first.pages,first.total,first.rows.length,first.rows[0].rank],[1,3,123,50,1]);
  const last=paginate(rows,"3");
  assert.deepEqual([last.rows.length,last.rows[0].rank,last.rows.at(-1)!.rank],[23,101,123]);
  for(const bad of ["0","-4","abc","","1e9","99"])assert.ok(paginate(rows,bad).page>=1&&paginate(rows,bad).page<=3,bad);
  assert.equal(pageNumber("99",3),3);
  assert.equal(pageNumber("x",3),1);
  assert.equal(paginate([],"5").page,1,"an empty board is one empty page");
});

test("a company's own row is found on the page its rank is on",()=>{
  assert.equal(pageOfRank(1),1);
  assert.equal(pageOfRank(50),1);
  assert.equal(pageOfRank(51),2);
  assert.equal(pageOfRank(123),3);
});

test("the search finds names regardless of case and accents, and keeps board ranks",()=>{
  assert.ok(matchesQuery("Kovárna Novák","kovarna"));
  assert.ok(matchesQuery("ČESKÁ SPOŘITELNA","česká"));
  assert.ok(matchesQuery("Anything",""),"no search matches everything");
  assert.ok(!matchesQuery("Acme","zeta"));
  const found=paginate(rows.filter(row=>matchesQuery(row.name,"company 12")),undefined);
  assert.deepEqual(found.rows.map(row=>row.rank),[12,120,121,122,123]);
  assert.equal(cleanQuery("  a   b  "),"a b");
  assert.equal(cleanQuery("x".repeat(500)).length,MAX_QUERY);
  assert.equal(cleanQuery(undefined),"");
});

test("a Founding Ten seat is named only for a holder the public board shows",()=>{
  const names=seatNames([{ordinal:2,companyId:"c2"},{ordinal:1,companyId:"c1"},{ordinal:3,companyId:"refunded"}],rows);
  assert.deepEqual(names,[{name:"Company 1",slug:"company-1"},{name:"Company 2",slug:"company-2"},null]);
});

test("the search and pages speak every language, with their placeholders",()=>{
  for(const [code] of locales) {
    const copy=boardToolsCopy(code);
    assert.ok(copy.none.includes("{q}"),code);
    assert.ok(copy.pageOf.includes("{n}")&&copy.pageOf.includes("{m}"),code);
    assert.ok(copy.yours.includes("{n}")&&copy.results.includes("{n}"),code);
  }
});

test("the board page searches, pages, marks the own row and shows approved logos only",()=>{
  const page=fs.readFileSync(new URL("../app/rankings/page.tsx",import.meta.url),"utf8");
  assert.match(page,/readPublicLogosFor\(rows\.map\(c=>c\.id\)\)/,"logos only for the rows on this page");
  assert.match(page,/podium=\{firstPage\}/,"the podium stands on the first, unsearched page");
  assert.match(page,/holders=\{seats\}/);
  const board=fs.readFileSync(new URL("../components/sponsored-board.tsx",import.meta.url),"utf8");
  assert.match(board,/data-own=\{c\.id===ownId\?"":undefined\}/);
  assert.match(board,/<BoardLogo logo=\{logos\[c\.id\]\}/);
});

test("the amount to pass the company above is one cent over the difference, and only for the next rank",async()=>{
  const {passGap}=await import("../lib/rankings/view.ts");
  assert.equal(passGap({rank:1,supportMinor:5000},{rank:2,supportMinor:2500}),2501);
  assert.equal(passGap({rank:1,supportMinor:2500},{rank:2,supportMinor:2500}),1,"a tie is lost to the earlier total, so one cent more");
  assert.equal(passGap(null,{rank:1,supportMinor:9000}),null,"#1 has nobody to pass");
  assert.equal(passGap({rank:3,supportMinor:9000},{rank:5,supportMinor:100}),null,"not across a gap in the shown rows");
});

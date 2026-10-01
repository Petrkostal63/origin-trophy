import {test} from "node:test";
import assert from "node:assert/strict";
import {foundingMeter} from "../lib/founding-meter.ts";

test("ordinary founding counts retain one light per place",()=>{
  assert.deepEqual(foundingMeter(10,3),[true,true,true,false,false,false,false,false,false,false]);
});
test("large configured capacity cannot allocate an unbounded decoration or crash the homepage",()=>{
  const value=foundingMeter(2**32,2**31);
  assert.equal(value.length,40);assert.equal(value.filter(Boolean).length,20);
  assert.equal(foundingMeter(Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER).filter(Boolean).length,40);
});
test("invalid display inputs are omitted instead of fabricating confirmed places",()=>{
  for(const [limit,taken] of [[0,0],[-1,0],[Infinity,0],[NaN,0],[10,-1],[10,11],[10,1.5]])
    assert.deepEqual(foundingMeter(limit,taken),[]);
});

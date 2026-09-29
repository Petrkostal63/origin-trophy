import {test} from "node:test";
import assert from "node:assert/strict";
import {arrivalFrame,ARRIVAL_DURATION_MS,POPULATION_ESTIMATE} from "../lib/arrival-timeline.ts";
test("birth, population hold and artistic descent are distinct; population is never relabelled as users",()=>{
  assert.deepEqual(arrivalFrame(0),{phase:"birth",value:POPULATION_ESTIMATE});
  assert.deepEqual(arrivalFrame(2200),{phase:"population",value:POPULATION_ESTIMATE});
  assert.deepEqual(arrivalFrame(2999),{phase:"population",value:POPULATION_ESTIMATE});
  assert.equal(arrivalFrame(3200).phase,"countdown");
  let last=POPULATION_ESTIMATE;
  for(let elapsed=3000;elapsed<ARRIVAL_DURATION_MS;elapsed+=25){
    const {value}=arrivalFrame(elapsed);assert.ok(value<=last&&value>=2);assert.ok(Number.isInteger(value));last=value;
  }
});
test("the reveal reaches exactly one once, stays there, and has a safe bounded starting state",()=>{
  for(const time of [ARRIVAL_DURATION_MS,ARRIVAL_DURATION_MS+1,1e9])assert.deepEqual(arrivalFrame(time),{phase:"landed",value:1});
  for(const time of [-1,NaN,Infinity])assert.deepEqual(arrivalFrame(time),arrivalFrame(0));
});

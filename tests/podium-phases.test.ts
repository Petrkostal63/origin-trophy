import { test } from "node:test";
import assert from "node:assert/strict";
import { FINAL_FRAME, podiumFrame, podiumPlaces, scrollProgress } from "../lib/podium/phases.ts";

test("blocks rise second, first, third and finish before the labels",()=>{
  const early=podiumFrame(.2);
  assert.ok(early.rise[2]>early.rise[1]&&early.rise[1]>early.rise[3]);
  const risen=podiumFrame(.55);
  assert.deepEqual([risen.rise[1],risen.rise[2],risen.rise[3]],[1,1,1]);
  assert.equal(risen.labels,0);
});

test("the start is dark and the final frame is fully composed",()=>{
  const start=podiumFrame(0);
  assert.deepEqual([start.rise[1],start.rise[2],start.rise[3],start.labels,start.action],[0,0,0,0,0]);
  assert.deepEqual([FINAL_FRAME.labels,FINAL_FRAME.action,FINAL_FRAME.sweep],[1,1,1]);
});

test("scroll progress clamps and handles a section no taller than the screen",()=>{
  assert.equal(scrollProgress(100,3000,800),0);
  assert.equal(scrollProgress(-1100,3000,800),.5);
  assert.equal(scrollProgress(-9000,3000,800),1);
  assert.equal(scrollProgress(0,500,800),1);
});

test("missing places stay empty, never filled by another company",()=>{
  const places=podiumPlaces([{rank:1,name:"A"}]);
  assert.deepEqual(places.map(p=>[p.rank,p.row?.name??null]),[[2,null],[1,"A"],[3,null]]);
});

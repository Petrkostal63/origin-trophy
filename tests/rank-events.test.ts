import { test } from "node:test";
import assert from "node:assert/strict";
import { rankEvents, type RankState } from "../lib/preseason/rank-events.ts";

const state=(entries:[string,number|null,number|null][])=>new Map<string,RankState>(entries.map(([id,rank,best])=>[id,{rank,best}]));
const ranks=(entries:[string,number][])=>new Map(entries);
const kinds=(events:ReturnType<typeof rankEvents>)=>events.map(e=>`${e.kind}:${e.participantId}`).sort();

test("nothing changed writes nothing, so a replay is a no-op",()=>{
  assert.deepEqual(rankEvents(state([["a",1,1],["b",2,2]]),ranks([["a",1],["b",2]])),[]);
});

test("the first company on an empty board is number one, on the podium and at its best",()=>{
  assert.deepEqual(kinds(rankEvents(new Map(),ranks([["a",1]]))),
    ["entered_top_10:a","entered_top_3:a","highest_rank_reached:a","new_number_one:a","podium_changed:a","rank_changed:a"]);
});

test("a company passing the leader: new number one, overtaken leader, podium order changed",()=>{
  const events=rankEvents(state([["a",1,1],["b",2,2]]),ranks([["b",1],["a",2]]));
  assert.deepEqual(kinds(events),
    ["highest_rank_reached:b","new_number_one:b","participant_overtaken:a","podium_changed:b","rank_changed:a","rank_changed:b"]);
  assert.deepEqual(events.find(e=>e.kind==="new_number_one")!.payload,{previous:"a"});
  assert.deepEqual(events.find(e=>e.kind==="participant_overtaken")!.payload,{by:"b",rank:2});
});

test("a refund that removes a company: it leaves the board and the podium, the others move up",()=>{
  const events=rankEvents(state([["a",1,1],["b",2,2],["c",3,3],["d",4,4]]),ranks([["b",1],["c",2],["d",3]]));
  assert.ok(kinds(events).includes("left_top_3:a"));
  assert.ok(kinds(events).includes("left_top_10:a"));
  assert.ok(kinds(events).includes("entered_top_3:d"));
  assert.deepEqual(events.find(e=>e.participantId==="a"&&e.kind==="rank_changed")!.payload,{from:1,to:null});
  // Moving up because someone left is not overtaking anyone.
  assert.ok(!kinds(events).some(k=>k.startsWith("participant_overtaken")));
});

test("returning to an earlier best rank is not a new highest rank",()=>{
  const events=rankEvents(state([["a",3,1],["b",1,1]]),ranks([["a",2],["b",1]]));
  assert.ok(!kinds(events).includes("highest_rank_reached:a"));
});

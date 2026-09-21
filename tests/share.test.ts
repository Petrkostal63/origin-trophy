import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { sponsoredShareCard } from "../lib/preseason/share.ts";
test("share card escapes untrusted names, discloses paid ranking and renders at social dimensions",async()=>{
 const card=sponsoredShareCard({id:"x",slug:"x",name:'<script>alert("x")</script>',country:"CZ",sector:"Tech & Industry",summary:"",website:null,verification:"verified",rankingEligible:true,rank:1,supportMinor:2500,attainedAt:1});
 assert.ok(!card.includes("<script>"));assert.ok(card.includes("&lt;script&gt;"));assert.ok(card.includes("Paid visibility."));
 const metadata=await sharp(Buffer.from(card)).metadata();
 assert.equal(metadata.width,1200);assert.equal(metadata.height,630);
});

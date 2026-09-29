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

test("premium card keeps real rank/support, contains no remote assets and scales cleanly to 4K",async()=>{
 const card=sponsoredShareCard({id:"x",slug:"x",name:"Regression fixture",country:"CZ",sector:'<Tech & "Industry">',summary:"",website:null,verification:"verified",rankingEligible:true,rank:17,supportMinor:2501,attainedAt:1});
 assert.match(card,/>#17</);assert.match(card,/€25\.01/);assert.match(card,/&lt;Tech &amp; &quot;Industry&quot;&gt;/);
 assert.doesNotMatch(card,/<image|<foreignObject|<script|href=|Genesis|#001|\$19/);
 const png=await sharp(Buffer.from(card)).resize(3840,2016).png().toBuffer();
 const metadata=await sharp(png).metadata();assert.equal(metadata.width,3840);assert.equal(metadata.height,2016);
});

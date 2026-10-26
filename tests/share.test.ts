import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { sponsoredShareCard, shareMomentLabel } from "../lib/preseason/share.ts";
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

test("a milestone card names the founding seat or the new #1, and stays a sponsored card",()=>{
  const row={id:"x",slug:"x",name:"Acme",country:"CZ",sector:"Tech",summary:"",website:null,verification:"verified" as const,rankingEligible:true,rank:1,supportMinor:2500,attainedAt:1};
  const founding=sponsoredShareCard(row,{kind:"founding",ordinal:3,limit:10});
  assert.match(founding,/FOUNDING COMPANY NO\. 3 OF 10/);
  assert.match(founding,/SPONSORED \/ COMMERCIAL/);
  assert.match(founding,/Not an independent quality or competitive ranking/);
  assert.match(sponsoredShareCard(row,{kind:"leader"}),/NEW SPONSORED #1/);
  assert.doesNotMatch(sponsoredShareCard(row),/FOUNDING|NEW SPONSORED/,"no milestone unless the caller has one");
  assert.equal(shareMomentLabel({kind:"leader"}),"NEW SPONSORED #1");
});

test("the podium card shows only real rows, in order, as a sponsored card",async()=>{
  const {podiumShareCard}=await import("../lib/preseason/share.ts");
  const row=(rank:number,name:string)=>({id:name,slug:name,name,country:"DE",sector:"Tech",summary:"",website:null,verification:"verified" as const,rankingEligible:true,rank,supportMinor:1000*(5-rank),attainedAt:1});
  assert.equal(podiumShareCard([]),null,"no board, no card");
  const card=podiumShareCard([row(1,"Alpha"),row(2,"<Beta>"),row(3,"Gamma"),row(4,"Delta")])!;
  assert.match(card,/#1 Alpha, #2 &lt;Beta&gt;, #3 Gamma/);
  assert.doesNotMatch(card,/Delta/);
  assert.match(card,/SPONSORED \/ COMMERCIAL/);
});

test("a country or sector milestone names it, upper-cased and bounded",()=>{
  assert.equal(shareMomentLabel({kind:"country",name:"Germany"}),"#1 IN GERMANY");
  assert.equal(shareMomentLabel({kind:"sector",name:"Manufacturing & <Industry>"}),"#1 IN MANUFACTURING & <INDUSTRY>");
  const row={id:"x",slug:"x",name:"Acme",country:"DE",sector:"Tech",summary:"",website:null,verification:"verified" as const,rankingEligible:true,rank:4,supportMinor:2500,attainedAt:1};
  assert.match(sponsoredShareCard(row,{kind:"sector",name:"<b>"}),/#1 IN &lt;B&gt;/,"escaped in the SVG");
});

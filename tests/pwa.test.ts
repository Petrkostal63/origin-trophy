import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp from "sharp";
test("manifest uses branded icons; every maskable foreground pixel stays inside safe circle",async()=>{
  const manifest=JSON.parse(readFileSync("public/manifest.webmanifest","utf8"));
  assert.equal(manifest.name,"Origin Trophy");assert.equal(manifest.display,"standalone");
  for(const icon of manifest.icons) {
    const {data,info}=await sharp("public"+icon.src).removeAlpha().raw().toBuffer({resolveWithObject:true});
    const size=Number(icon.sizes.split("x")[0]);assert.equal(info.width,size);assert.equal(info.height,size);
    let foreground=0;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
      const offset=(y*size+x)*info.channels;
      if(data[offset]>80) {foreground++;if(icon.purpose==="maskable")assert.ok(Math.hypot(x-size/2,y-size/2)<=size*.4,"OT mark exceeds mask safe zone");}
    }
    assert.ok(foreground>size,"Icon contains visible master artwork");
  }
});

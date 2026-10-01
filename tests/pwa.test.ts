import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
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
test("the browser tab gets the orbit mark drawn for its size, and an .ico for browsers without SVG icons",async()=>{
  const layout=readFileSync("app/layout.tsx","utf8");
  assert.ok(layout.includes('{url:"/brand/ot-favicon.svg",type:"image/svg+xml"}'),"the tab's SVG drawing is declared");
  // Without a size on the .ico, some browsers would take it over the SVG; an
  // unsized "shortcut icon" would bring that back.
  assert.ok(layout.includes('{url:"/favicon.ico",sizes:"32x32"}'),"the .ico is declared with its size");
  assert.ok(!layout.includes("shortcut:"),"no unsized shortcut icon");
  assert.ok(!existsSync("public/favicon.svg"),"no template icon is left beside the mark");
  const ico=readFileSync("public/favicon.ico");
  assert.equal(ico.readUInt16LE(0),0);assert.equal(ico.readUInt16LE(2),1,"an icon file");
  const sizes:number[]=[];
  for(let index=0;index<ico.readUInt16LE(4);index++) {
    const entry=6+16*index, size=ico[entry], start=ico.readUInt32LE(entry+12);
    const {data,info}=await sharp(ico.subarray(start,start+ico.readUInt32LE(entry+8))).removeAlpha().raw().toBuffer({resolveWithObject:true});
    assert.equal(info.width,size);assert.equal(info.height,size);
    // The gold spans most of the tile: a favicon is never masked, so it does
    // not shrink into the app icon's safe circle, where 16 px left it a speck.
    let left=size, right=-1;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
      const offset=(y*size+x)*info.channels;
      if(data[offset]>110&&data[offset]>data[offset+2]+25) {left=Math.min(left,x);right=Math.max(right,x);}
    }
    assert.ok(right-left+1>=size*.75,`the ${size} px mark spans ${right-left+1} px`);
    sizes.push(size);
  }
  assert.deepEqual(sizes,[16,32,48]);
  const worker=readFileSync("public/sw.js","utf8");
  for(const icon of ["/brand/ot-favicon.svg","/favicon.ico"])assert.ok(worker.includes(`"${icon}"`),`${icon} is in the icon cache`);
});

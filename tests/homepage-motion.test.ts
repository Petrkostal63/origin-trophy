import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

/**
 * The homepage moves: the world's borders pulse and a light crosses them, the
 * podium's first place glows, and the entry button catches the light. Two
 * things keep that honest and pinned here.
 *
 * Every one of those animations is off for a visitor who asks for reduced
 * motion. And the light on the map can only ever be ambience: its mask is the
 * map's own borders, all of them, so it cannot single out a country the way a
 * fake "somebody just joined from..." marker would.
 */
const css=readFileSync("app/globals.css","utf8").replace(/\r\n/g,"\n");
const MOTION=["world-borders","world-borders-light","empty-podium-light","empty-podium-seat-first",
  "empty-podium-top-first","hero-entry::after"];

/** Where the `prefers-reduced-motion: no-preference` blocks start and end. */
function noPreferenceBlocks():[number,number][] {
  const blocks:[number,number][]=[];
  const opener=/@media\s*\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)\s*\{/g;
  for(const match of css.matchAll(opener)) {
    let depth=1, index=match.index!+match[0].length;
    for(;depth>0&&index<css.length;index++) {
      if(css[index]==="{")depth++;
      else if(css[index]==="}")depth--;
    }
    blocks.push([match.index!,index]);
  }
  return blocks;
}

/** Every rule whose selector names `name`, with where it starts. */
function rulesFor(name:string):{at:number;selector:string;body:string}[] {
  const escaped=name.replace(/[.*+?^${}()|[\]\\:]/g,"\\$&");
  const pattern=new RegExp(`([^{}]*\\.${escaped}(?![\\w-])[^{}]*)\\{([^{}]*)\\}`,"g");
  return [...css.matchAll(pattern)].map(match=>({at:match.index!,selector:match[1].trim(),body:match[2]}));
}

test("every homepage animation is off for a visitor who asks for reduced motion",()=>{
  const blocks=noPreferenceBlocks();
  assert.ok(blocks.length>=1,"the motion lives in a no-preference block");
  const inside=(at:number)=>blocks.some(([start,end])=>at>start&&at<end);
  for(const name of MOTION) {
    const animated=rulesFor(name).filter(rule=>/(^|;|\s)animation\s*:/.test(rule.body));
    // Not vacuous: each piece of motion really is animated somewhere...
    assert.ok(animated.length>0,`${name} should be animated`);
    // ...and only where the visitor has not asked for less motion.
    for(const rule of animated)assert.ok(inside(rule.at),`${rule.selector} animates outside no-preference`);
  }
});

test("the light on the map is masked by the map's own borders, all of them",()=>{
  const map=readFileSync("public/brand/world-map.svg","utf8");
  const borders=readFileSync("public/brand/world-borders.svg","utf8");
  const paths=(svg:string)=>[...svg.matchAll(/ d="([^"]+)"/g)].map(match=>match[1]);
  assert.equal(paths(map).length,176);
  assert.deepEqual(paths(borders),paths(map),"the same borders, not a selection of countries");
  const source=(svg:string)=>/source SHA256 ([0-9a-f]{64})/.exec(svg)?.[1];
  assert.equal(source(borders),source(map),"from the same Natural Earth input");
  assert.match(borders,/<g fill="none" stroke="#fff"/,"stroke only");
  // The generator writes both, so regenerating one cannot leave the other behind.
  assert.match(readFileSync("scripts/generate-world-map.mjs","utf8"),/write\("world-borders\.svg"/);
});

test("the borders file is only ever a mask, and the light is one element",()=>{
  const uses=[...css.matchAll(/([\w-]+)\s*:\s*url\("\/brand\/world-borders\.svg"\)/g)].map(match=>match[1]);
  assert.deepEqual(uses.sort(),["-webkit-mask","mask"]);
  for(const dir of ["app","components"]) {
    for(const file of readdirSync(dir,{recursive:true}) as string[]) {
      if(!/\.(tsx?|css)$/.test(file)||file.endsWith("globals.css"))continue;
      assert.doesNotMatch(readFileSync(`${dir}/${file}`,"utf8"),/world-borders\.svg/,`${dir}/${file}`);
    }
  }
  const page=readFileSync("app/page.tsx","utf8");
  assert.equal(page.match(/world-borders-light/g)?.length,1);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COUNTRY_CENTERS, MAP_HEIGHT, MAP_WIDTH, mapPoint } from "../lib/country-centers.ts";

/**
 * The name preview's pin sits over the visitor's country on the site's own
 * world map. This holds every point on that map's land - read from the very
 * file the page draws - or, for a small state the 1:110m shapes leave out,
 * within 2.5° of land, so no pin can ever stand in open sea or off the map.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const svg=fs.readFileSync(path.join(root,"public/brand/world-map.svg"),"utf8");
type Ring=[number,number][];
const features:Ring[][]=[...svg.matchAll(/<path d="([^"]+)"/g)].map(([,d])=>
  d.split("Z").filter(Boolean).map(ring=>ring.replace(/^M/,"").split("L").map(pair=>pair.split(",").map(Number) as [number,number])));

function inside(ring:Ring,x:number,y:number) {
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,yi]=ring[i], [xj,yj]=ring[j];
    if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;
  }
  return hit;
}
function distance(ring:Ring,x:number,y:number) {
  let best=Infinity;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,ay]=ring[j], [bx,by]=ring[i];
    const length=(bx-ax)**2+(by-ay)**2;
    const t=length?Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(y-ay)*(by-ay))/length)):0;
    best=Math.min(best,Math.hypot(x-(ax+t*(bx-ax)),y-(ay+t*(by-ay))));
  }
  return best;
}
const onLand=(x:number,y:number)=>features.some(rings=>rings.filter(ring=>inside(ring,x,y)).length%2===1);
const toLand=(x:number,y:number)=>Math.min(...features.flat().map(ring=>distance(ring,x,y)));

test("the map file is the equirectangular world the pins are placed on",()=>{
  assert.match(svg,new RegExp(`viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}"`));
  assert.match(svg,/equirectangular; Antarctica omitted/);
  assert.ok(features.length>150,"the country shapes are read");
});

/** The only states the 1:110m map leaves out, whose pins may stand just off its land. */
const OFF_THE_MAP=["BH","MO","MT"];

test("every country's pin stands on land, or within 2.5 degrees of it for a state the map's scale leaves out",()=>{
  const far:string[]=[], offLand:string[]=[];
  for(const code of Object.keys(COUNTRY_CENTERS)){
    const point=mapPoint(code)!;
    const x=point.x/100*MAP_WIDTH, y=point.y/100*MAP_HEIGHT;
    assert.ok(x>=0&&x<=MAP_WIDTH&&y>=0&&y<=MAP_HEIGHT,`${code} is on the map`);
    // 3 map units to a degree.
    if(!onLand(x,y)){ offLand.push(code); if(toLand(x,y)>7.5)far.push(code); }
  }
  assert.deepEqual(far,[]);
  assert.deepEqual(offLand.sort(),OFF_THE_MAP,"every other country's pin is on its land");
});

test("a country the table does not know, or no country at all, gets no pin",()=>{
  assert.equal(mapPoint(null),null);
  assert.equal(mapPoint("ZZ"),null);
  assert.deepEqual(mapPoint("cz"),mapPoint("CZ"),"codes are read in either case");
  // Prague's country, roughly where the map draws it.
  const cz=mapPoint("CZ")!;
  assert.ok(Math.abs(cz.x-54.3)<1&&Math.abs(cz.y-26.8)<1,JSON.stringify(cz));
});

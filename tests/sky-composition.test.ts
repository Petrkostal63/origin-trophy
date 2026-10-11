import test from "node:test";
import assert from "node:assert/strict";
import { skyAt } from "../lib/sky/ephemeris.ts";
import {
  angleBetween, composeView, EARTH_RADIUS, framedView, MOON_DISPLAY_DISTANCE, MOON_RADIUS, overflow,
} from "../lib/sky/composition.ts";
import type { Vec3 } from "../lib/sky/ephemeris.ts";

/**
 * The one rule the camera follows - frame the Moon beside the Earth - must hold
 * on every day of a lunation and on every screen shape, because the sky decides
 * where the Moon is and the visitor decides the screen.
 */

const DEG=Math.PI/180;
const sub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const screens=[
  {name:"desktop",halfFov:19*DEG},
  // A portrait phone: 19 deg vertically becomes about 9 deg across.
  {name:"phone",halfFov:Math.atan(Math.tan(19*DEG)*0.46)},
];
// Every other day through a whole lunation, new Moon to new Moon.
const days=Array.from({length:16},(_,i)=>Date.parse("2024-04-08T18:00:00Z")+i*2*86_400_000);

test("the Moon is never hidden behind the Earth",()=>{
  for(const screen of screens)for(const ms of days) {
    const sky=skyAt(ms), view=framedView(sky.moon.direction,sky.sun.direction,screen.halfFov);
    const toEarth=sub([0,0,0],view.position);
    const moonAt:Vec3=[sky.moon.direction[0]*MOON_DISPLAY_DISTANCE,sky.moon.direction[1]*MOON_DISPLAY_DISTANCE,sky.moon.direction[2]*MOON_DISPLAY_DISTANCE];
    const toMoon=sub(moonAt,view.position);
    const clear=angleBetween(toEarth,toMoon)
      -Math.asin(EARTH_RADIUS/Math.hypot(...toEarth))-Math.asin(MOON_RADIUS/Math.hypot(...toMoon));
    assert.ok(clear>0,`${screen.name}, ${new Date(ms).toISOString().slice(0,10)}: the Moon overlaps the Earth by ${(-clear/DEG).toFixed(2)} deg`);
  }
});

test("the Earth and the Moon both fit on the screen, whatever its shape",()=>{
  for(const screen of screens)for(const ms of days) {
    const sky=skyAt(ms), view=framedView(sky.moon.direction,sky.sun.direction,screen.halfFov);
    const spill=overflow(view,sky.moon.direction,screen.halfFov);
    assert.ok(spill<=0,`${screen.name}, ${new Date(ms).toISOString().slice(0,10)}: ${(spill/DEG).toFixed(2)} deg outside the frame`);
  }
});

test("a narrow screen pulls the camera back instead of cropping",()=>{
  const sky=skyAt(Date.parse("2026-09-30T06:30:00Z"));
  const wide=framedView(sky.moon.direction,sky.sun.direction,screens[0].halfFov);
  const narrow=framedView(sky.moon.direction,sky.sun.direction,screens[1].halfFov);
  assert.ok(narrow.distance>wide.distance,`phone ${narrow.distance.toFixed(2)} should be farther than desktop ${wide.distance.toFixed(2)}`);
  assert.ok(wide.distance>=4.6,"never closer than the nearest framing");
});

test("north is up, and the camera turns towards the terminator",()=>{
  for(const ms of days) {
    const sky=skyAt(ms), view=framedView(sky.moon.direction,sky.sun.direction,screens[0].halfFov);
    const aim=sub(view.target,view.position), len=Math.hypot(...aim);
    const d=(view.up[0]*aim[0]+view.up[1]*aim[1]+view.up[2]*aim[2])/len;
    assert.ok(Math.abs(d)<1e-9,"up is perpendicular to the line of sight");
    assert.ok(view.up[1]>0,"and points north");
    // Swinging off the line opposite the Moon is unavoidable - otherwise the
    // Earth hides it. What is chosen is the side: towards the night, so the
    // terminator is in view. The camera must end up no more sunlit than the
    // same swing the other way would leave it.
    const c=Math.hypot(...view.position), cam:Vec3=[view.position[0]/c,view.position[1]/c,view.position[2]/c];
    const axis:Vec3=[-sky.moon.direction[0],-sky.moon.direction[1],-sky.moon.direction[2]];
    const along=cam[0]*axis[0]+cam[1]*axis[1]+cam[2]*axis[2];
    const mirror:Vec3=[2*along*axis[0]-cam[0],2*along*axis[1]-cam[1],2*along*axis[2]-cam[2]];
    const sunward=(v:Vec3)=>v[0]*sky.sun.direction[0]+v[1]*sky.sun.direction[1]+v[2]*sky.sun.direction[2];
    assert.ok(sunward(cam)<=sunward(mirror)+1e-9,`${new Date(ms).toISOString().slice(0,10)}: swung into full daylight instead of towards the terminator`);
  }
});

test("on a tall screen the Moon stands above the Earth, and the Earth is larger for it",()=>{
  // Portrait phone: 19 deg of half field vertically, about 9 across.
  const vertical=19*DEG, across=Math.atan(Math.tan(vertical)*0.46);
  for(const ms of days) {
    const sky=skyAt(ms);
    const tall=framedView(sky.moon.direction,sky.sun.direction,vertical,4.6,across);
    const side=framedView(sky.moon.direction,sky.sun.direction,Math.min(vertical,across));
    const when=new Date(ms).toISOString().slice(0,10);
    // Above: the Earth-to-Moon offset points along the view's up.
    const moonAt:Vec3=[sky.moon.direction[0]*MOON_DISPLAY_DISTANCE,sky.moon.direction[1]*MOON_DISPLAY_DISTANCE,sky.moon.direction[2]*MOON_DISPLAY_DISTANCE];
    const offset=sub(moonAt,[0,0,0]);
    const aim=sub(tall.target,tall.position), a=Math.hypot(...aim);
    const along=(offset[0]*aim[0]+offset[1]*aim[1]+offset[2]*aim[2])/a;
    const onScreen:Vec3=[offset[0]-aim[0]/a*along,offset[1]-aim[1]/a*along,offset[2]-aim[2]/a*along];
    assert.ok(onScreen[0]*tall.up[0]+onScreen[1]*tall.up[1]+onScreen[2]*tall.up[2]>0,`${when}: the Moon is not above the Earth`);
    // Fits along the height, and the Earth fits across.
    assert.ok(overflow(tall,sky.moon.direction,vertical)<=0,`${when}: spills off the top or bottom`);
    assert.ok(Math.asin(EARTH_RADIUS/tall.distance)<=across,`${when}: the Earth is wider than the screen`);
    // And the point of it: the camera is closer, so the Earth is bigger.
    assert.ok(tall.distance<side.distance,`${when}: portrait ${tall.distance.toFixed(2)} is not closer than side by side ${side.distance.toFixed(2)}`);
  }
});

test("centred on a tall screen: the Earth in the middle, the Moon above it, seen from the same place",()=>{
  const vertical=19*DEG, across=Math.atan(Math.tan(vertical)*0.46);
  for(const ms of days) {
    const sky=skyAt(ms), when=new Date(ms).toISOString().slice(0,10);
    const view=framedView(sky.moon.direction,sky.sun.direction,vertical,4.6,across,true);
    const aim=sub(view.target,view.position), toEarth=sub([0,0,0],view.position);
    assert.ok(angleBetween(aim,toEarth)<1e-9,`${when}: the Earth is not in the middle`);
    const moonAt:Vec3=[sky.moon.direction[0]*MOON_DISPLAY_DISTANCE,sky.moon.direction[1]*MOON_DISPLAY_DISTANCE,sky.moon.direction[2]*MOON_DISPLAY_DISTANCE];
    const toMoon=sub(moonAt,view.position);
    const a=Math.hypot(...aim), along=(toMoon[0]*aim[0]+toMoon[1]*aim[1]+toMoon[2]*aim[2])/a;
    const onScreen:Vec3=[toMoon[0]-aim[0]/a*along,toMoon[1]-aim[1]/a*along,toMoon[2]-aim[2]/a*along];
    assert.ok(onScreen[0]*view.up[0]+onScreen[1]*view.up[1]+onScreen[2]*view.up[2]>0,`${when}: the Moon is not above the Earth`);
    assert.ok(overflow(view,sky.moon.direction,vertical)<=0,`${when}: the Moon spills off the top`);
    assert.ok(Math.asin(EARTH_RADIUS/view.distance)<=across,`${when}: the Earth is wider than the screen`);
    const clear=angleBetween(toEarth,toMoon)-Math.asin(EARTH_RADIUS/Math.hypot(...toEarth))-Math.asin(MOON_RADIUS/Math.hypot(...toMoon));
    assert.ok(clear>0,`${when}: the Moon overlaps the Earth`);
    // Only the aim moved: at the same distance the camera stands exactly where
    // the shared framing puts it, so the day side, the night side and every
    // direction in the picture are the same.
    const shared=composeView(sky.moon.direction,sky.sun.direction,view.distance,vertical,true,false);
    assert.ok(Math.hypot(...sub(shared.position,view.position))<1e-9,`${when}: centring moved the camera`);
  }
});

test("aimed at the Earth, the framing does not follow the Moon: the Earth keeps its place and size",()=>{
  // Beside copy the hero aims at the Earth (lib/sky/scene.ts), so the copy can
  // be measured clear of it once for every day.
  for(const halfFov of [19*DEG,17*DEG,15*DEG]){
    let distance:number|undefined;
    for(const day of days){
      const sky=skyAt(day);
      const view=framedView(sky.moon.direction,sky.sun.direction,halfFov,4.6,undefined,true);
      assert.ok(angleBetween(sub(view.target,view.position),sub([0,0,0],view.position))<1e-9,"aimed at the Earth");
      if(distance===undefined)distance=view.distance;
      else assert.ok(Math.abs(view.distance-distance)<1e-9,`the same distance on ${new Date(day).toISOString()}`);
    }
  }
});

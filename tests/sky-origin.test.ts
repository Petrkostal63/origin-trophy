import test from "node:test";
import assert from "node:assert/strict";
import { armAngle, GALAXY, galaxyLayout, ORIGIN, originState } from "../lib/sky/origin-timeline.ts";
import { ARRIVAL_DURATION_MS, arrivalApproach } from "../lib/arrival-timeline.ts";

test("the origin starts as a single point and ends as the real sky alone",()=>{
  const start=originState(0);
  assert.equal(start.burst,0,"nothing has left the singularity");
  assert.equal(start.flash,0,"and nothing has flashed");
  assert.equal(start.sky,0,"the real sky is not yet showing");
  assert.equal(start.bodies,false,"nor the Earth");
  assert.equal(start.visible,1);
  const end=originState(ORIGIN.diveEnd);
  assert.equal(end.visible,0,"the origin is gone after the dive");
  assert.equal(end.sky,1,"and the real sky is fully there");
  assert.equal(end.bodies,true);
  assert.deepEqual(originState(Infinity),{burst:1,settle:1,flash:0,streaks:0,dive:1,visible:0,sky:1,bodies:true});
  assert.deepEqual(originState(NaN),originState(Infinity),"a broken clock shows the real sky, not a frozen bang");
});

test("the flash peaks once and is gone before the galaxy has formed",()=>{
  assert.ok(originState(ORIGIN.flashPeak).flash>0.99);
  assert.ok(originState(ORIGIN.bang-0.01).flash===0,"no flash before the bang");
  assert.ok(originState(ORIGIN.settleEnd).flash<0.01,"no flash left by the time the galaxy stands");
  let last=Infinity;
  for(let t=ORIGIN.flashPeak;t<3;t+=0.05){const f=originState(t).flash;assert.ok(f<=last+1e-12,"it only fades");last=f;}
});

test("the hand-off to the real sky overlaps, so there is never an empty frame",()=>{
  // The sky must start fading in before the origin has faded out.
  for(let t=ORIGIN.realSky-0.3;t<=ORIGIN.diveEnd+0.05;t+=0.02) {
    const s=originState(t);
    assert.ok(s.visible>0.02||s.sky>0.9,`t=${t.toFixed(2)}: origin ${s.visible.toFixed(2)} and sky ${s.sky.toFixed(2)} both missing`);
  }
  assert.ok(ORIGIN.realSky<ORIGIN.diveEnd,"the Earth appears while the dive still fills the view");
});

test("the whole origin fits inside the arrival, and the approach to the Earth follows it",()=>{
  assert.ok(ORIGIN.diveEnd*1000<ARRIVAL_DURATION_MS,"the origin must finish before the arrival lands");
  // The camera does not start flying towards the Earth before the Earth exists.
  assert.equal(arrivalApproach(ORIGIN.realSky*1000-1),0);
  assert.ok(arrivalApproach(ORIGIN.realSky*1000+500)>0);
  assert.equal(arrivalApproach(ARRIVAL_DURATION_MS),1);
});

test("the galaxy is a spiral with real arms, the same on every visit",()=>{
  const n=20000, g=galaxyLayout(n);
  assert.equal(g.length,n*3);
  assert.deepEqual(galaxyLayout(500),galaxyLayout(500),"deterministic for a seed");
  assert.notDeepEqual(galaxyLayout(500,1),galaxyLayout(500,2),"and different for another");
  let inside=0, onArm=0, counted=0, core=0;
  // Within this angle of a spine, unwound, counts as on an arm: a quarter of
  // the gap between arms, so a uniform scatter would put a quarter there.
  const step=Math.PI*2/GALAXY.branches, near=step/8;
  for(let i=0;i<n;i++) {
    const x=g[i*3], y=g[i*3+1], z=g[i*3+2], r=Math.hypot(x,z);
    if(r<=1.3&&Math.abs(y)<0.3)inside++;
    if(Math.hypot(x,y,z)<0.2)core++;
    // Unwind the spiral: on an arm, the angle minus the winding lands near a branch.
    if(r>0.3&&r<0.9) {
      counted++;
      const unwound=Math.atan2(z,x)-armAngle(r);
      const rem=((unwound%step)+step)%step, d=Math.min(rem,step-rem);
      if(d<near)onArm++;
    }
  }
  assert.ok(inside/n>0.99,`${(inside/n*100).toFixed(1)}% inside the disc`);
  assert.ok(onArm/counted>0.5,`only ${(onArm/counted*100).toFixed(1)}% sit on an arm, against 25% for no arms at all`);
  // A bright bulge: the central fifth of the radius holds far more than its
  // 4% share of the disc's area.
  assert.ok(core/n>0.15,`only ${(core/n*100).toFixed(1)}% in the core`);
});

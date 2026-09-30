import test from "node:test";
import assert from "node:assert/strict";
import {
  equatorialVector, julianDate, mars, moon, separation, siderealTime, skyAt, sun,
} from "../lib/sky/ephemeris.ts";

/**
 * The sky is checked against events whose geometry is a matter of definition,
 * not against a table somebody could have copied wrongly. A solstice is when
 * the Sun stands over a tropic; an eclipse is when the Moon is in line with the
 * Sun; an opposition is when Mars is exactly across the sky from it. If the
 * formulas were wrong, these famous dates would stop lining up.
 */

const at=(iso:string)=>julianDate(Date.parse(iso));
const DEG=Math.PI/180;
const wrap180=(d:number)=>{const w=((d%360)+360)%360;return w>180?w-360:w;};
const near=(actual:number,expected:number,tolerance:number,what:string)=>
  assert.ok(Math.abs(actual-expected)<=tolerance,`${what}: ${actual.toFixed(3)} is not within ${tolerance} of ${expected}`);

test("the Sun stands over the tropics at the solstices and over the equator at the equinox",()=>{
  near(sun(at("2024-06-20T20:51:00Z")).subsolar.lat,23.436,0.05,"June solstice 2024");
  near(sun(at("2024-12-21T09:20:00Z")).subsolar.lat,-23.436,0.05,"December solstice 2024");
  near(sun(at("2025-03-20T09:01:00Z")).subsolar.lat,0,0.05,"March equinox 2025");
});

test("the Sun runs fast and slow through the year exactly as the equation of time says",()=>{
  // At noon UTC the Sun is over Greenwich only on average. In mid-February it
  // runs about fourteen minutes slow and has not arrived yet; in early November
  // it runs about sixteen minutes fast and has already gone west. Four minutes
  // of time is one degree of longitude.
  near(sun(at("2025-02-11T12:00:00Z")).subsolar.lon,14.2/4,0.5,"11 February, 12:00 UTC");
  near(sun(at("2025-11-03T12:00:00Z")).subsolar.lon,-16.4/4,0.5,"3 November, 12:00 UTC");
});

test("the Moon lines up with the Sun at a solar eclipse and opposite it at a lunar one",()=>{
  // Total solar eclipse of 8 April 2024, greatest eclipse. Geocentrically the
  // centres differ by a fraction of the Moon's parallax, so one degree is ample.
  const solar=at("2024-04-08T18:17:00Z");
  assert.ok(separation(moon(solar),{lon:sun(solar).lon})<1,"the Moon must cover the Sun");
  assert.ok(moon(solar).illumination<0.02,"and show no lit face");

  // Total lunar eclipse of 8 November 2022: the Moon in the Earth's shadow.
  const lunar=at("2022-11-08T10:59:00Z");
  assert.ok(separation(moon(lunar),{lon:sun(lunar).lon+Math.PI})<1,"the Moon must be opposite the Sun");
  assert.ok(moon(lunar).illumination>0.98,"and be full");
});

test("the Moon waxes, fills and wanes on the dates of its real phases",()=>{
  const quarter=moon(at("2024-04-15T19:13:00Z"));
  near(quarter.illumination,0.5,0.06,"first quarter, 15 April 2024");
  assert.equal(quarter.waxing,true,"a first quarter is waxing");
  assert.ok(moon(at("2024-04-23T23:49:00Z")).illumination>0.98,"full Moon, 23 April 2024");
  const last=moon(at("2024-05-01T11:27:00Z"));
  near(last.illumination,0.5,0.06,"last quarter, 1 May 2024");
  assert.equal(last.waxing,false,"a last quarter is waning");
});

test("the Moon never leaves its real distance range",()=>{
  for(let day=0;day<400;day+=3) {
    const d=moon(at("2025-01-01T00:00:00Z")+day).distanceKm;
    assert.ok(d>355_000&&d<408_000,`day ${day}: ${Math.round(d)} km is outside perigee-apogee`);
  }
});

test("Mars stands exactly across the sky from the Sun at its oppositions",()=>{
  // Tight on purpose. Without precession these came out 0.28, 0.32 and 0.34
  // degrees short - a bias growing with the year, which is how it was found.
  for(const iso of ["2020-10-13T23:20:00Z","2022-12-08T05:41:00Z","2025-01-16T02:32:00Z"]) {
    const jd=at(iso);
    near(wrap180((mars(jd).lon-sun(jd).lon)/DEG-180),0,0.15,`opposition ${iso.slice(0,10)}`);
  }
});

test("Mars is near at opposition and far beyond the Sun at conjunction",()=>{
  // Closest approach of 2020, 6 October: 0.415 AU, about 62 million km.
  near(mars(at("2020-10-06T14:18:00Z")).distanceAu,0.415,0.012,"closest approach 2020");
  // Solar conjunction, 8 October 2021: behind the Sun, more than 2.5 AU away.
  const behind=at("2021-10-08T12:00:00Z");
  assert.ok(mars(behind).distanceAu>2.5,"Mars must be on the far side of the Sun");
  near(wrap180((mars(behind).lon-sun(behind).lon)/DEG),0,1.5,"conjunction 2021");
});

test("the scene frame puts the lit half of the Earth exactly where it is daytime",()=>{
  // This is the chain the renderer relies on: a point on the ground, turned by
  // the sidereal time, must face the Sun when the Sun is overhead there. If any
  // axis or sign were wrong, the planet would be lit on its night side.
  for(const iso of ["2024-06-20T20:51:00Z","2025-02-11T12:00:00Z","2026-09-30T06:30:00Z"]) {
    const sky=skyAt(Date.parse(iso));
    const {lat,lon}=sky.sun.subsolar;
    const la=lat*DEG, lo=lon*DEG, g=sky.siderealTime;
    // Earth-fixed normal (longitude increasing towards -Z, matching the sphere's
    // texture), then turned about +Y by the sidereal time as the mesh will be.
    const [ex,ey,ez]=[Math.cos(la)*Math.cos(lo),Math.sin(la),-Math.cos(la)*Math.sin(lo)];
    const turned=[ex*Math.cos(g)+ez*Math.sin(g),ey,-ex*Math.sin(g)+ez*Math.cos(g)];
    const dot=turned[0]*sky.sun.direction[0]+turned[1]*sky.sun.direction[1]+turned[2]*sky.sun.direction[2];
    assert.ok(dot>0.99999,`${iso}: the subsolar point faces away from the Sun (cos = ${dot})`);
  }
});

test("directions are unit vectors in the agreed frame",()=>{
  const close=(a:readonly number[],b:number[])=>a.every((v,i)=>Math.abs(v-b[i])<1e-12);
  assert.ok(close(equatorialVector(0,0),[1,0,0]),"the vernal equinox is +X");
  assert.ok(close(equatorialVector(0,Math.PI/2),[Math.cos(Math.PI/2),1,0]),"the celestial pole is +Y");
  assert.ok(close(equatorialVector(Math.PI/2,0),[Math.cos(Math.PI/2),0,-1]),"6h of right ascension is -Z");
  const sky=skyAt(Date.parse("2026-09-30T06:30:00Z"));
  for(const body of [sky.sun,sky.moon,sky.mars])
    near(Math.hypot(...body.direction),1,1e-12,"length");
  near(siderealTime(2451545.0)/DEG,280.46061837,1e-9,"sidereal time at J2000.0");
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { blackBodyRGB, decodeStars, temperatureFromBV } from "../lib/sky/stars.ts";
import { galacticFromScene, milkyWayUV } from "../lib/sky/galactic.ts";
import { equatorialVector } from "../lib/sky/ephemeris.ts";

/**
 * These read the committed asset, not a fixture: the file the page serves is
 * the file that is checked. Reference values are the Yale catalogue's own.
 */
const file=readFileSync("public/sky/stars.bin");
const sky=decodeStars(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
const DEG=Math.PI/180;

/**
 * Angular distance by atan2 of the cross and dot products. acos of a dot
 * product has a precision floor of about 0.02 deg for nearly parallel float32
 * vectors, which first made Polaris look 0.013 deg out when it is not.
 */
const angleTo=(i:number,raDeg:number,decDeg:number)=>{
  const [x,y,z]=equatorialVector(raDeg*DEG,decDeg*DEG);
  const d=sky.directions, a=d[i*3], b=d[i*3+1], c=d[i*3+2];
  const cross=Math.hypot(b*z-c*y,c*x-a*z,a*y-b*x);
  return Math.atan2(cross,a*x+b*y+c*z)/DEG;
};
/** The brightest star within a degree of a position, so a test names a star, not an index. */
const find=(raDeg:number,decDeg:number)=>{
  let best=-1;
  for(let i=0;i<sky.count;i++)if(angleTo(i,raDeg,decDeg)<1&&(best<0||sky.magnitudes[i]<sky.magnitudes[best]))best=i;
  return best;
};

test("the whole naked-eye sky is there, brightest first",()=>{
  assert.equal(sky.count,8404,"every Yale star to magnitude 6.5 with a position");
  assert.equal(file.length,8+sky.count*6,"six bytes a star");
  for(let i=1;i<sky.count;i++)assert.ok(sky.magnitudes[i]>=sky.magnitudes[i-1]-1e-6,"ordered by brightness");
  assert.ok(Math.abs(sky.magnitudes[0]-(-1.46))<0.05,"and the first is Sirius, at -1.46");
});

test("named stars are where the catalogue puts them, to within its quantisation",()=>{
  // Right ascension is stored to 20 arcseconds and declination to 10, so the
  // tolerance is a hundredth of a degree - finer than the scene can draw.
  const known=[
    {name:"Sirius",ra:101.2871,dec:-16.7161,v:-1.46},
    {name:"Vega",ra:279.2346,dec:38.7836,v:0.03},
    {name:"Polaris",ra:37.9529,dec:89.2642,v:2.02},
    {name:"Betelgeuse",ra:88.7929,dec:7.4069,v:0.50},
    {name:"Antares",ra:247.3517,dec:-26.4319,v:0.96},
  ];
  for(const star of known) {
    const i=find(star.ra,star.dec);
    assert.ok(i>=0,`${star.name} is missing`);
    assert.ok(angleTo(i,star.ra,star.dec)<0.01,`${star.name} is ${angleTo(i,star.ra,star.dec).toFixed(4)} deg out`);
    assert.ok(Math.abs(sky.magnitudes[i]-star.v)<0.05,`${star.name} magnitude ${sky.magnitudes[i]}`);
  }
});

test("a star's colour follows its temperature: Antares red, Rigel blue, the Sun between",()=>{
  // B-V from the catalogue: Antares +1.83, Sun +0.65, Rigel -0.03.
  assert.ok(Math.abs(temperatureFromBV(0.65)-5800)<150,"the Sun is about 5,800 K");
  const [ar,,ab]=blackBodyRGB(temperatureFromBV(1.83));
  const [rr,,rb]=blackBodyRGB(temperatureFromBV(-0.03));
  assert.ok(ar>ab*2,"Antares is red");
  assert.ok(rb>=rr,"Rigel is blue-white");
  // Decoded colours keep that order, softened but not flattened.
  const antares=find(247.3517,-26.4319), rigel=find(78.6345,-8.2017);
  const warmth=(i:number)=>sky.colors[i*3]/sky.colors[i*3+2];
  assert.ok(warmth(antares)>1.3,`Antares warmth ${warmth(antares).toFixed(2)}`);
  assert.ok(warmth(rigel)<1.05,`Rigel warmth ${warmth(rigel).toFixed(2)}`);
});

test("brighter stars are drawn larger and never smaller than a fainter one",()=>{
  for(let i=1;i<sky.count;i++)assert.ok(sky.sizes[i]<=sky.sizes[i-1]+1e-6,`star ${i} outgrows a brighter one`);
  assert.ok(sky.sizes[0]>sky.sizes[sky.count-1]*3,"Sirius stands out from the faintest");
});

test("a corrupt or foreign file is refused rather than drawn",()=>{
  assert.throws(()=>decodeStars(new ArrayBuffer(4)),/star file/);
  const wrongCount=new Uint8Array(file.subarray(0,20));
  assert.throws(()=>decodeStars(wrongCount.buffer),/length/);
});

test("Galactic coordinates match the catalogue's own for well-known stars",()=>{
  // The Yale catalogue lists Galactic coordinates beside the equatorial ones.
  const known=[
    {name:"Sirius",ra:101.2871,dec:-16.7161,l:227.22,b:-8.88},
    {name:"Vega",ra:279.2346,dec:38.7836,l:67.44,b:19.24},
    {name:"Polaris",ra:37.9529,dec:89.2642,l:123.28,b:26.46},
    {name:"Arcturus",ra:213.9154,dec:19.1825,l:15.14,b:69.11},
    {name:"Antares",ra:247.3517,dec:-26.4319,l:351.95,b:15.06},
  ];
  // Compared as a true angle on the sky: a difference in longitude shrinks by
  // cos(b), so Arcturus at b 69 deg is 0.09 deg apart in l but 0.03 on the sky.
  // The catalogue rounds to 0.01 deg and fast movers like Arcturus drift with
  // its epoch, hence 0.05.
  for(const star of known) {
    const {l,b}=galacticFromScene(equatorialVector(star.ra*DEG,star.dec*DEG));
    const cos=Math.sin(b*DEG)*Math.sin(star.b*DEG)+Math.cos(b*DEG)*Math.cos(star.b*DEG)*Math.cos((l-star.l)*DEG);
    const apart=Math.acos(Math.min(1,cos))/DEG;
    assert.ok(apart<0.05,`${star.name}: l ${l.toFixed(2)} b ${b.toFixed(2)} is ${apart.toFixed(3)} deg from the catalogue`);
  }
});

test("the Milky Way map is read in the orientation that was measured, not assumed",()=>{
  // The Galactic centre is the middle of the image; the Large Magellanic Cloud
  // (l 280.5, b -32.9) sits above the band and to the right of centre, where it
  // was found in the image itself.
  const centre=milkyWayUV({l:0,b:0});
  assert.ok(Math.abs(centre.u-0.5)<1e-9&&Math.abs(centre.v-0.5)<1e-9);
  const lmc=milkyWayUV({l:280.5,b:-32.9});
  assert.ok(Math.abs(lmc.u-0.7208)<0.001,`LMC u ${lmc.u}`);
  assert.ok(Math.abs(lmc.v-0.3172)<0.001,`LMC v ${lmc.v}`);
});

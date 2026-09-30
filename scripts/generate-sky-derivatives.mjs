/**
 * Images derived from the real-sky maps for the homepage's lower sections,
 * so they show the real Earth, Moon and Mars instead of drawings.
 *
 * Usage: node scripts/generate-sky-derivatives.mjs
 *
 * - moon-orb.webp, mars-orb.webp: the small globes of the closing row
 *   ("Earth - Moon - Mars"). Each is an orthographic view of the planet's own
 *   surface map - the Moon's near side, the face the Earth always sees; Mars
 *   tilted a little so its northern cap shows - evenly lit, with the limb
 *   darkening a sphere has, drawn three times larger than it is published and
 *   scaled down for a clean edge. The row's stylesheet adds the same inset
 *   shadow to all three globes, so the Earth, the Moon and Mars share one light.
 * - world-night.webp: the Earth at night (NASA Black Marble) as the world map,
 *   cropped to exactly the frame of public/brand/world-map.svg - plate carree,
 *   180 W to 180 E and 90 N to 60 S - so the gold borders drawn over it fall on
 *   the coastlines and the city lights beneath them.
 *
 * Inputs are the committed sky maps, pinned by SHA-256 like every other sky
 * asset; provenance is in public/sky/ATTRIBUTION.md.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import sharp from "sharp";

const INPUTS={
  "moon-1k.webp":"605189e0b8970cbd8afb06423d612250b1d419f2b0cc06f81c9ac33657dabad9",
  "mars-1k.webp":"15eaaef50c6259fd16adab1f7c3f1bcc60ae759af51eace5b6c41087e9a5f7f8",
  "earth-night-4k.webp":"2b58923c0a76c69daad6f1e9d344a3229ff192fb4ccc1150ed0bf89e28bb68b7",
};
const sky=name=>new URL(`../public/sky/${name}`,import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,"$1");
const read=name=>{
  const buffer=readFileSync(sky(name));
  if(createHash("sha256").update(buffer).digest("hex")!==INPUTS[name])throw new Error(`${name} does not match its pinned SHA-256`);
  return buffer;
};

/** Published size in pixels: three times the 60 CSS pixels the row shows. */
const SIZE=180, SUPERSAMPLE=3;

async function globe(input,output,{centreLongitude=0,tilt=0,rim=null}) {
  const {data,info}=await sharp(read(input)).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const {width:W,height:H}=info;
  const S=SIZE*SUPERSAMPLE, pixels=Buffer.alloc(S*S*4);
  const sinT=Math.sin(tilt), cosT=Math.cos(tilt);
  const sample=(u,v,c)=>{
    // Bilinear, wrapping in longitude.
    const x=u*W-0.5, y=Math.min(H-1,Math.max(0,v*H-0.5));
    const x0=Math.floor(x), y0=Math.floor(y), fx=x-x0, fy=y-y0;
    const at=(xx,yy)=>data[(Math.min(H-1,yy)*W+(((xx%W)+W)%W))*3+c];
    return (at(x0,y0)*(1-fx)+at(x0+1,y0)*fx)*(1-fy)+(at(x0,y0+1)*(1-fx)+at(x0+1,y0+1)*fx)*fy;
  };
  for(let py=0;py<S;py++)for(let px=0;px<S;px++) {
    const x=(px+0.5)/S*2-1, y=1-(py+0.5)/S*2, r2=x*x+y*y;
    if(r2>1)continue;
    const z=Math.sqrt(1-r2);
    // Tilt the view about the horizontal axis, then read latitude and longitude.
    const lat=Math.asin(Math.max(-1,Math.min(1,y*cosT+z*sinT)));
    const lon=centreLongitude+Math.atan2(x,z*cosT-y*sinT);
    const u=((lon/(2*Math.PI)+0.5)%1+1)%1, v=0.5-lat/Math.PI;
    // A sphere darkens towards its limb; a body with air glows faintly there.
    const shade=0.62+0.38*Math.pow(z,0.6);
    const o=(py*S+px)*4;
    for(let c=0;c<3;c++) {
      let value=sample(u,v,c)*shade;
      if(rim)value+=rim[c]*Math.pow(1-z,3)*90;
      pixels[o+c]=Math.max(0,Math.min(255,Math.round(value)));
    }
    pixels[o+3]=255;
  }
  await sharp(pixels,{raw:{width:S,height:S,channels:4}})
    .resize(SIZE,SIZE,{kernel:"lanczos3"})
    .webp({quality:88,alphaQuality:100,effort:6})
    .toFile(sky(output));
  console.log("wrote",output);
}

/**
 * The Earth at night as a flat map, in the world map's own frame: the source
 * spans 90 N to 90 S, the map 90 N to 60 S (it leaves out Antarctica), so the
 * top five-sixths are kept. 1620 x 675: one and a half times the map's 1080 x 450, and the map is never shown wider than 1100 pixels.
 *
 * The night ocean is darker than the page, and drew the map as a black box.
 * So the dark is made transparent - opacity follows brightness - and only the
 * moonlit land and the lights remain, lying on whatever the page is.
 */
async function worldNight() {
  const source=sharp(read("earth-night-4k.webp"));
  const {width,height}=await source.metadata();
  const keep=Math.round(height*150/180);
  const {data,info}=await source.extract({left:0,top:0,width,height:keep})
    .resize(1620,675,{kernel:"lanczos3"}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const rgba=Buffer.alloc(info.width*info.height*4);
  for(let i=0,o=0;i<data.length;i+=3,o+=4) {
    const r=data[i], g=data[i+1], b=data[i+2], peak=Math.max(r,g,b);
    // Measured: the ocean sits at 14 in its brightest channel, moonlit land
    // from about 30 (Siberia 37), city lights far above.
    const t=Math.min(1,Math.max(0,(peak-15)/26));
    rgba[o]=r; rgba[o+1]=g; rgba[o+2]=b; rgba[o+3]=Math.round(255*t*t*(3-2*t));
  }
  await sharp(rgba,{raw:{width:info.width,height:info.height,channels:4}})
    .webp({quality:78,alphaQuality:80,effort:6})
    .toFile(sky("world-night.webp"));
  console.log("wrote world-night.webp");
}

await globe("moon-1k.webp","moon-orb.webp",{});
// Mars shown from a little above its equator, so the northern polar cap
// catches the eye, with the thin dusty air along its limb.
await globe("mars-1k.webp","mars-orb.webp",{centreLongitude:-0.9,tilt:0.3,rim:[1,0.62,0.45]});
await worldNight();

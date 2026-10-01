/**
 * Builds the real-sky assets from their original public sources.
 *
 * Usage: node scripts/generate-sky-assets.mjs <directory holding the sources>
 *
 * Every source is pinned by SHA-256, so the committed assets can always be
 * rebuilt from exactly the files they came from and a substituted or corrupted
 * download stops the build instead of quietly changing the sky. Provenance and
 * licences are recorded in public/sky/ATTRIBUTION.md.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import sharp from "sharp";

const SOURCES={
  "catalog.gz":"3dc44b1e90be8fbe5bcc7656032560f51275f985c7e3f783c9028e1838ec7bed",
  "BlackMarble_2016_3km.jpg":"230aac448ae68c358be433dd518888cccb3a85ccf66f7b44326441c324ad6725",
  "lroc_color_poles_2k.tif":"13b797422e8c4b8607ff2b2623ac3a046a6da0132d567c2d272d92fad7052c4a",
  "2k_mars.jpg":"2d187f3e77a98eaa8cea5f4cc722f633c122ef170b9e94ace6b5fb6cbc3f8e01",
  "8k_stars_milky_way.jpg":"1fd005ddd6d53364cc5106e0121b83fd3bca236b1503f6b51f5501d9d51eafaf",
  "earth-blue-marble-4k.webp":"2f953224c131dd58fc712909b9d65e5ec58c03124467eedc08470cf67b9fc4ec",
};

const sourceDir=process.argv[2];
if(!sourceDir)throw new Error("Pass the directory holding the downloaded sources");
const out=new URL("../public/sky/",import.meta.url);
const outPath=name=>new URL(name,out).pathname.replace(/^\/([A-Za-z]:)/,"$1");
mkdirSync(outPath(""),{recursive:true});

const sha=buffer=>createHash("sha256").update(buffer).digest("hex");
const read=name=>{
  const buffer=readFileSync(join(sourceDir,name));
  if(sha(buffer)!==SOURCES[name])throw new Error(`${name} does not match its pinned SHA-256; refusing to build from it`);
  return buffer;
};

/**
 * The Yale Bright Star Catalogue, 5th revised edition, naked-eye stars only.
 * Six bytes a star: right ascension and declination (J2000) quantised to about
 * 20 and 10 arcseconds, visual magnitude in twentieths, and B-V colour index in
 * fiftieths. 8,404 stars fit in 50 kB, which is why the sky is drawn from a
 * catalogue instead of a photograph: points stay sharp at any resolution.
 */
function stars() {
  const f=(line,a,b)=>line.slice(a-1,b).trim();
  const rows=gunzipSync(read("catalog.gz")).toString("latin1").split("\n")
    .filter(line=>line.length>=114&&f(line,76,77))
    .map(line=>({
      ra:(+f(line,76,77)+ +f(line,78,79)/60+ +f(line,80,83)/3600)*15,
      dec:(f(line,84,84)==="-"?-1:1)*(+f(line,85,86)+ +f(line,87,88)/60+ +f(line,89,90)/3600),
      v:parseFloat(f(line,103,107)), bv:parseFloat(f(line,110,114)),
    }))
    .filter(star=>Number.isFinite(star.v)&&star.v<=6.5)
    .sort((a,b)=>a.v-b.v);
  const buffer=Buffer.alloc(8+rows.length*6);
  buffer.write("OTS1",0,"ascii"); buffer.writeUInt32LE(rows.length,4);
  rows.forEach((star,i)=>{
    const o=8+i*6;
    buffer.writeUInt16LE(Math.round(star.ra/360*65536)%65536,o);
    buffer.writeInt16LE(Math.round(star.dec/90*32767),o+2);
    buffer.writeUInt8(Math.max(0,Math.min(255,Math.round((star.v+2)*20))),o+4);
    buffer.writeInt8(Number.isFinite(star.bv)?Math.max(-127,Math.min(127,Math.round(star.bv*50))):0,o+5);
  });
  writeFileSync(outPath("stars.bin"),buffer);
  return {file:"stars.bin",stars:rows.length,bytes:buffer.length};
}

const webp=async(input,name,width,height,{quality=86,prepare=image=>image,finish=image=>image}={})=>{
  // Two passes: sharp applies the prepare step before the resize only when it
  // is a separate pipeline, and the median must see full resolution to tell a
  // star from the band.
  const prepared=await prepare(sharp(input,{limitInputPixels:false})).toBuffer();
  const image=finish(sharp(prepared).resize(width,height,{kernel:"lanczos3",fit:"fill"}));
  const buffer=await image.webp({quality,effort:6}).toBuffer();
  writeFileSync(outPath(name),buffer);
  return {file:name,size:`${width}x${height}`,bytes:buffer.length,sha256:sha(buffer)};
};

const results=[stars()];
// The night side: NASA Black Marble 2016, 13500x6750, brought to the day map's 4K grid.
results.push(await webp(read("BlackMarble_2016_3km.jpg"),"earth-night-4k.webp",4096,2048,{quality:84}));
// The day side is the NASA Blue Marble composite already documented in public/brand.
results.push(await webp(read("earth-blue-marble-4k.webp"),"earth-day-4k.webp",4096,2048,{quality:88}));
// The Moon and Mars are small on screen; a kilopixel is already more than they occupy.
results.push(await webp(read("lroc_color_poles_2k.tif"),"moon-1k.webp",1024,512));
results.push(await webp(read("2k_mars.jpg"),"mars-1k.webp",1024,512));
// The Milky Way with its stars removed. Its baked-in stars would be blurred
// blobs at this scale and would double the catalogue's sharp ones, so a median
// filter wipes the point sources and keeps only the diffuse band of the galaxy.
// A median leaves flat-edged cells behind, so a soft blur afterwards returns the
// band to the gradual glow it is.
results.push(await webp(read("8k_stars_milky_way.jpg"),"milky-way-2k.webp",2048,1024,
  {quality:82,prepare:image=>image.median(9),finish:image=>image.blur(2.2)}));

console.table(results);

import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
// The app icons are the orbit mark on the night (public/brand/ot-icon.svg). It
// keeps within 40% of the centre, so the same art serves the maskable icons.
const path=url=>url.pathname.replace(/^\/([A-Za-z]:)/,"$1");
const source=path(new URL("../public/brand/ot-icon.svg",import.meta.url));
const output=new URL("../public/icons/",import.meta.url);
await mkdir(output,{recursive:true});
// Rasterised at twice the target and scaled down, for clean curves.
const render=(size,name)=>sharp(source,{density:Math.ceil(size/512*72*2)}).resize(size,size,{kernel:"lanczos3"}).png().toFile(path(new URL(name,output)));
for(const size of [192,512]) {
  await render(size,"icon-"+size+".png");
  await render(size,"maskable-"+size+".png");
}
await render(180,"apple-touch-icon.png");
// The browser tab has its own drawing (public/brand/ot-favicon.svg, 172 units
// square): favicon.ico carries it at 16, 32 and 48 pixels, each a PNG inside
// the icon file, for browsers that take no SVG icon and for anything that
// still asks for /favicon.ico. Rasterised at four times, for small sizes.
const favicon=path(new URL("../public/brand/ot-favicon.svg",import.meta.url));
const sizes=[16,32,48];
const images=await Promise.all(sizes.map(size=>sharp(favicon,{density:Math.ceil(size/172*72*4)}).resize(size,size,{kernel:"lanczos3"}).png().toBuffer()));
const directory=Buffer.alloc(6+16*sizes.length);
directory.writeUInt16LE(0,0);directory.writeUInt16LE(1,2);directory.writeUInt16LE(sizes.length,4);
let offset=directory.length;
sizes.forEach((size,index)=>{
  const entry=6+16*index;
  directory.writeUInt8(size,entry);directory.writeUInt8(size,entry+1);
  directory.writeUInt16LE(1,entry+4);directory.writeUInt16LE(32,entry+6);
  directory.writeUInt32LE(images[index].length,entry+8);directory.writeUInt32LE(offset,entry+12);
  offset+=images[index].length;
});
await writeFile(path(new URL("../favicon.ico",output)),Buffer.concat([directory,...images]));
console.log("Generated Origin Trophy icons from the orbit mark.");

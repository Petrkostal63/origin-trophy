import sharp from "sharp";
import { mkdir } from "node:fs/promises";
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
console.log("Generated Origin Trophy icons from the orbit mark.");

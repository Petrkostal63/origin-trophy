import sharp from "sharp";
import { mkdir } from "node:fs/promises";
const source=new URL("../public/brand/ot-mark.svg",import.meta.url);
const output=new URL("../public/icons/",import.meta.url);
await mkdir(output,{recursive:true});
for(const size of [192,512]) {
  await sharp(source.pathname.replace(/^\/([A-Za-z]:)/,"$1")).resize(size,size).png().toFile(new URL("icon-"+size+".png",output).pathname.replace(/^\/([A-Za-z]:)/,"$1"));
  await sharp(source.pathname.replace(/^\/([A-Za-z]:)/,"$1")).resize(size,size).png().toFile(new URL("maskable-"+size+".png",output).pathname.replace(/^\/([A-Za-z]:)/,"$1"));
}
await sharp(source.pathname.replace(/^\/([A-Za-z]:)/,"$1")).resize(180,180).png().toFile(new URL("apple-touch-icon.png",output).pathname.replace(/^\/([A-Za-z]:)/,"$1"));
console.log("Generated Origin Trophy icons from the provisional OT master.");

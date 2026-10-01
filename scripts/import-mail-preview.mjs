import {readFile,writeFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import sharp from "sharp";
// Sample-only viewer generated from PR #86 a01dbcd8; no provider or sending.
const input=process.argv[2];
if(!input)throw new Error("Pass the generated PR #86 viewer HTML path");
const root=new URL("../",import.meta.url);
const png=await sharp(fileURLToPath(new URL("public/brand/ot-mark.webp",root))).resize(128,128).png().toBuffer();
let html=await readFile(input,"utf8");
if(!html.includes('sandbox=')||!html.includes('example.invalid/preview-only'))throw new Error("Not the sample-only mail viewer");
html=html.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g,"data:image/png;base64,"+png.toString("base64"));
html=html.replace("Aktuální šablony z tohoto pracovního adresáře.","Náhled šablon PR #86 s aktuálním schváleným logem.");
html=html.replace("Návrhy čekají na integraci a review; nejsou všechny zapojené do odesílání.","Šablony prošly technickým review; odesílání stále není zapnuté. Data jsou ukázková.");
await mkdir(fileURLToPath(new URL("public/email-preview/",root)),{recursive:true});
await writeFile(fileURLToPath(new URL("public/email-preview/index.html",root)),html);
console.log("Prepared sample-only mail preview; sending stays disabled.");

import {readFile,writeFile,mkdir,unlink} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import sharp from "sharp";
// No argument: regenerate with the canonical local renderer. An external viewer remains optional.
// Both modes are sample-only; no provider or sending.
const root=new URL("../",import.meta.url);
const generated=process.argv[2]?null:join(tmpdir(),"origin-trophy-mail-preview-"+randomUUID()+".html");
const input=process.argv[2]??generated;
try {
if(generated)execFileSync(process.execPath,["--experimental-strip-types",
  fileURLToPath(new URL("scripts/preview-email-templates.ts",root)),generated]);
// Reuse the approved painted PNG exactly, rather than re-encoding it on every run.
let existing="";
try {existing=await readFile(fileURLToPath(new URL("public/email-preview/index.html",root)),"utf8");}
catch(error) {if(error.code!=="ENOENT")throw error;}
const approved=existing.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/)?.[0];
const mark=approved??"data:image/png;base64,"+(await sharp(fileURLToPath(new URL("public/brand/ot-mark.webp",root)))
  .resize(128,128).png().toBuffer()).toString("base64");
let html=await readFile(input,"utf8");
if(!html.includes('sandbox=')||!html.includes('example.invalid/preview-only'))throw new Error("Not the sample-only mail viewer");
html=html.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g,mark);
html=html.replace("Aktuální šablony z tohoto pracovního adresáře.","Náhled šablon PR #86 s aktuálním schváleným logem.");
html=html.replace("Návrhy čekají na integraci a review; nejsou všechny zapojené do odesílání.","Šablony prošly technickým review; odesílání stále není zapnuté. Data jsou ukázková.");
await mkdir(fileURLToPath(new URL("public/email-preview/",root)),{recursive:true});
await writeFile(fileURLToPath(new URL("public/email-preview/index.html",root)),html);
console.log("Prepared sample-only mail preview; sending stays disabled.");
} finally {
  if(generated)await unlink(generated).catch(error=>{if(error.code!=="ENOENT")throw error;});
}

import { execFileSync, type ExecFileSyncOptionsWithStringEncoding } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BootstrapError } from "./bootstrap-terminal.ts";

export const VERIFIED_WRANGLER_VERSION="4.92.0";
const packageRoot=new URL("../../node_modules/wrangler/",import.meta.url);
export const wranglerEntry=fileURLToPath(new URL("bin/wrangler.js",packageRoot));
type Runner=(file:string,args:string[],options:ExecFileSyncOptionsWithStringEncoding)=>string;

/** Remote --file in this reviewed release uses the rollback-on-failure D1 import API. */
export function preflightWrangler(root:URL=packageRoot):void {
  try {
    const manifest=JSON.parse(readFileSync(new URL("package.json",root),"utf8"));
    if(manifest.version!==VERIFIED_WRANGLER_VERSION)throw new Error();
    readFileSync(new URL("bin/wrangler.js",root));
  } catch {throw new BootstrapError("Bootstrap requires reviewed Wrangler 4.92.0; verify remote import atomicity before changing this pin");}
}

/** Never use a shell, echo SQL, or forward provider errors that might contain SQL secrets. */
export function runWrangler(args:string[],runner:Runner=execFileSync,entry=wranglerEntry):string {
  try {
    return runner(process.execPath,[entry,...args],{
      encoding:"utf8",shell:false,windowsHide:true,stdio:["pipe","pipe","pipe"],input:"",
      env:{...process.env,WRANGLER_WRITE_LOGS:"false",WRANGLER_LOG_SANITIZE:"true",WRANGLER_SEND_METRICS:"false"},
    });
  } catch {throw new BootstrapError("Wrangler execution failed; check database access and operation ID before retrying");}
}

export function readWranglerResults(output:string):{results?:Record<string,unknown>[];success:boolean}[] {
  try {
    const start=output.indexOf("[");
    if(start<0)throw new Error();
    const parsed:unknown=JSON.parse(output.slice(start));
    if(!Array.isArray(parsed)||parsed.length===0||parsed.some(row=>row?.success!==true))throw new Error();
    return parsed;
  } catch {throw new BootstrapError("Could not verify Wrangler success; check operation ID before retrying");}
}

export function existingAccountId(database:string,email:string,runner?:Runner):string|null {
  const results=readWranglerResults(runWrangler(["d1","execute",database,"--remote","--json","--command",
    `SELECT id FROM accounts WHERE email='${email.replace(/'/g,"''")}'`],runner));
  const rows=results[0].results;
  if(!Array.isArray(rows)||rows.length>1||(rows.length===1&&typeof rows[0].id!=="string"))
    throw new BootstrapError("Could not verify the account state");
  return rows.length===0?null:rows[0].id as string;
}

export function executeBootstrapFile(database:string,file:string,runner?:Runner):void {
  readWranglerResults(runWrangler(["d1","execute",database,"--remote","--json","--yes","--file",file],runner));
}

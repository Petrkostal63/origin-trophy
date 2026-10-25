import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { writeFileSync, rmSync, rmdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { validateBootstrapAudit } from "../lib/auth/operational-account.ts";
import { BootstrapError, BootstrapCancelled } from "../lib/auth/bootstrap-terminal.ts";
import { preflightWrangler, runWrangler, readWranglerResults, executeBootstrapFile } from "../lib/auth/bootstrap-wrangler.ts";
import { releaseKey, reservationReleaseSql } from "../lib/people/reservation-release.ts";

/**
 * Release a People name reservation (docs/OPERATIONAL_ACCOUNTS.md):
 *
 *   npm run people:release-name -- --name "Jana Nová" --database origin-trophy-preview \
 *     --operator "Your name" --reason "Impersonation report #12"
 *
 * Runs only in a real terminal, shows the reservation, asks for confirmation,
 * and writes the release and its audit event in one atomic D1 import.
 */
type Options={displayName:string;database:string;operator:string;reason:string;operationId:string};

export function readReleaseOptions(argv:string[]):Options {
  const values=new Map<string,string>();
  for(let at=0;at<argv.length;at++) {
    const flag=argv[at];
    if(!["--name","--database","--operator","--reason","--operation-id"].includes(flag)||values.has(flag))
      throw new BootstrapError("Unknown or duplicate option");
    const value=argv[++at];
    if(!value||value.startsWith("--"))throw new BootstrapError("Option requires a value");
    values.set(flag,value);
  }
  const database=values.get("--database")??"";
  if(!/^[a-z0-9-]{3,64}$/.test(database))throw new BootstrapError("--database must be a D1 database name");
  const displayName=values.get("--name")??"";
  releaseKey(displayName);
  const audit=validateBootstrapAudit({operator:values.get("--operator")??"",reason:values.get("--reason")??"",
    operationId:values.get("--operation-id")??randomUUID()});
  return {displayName,database,...audit};
}

async function confirm(question:string):Promise<boolean> {
  const rl=createInterface({input:process.stdin,output:process.stdout});
  try {
    const answer=await new Promise<string>((done,fail)=>{
      rl.once("SIGINT",()=>fail(new BootstrapCancelled()));
      rl.once("close",()=>fail(new BootstrapCancelled()));
      rl.question(`${question} [y/N] `,done);
    });
    return answer.trim().toLowerCase()==="y";
  } finally {rl.close();}
}

async function main() {
  const options=readReleaseOptions(process.argv.slice(2));
  const sql=reservationReleaseSql({displayName:options.displayName,now:Date.now(),
    audit:{operator:options.operator,reason:options.reason,operationId:options.operationId}});
  if(!process.stdin.isTTY)throw new BootstrapError("Run this in a terminal");
  preflightWrangler();
  const key=releaseKey(options.displayName).replace(/'/g,"''");
  const rows=readWranglerResults(runWrangler(["d1","execute",options.database,"--remote","--json","--command",
    `SELECT r.display_name AS name, r.founding_ordinal AS ordinal, a.email AS email FROM person_name_reservations r
     JOIN accounts a ON a.id=r.account_id WHERE r.name_key='${key}' AND r.released_at IS NULL`]))[0].results??[];
  if(rows.length!==1)throw new BootstrapError("No active reservation under that name");
  const found=rows[0] as {name:string;ordinal:number|null;email:string};
  console.log(`Name    : ${found.name}\nHolder  : ${found.email}\nFounding: ${found.ordinal??"-"} (kept, never reissued)\nDatabase: ${options.database}`);
  console.log(`Operator: ${options.operator}\nReason  : ${options.reason}\nOperation ID: ${options.operationId}`);
  if(!await confirm("Release this name?")){console.log("Nothing was written.");return;}
  const directory=mkdtempSync(join(tmpdir(),"ot-release-")),file=join(directory,"release.sql");
  try {writeFileSync(file,sql,{mode:0o600});executeBootstrapFile(options.database,file);}
  finally {rmSync(file,{force:true});rmdirSync(directory);}
  console.log(`Done. "${found.name}" is free again. Audit ID: name-release:${options.operationId}`);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error=>{
    console.error(error instanceof BootstrapError?error.message:"Release failed; nothing is printed about the database. Check the operation ID before retrying.");
    process.exitCode=error instanceof BootstrapCancelled?130:1;
  });
}

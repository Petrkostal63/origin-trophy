import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, rmSync, rmdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { validateBootstrapAudit } from "../lib/auth/operational-account.ts";
import { BootstrapError, BootstrapCancelled } from "../lib/auth/bootstrap-terminal.ts";
import { preflightWrangler, executeBootstrapFile } from "../lib/auth/bootstrap-wrangler.ts";
import { campaignSql, decideCampaignSql, placementSql } from "../lib/ads/inventory.ts";

/**
 * Advertising for the operator (lib/ads/inventory.ts, docs/OPERATIONAL_ACCOUNTS.md):
 *
 *   npm run ads -- placement --file placement.json --database origin-trophy --operator "Petr" --reason "..."
 *   npm run ads -- campaign  --file campaign.json  --database origin-trophy --operator "Petr" --reason "..."
 *   npm run ads -- approve|reject|pause --id spring-sponsor --database origin-trophy --operator "Petr" --reason "..."
 *
 * Each runs only in a terminal, asks for confirmation and writes the change and
 * its audit event in one atomic D1 import.
 */
const COMMANDS=["placement","campaign","approve","reject","pause"] as const;
type Command=typeof COMMANDS[number];

function options(argv:string[]) {
  const command=argv[0] as Command;
  if(!COMMANDS.includes(command))throw new BootstrapError(`First argument: ${COMMANDS.join(" | ")}`);
  const values=new Map<string,string>();
  for(let at=1;at<argv.length;at++) {
    const flag=argv[at];
    if(!["--file","--id","--database","--operator","--reason","--operation-id"].includes(flag)||values.has(flag))throw new BootstrapError("Unknown or duplicate option");
    const value=argv[++at];
    if(!value||value.startsWith("--"))throw new BootstrapError("Option requires a value");
    values.set(flag,value);
  }
  const database=values.get("--database")??"";
  if(!/^[a-z0-9-]{3,64}$/.test(database))throw new BootstrapError("--database must be a D1 database name");
  const audit=validateBootstrapAudit({operator:values.get("--operator")??"",reason:values.get("--reason")??"",
    operationId:values.get("--operation-id")??randomUUID()});
  const now=Date.now();
  let sql:string;
  if(command==="placement"||command==="campaign") {
    let input:unknown;
    try { input=JSON.parse(readFileSync(values.get("--file")??"","utf8")); } catch { throw new BootstrapError("--file must be readable JSON"); }
    sql=command==="placement"?placementSql(input as never,now,audit):campaignSql(input as never,now,audit);
  } else sql=decideCampaignSql(values.get("--id")??"",command,audit.reason,now,audit);
  return {command,database,audit,sql};
}

async function confirm(question:string):Promise<boolean> {
  const rl=createInterface({input:process.stdin,output:process.stdout});
  try {
    const answer=await new Promise<string>((done,fail)=>{
      rl.once("SIGINT",()=>fail(new BootstrapCancelled()));rl.once("close",()=>fail(new BootstrapCancelled()));
      rl.question(`${question} [y/N] `,done);
    });
    return answer.trim().toLowerCase()==="y";
  } finally {rl.close();}
}

async function main() {
  const {command,database,audit,sql}=options(process.argv.slice(2));
  if(!process.stdin.isTTY)throw new BootstrapError("Run this in a terminal");
  preflightWrangler();
  console.log(`${sql}\n\nDatabase: ${database}\nOperator: ${audit.operator}\nReason  : ${audit.reason}`);
  if(!await confirm(`Run "${command}"?`)){console.log("Nothing was written.");return;}
  const directory=mkdtempSync(join(tmpdir(),"ot-ads-")),file=join(directory,"ads.sql");
  try {writeFileSync(file,sql,{mode:0o600});executeBootstrapFile(database,file);}
  finally {rmSync(file,{force:true});rmdirSync(directory);}
  console.log(`Done. Audit operation ID: ${audit.operationId}`);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error=>{
    console.error(error instanceof BootstrapError?error.message:"Failed; nothing is printed about the database. Check the operation ID before retrying. A refused change (an overlap, a campaign not in that state, a company without an approved logo) rolls back as a whole.");
    process.exitCode=error instanceof BootstrapCancelled?130:1;
  });
}

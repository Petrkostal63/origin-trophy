import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { writeFileSync, rmSync, rmdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { validateBootstrapAudit } from "../lib/auth/operational-account.ts";
import { BootstrapError, BootstrapCancelled } from "../lib/auth/bootstrap-terminal.ts";
import { preflightWrangler, executeBootstrapFile } from "../lib/auth/bootstrap-wrangler.ts";
import { ownershipTransferSql, PREVIOUS_OWNER_FATES, type PreviousOwnerFate } from "../lib/business/ownership-transfer.ts";

/**
 * Transfer a company's ownership (lib/business/ownership-transfer.ts):
 *
 *   npm run company:transfer-owner -- --company acme --from old@acme.cz --to new@acme.cz \
 *     --previous-owner admin --database origin-trophy --operator "Your name" --reason "Why"
 *
 * The new owner must have an enabled account with a verified e-mail and must
 * have verified a work mailbox on the company's domain in an application
 * draft. Runs only in a real terminal, asks for confirmation, and writes the
 * change and its audit event in one atomic D1 import; a refused transfer
 * writes nothing.
 */
type Options={company:string;from:string;to:string;previous:PreviousOwnerFate;database:string;
  operator:string;reason:string;operationId:string};

export function readTransferOptions(argv:string[]):Options {
  const flags=["--company","--from","--to","--previous-owner","--database","--operator","--reason","--operation-id"];
  const values=new Map<string,string>();
  for(let at=0;at<argv.length;at++) {
    const flag=argv[at];
    if(!flags.includes(flag)||values.has(flag))throw new BootstrapError("Unknown or duplicate option");
    const value=argv[++at];
    if(!value||value.startsWith("--"))throw new BootstrapError("Option requires a value");
    values.set(flag,value);
  }
  const database=values.get("--database")??"",previous=values.get("--previous-owner")??"";
  if(!/^[a-z0-9-]{3,64}$/.test(database))throw new BootstrapError("--database must be a D1 database name");
  if(!(PREVIOUS_OWNER_FATES as readonly string[]).includes(previous))
    throw new BootstrapError(`--previous-owner must be one of ${PREVIOUS_OWNER_FATES.join(", ")}`);
  const audit=validateBootstrapAudit({operator:values.get("--operator")??"",reason:values.get("--reason")??"",
    operationId:values.get("--operation-id")??randomUUID()});
  return {company:(values.get("--company")??"").trim(),from:(values.get("--from")??"").trim().toLowerCase(),
    to:(values.get("--to")??"").trim().toLowerCase(),previous:previous as PreviousOwnerFate,database,...audit};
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
  const options=readTransferOptions(process.argv.slice(2));
  const sql=ownershipTransferSql({company:options.company,fromEmail:options.from,toEmail:options.to,previous:options.previous,
    now:Date.now(),audit:{operator:options.operator,reason:options.reason,operationId:options.operationId}});
  if(!process.stdin.isTTY)throw new BootstrapError("Run this in a terminal");
  preflightWrangler();
  console.log(`Company : ${options.company}\nFrom    : ${options.from} (becomes: ${options.previous})\nTo      : ${options.to}\nDatabase: ${options.database}`);
  console.log(`Operator: ${options.operator}\nReason  : ${options.reason}\nOperation ID: ${options.operationId}`);
  if(!await confirm("Transfer ownership?")){console.log("Nothing was written.");return;}
  const directory=mkdtempSync(join(tmpdir(),"ot-owner-")),file=join(directory,"owner.sql");
  try {writeFileSync(file,sql,{mode:0o600});executeBootstrapFile(options.database,file);}
  finally {rmSync(file,{force:true});rmdirSync(directory);}
  console.log(`Done. ${options.to} owns ${options.company}. Audit ID: company-owner:${options.operationId}`);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error=>{
    console.error(error instanceof BootstrapError?error.message
      :"Transfer refused or failed; nothing was written. Check: --from is the current owner, the new owner's account is enabled and verified, and they verified a work mailbox on the company's domain in an application draft.");
    process.exitCode=error instanceof BootstrapCancelled?130:1;
  });
}

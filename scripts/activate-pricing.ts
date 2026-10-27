import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, rmSync, rmdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { validateBootstrapAudit } from "../lib/auth/operational-account.ts";
import { BootstrapError, BootstrapCancelled } from "../lib/auth/bootstrap-terminal.ts";
import { preflightWrangler, executeBootstrapFile } from "../lib/auth/bootstrap-wrangler.ts";
import { parsePricing, pricingActivationSql } from "../lib/preseason/pricing-activation.ts";

/**
 * Activate a new price list (lib/preseason/pricing-activation.ts):
 *
 *   npm run pricing:activate -- --file prices.json --database origin-trophy \
 *     --operator "Your name" --reason "Spring prices"
 *
 * Runs only in a real terminal, prints the tiers, asks for confirmation and
 * writes the change and its audit event in one atomic D1 import.
 */
function options(argv:string[]) {
  const values=new Map<string,string>();
  for(let at=0;at<argv.length;at++) {
    const flag=argv[at];
    if(!["--file","--database","--operator","--reason","--operation-id"].includes(flag)||values.has(flag))
      throw new BootstrapError("Unknown or duplicate option");
    const value=argv[++at];
    if(!value||value.startsWith("--"))throw new BootstrapError("Option requires a value");
    values.set(flag,value);
  }
  const database=values.get("--database")??"";
  if(!/^[a-z0-9-]{3,64}$/.test(database))throw new BootstrapError("--database must be a D1 database name");
  let raw:unknown;
  try { raw=JSON.parse(readFileSync(values.get("--file")??"","utf8")); } catch { throw new BootstrapError("--file must be a readable JSON price list"); }
  const audit=validateBootstrapAudit({operator:values.get("--operator")??"",reason:values.get("--reason")??"",
    operationId:values.get("--operation-id")??randomUUID()});
  return {database,pricing:parsePricing(raw),audit};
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
  const {database,pricing,audit}=options(process.argv.slice(2));
  if(!process.stdin.isTTY)throw new BootstrapError("Run this in a terminal");
  preflightWrangler();
  const euro=(minor:number)=>`€${(minor/100).toFixed(2)}`;
  console.log(`Campaign: ${pricing.campaignId}\nVersion : ${pricing.id}\nDatabase: ${database}`);
  for(const tier of pricing.tiers)console.log(`  ${tier.id}: from ${euro(tier.minimumMinor)}${tier.throughOrdinal?` (through #${tier.throughOrdinal})`:""}`);
  console.log(`  top-ups: ${pricing.topupsEnabled?`from ${euro(pricing.minimumTopupMinor)}`:"off"}\nOperator: ${audit.operator}\nReason  : ${audit.reason}`);
  if(!await confirm("Activate this price list?")){console.log("Nothing was written.");return;}
  const directory=mkdtempSync(join(tmpdir(),"ot-pricing-")),file=join(directory,"pricing.sql");
  try {writeFileSync(file,pricingActivationSql({pricing,now:Date.now(),audit}),{mode:0o600});executeBootstrapFile(database,file);}
  finally {rmSync(file,{force:true});rmdirSync(directory);}
  console.log(`Done. ${pricing.id} is now the active price list. Audit ID: pricing-activate:${audit.operationId}`);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error=>{
    console.error(error instanceof BootstrapError?error.message:"Activation failed; check the operation ID before retrying.");
    process.exitCode=error instanceof BootstrapCancelled?130:1;
  });
}

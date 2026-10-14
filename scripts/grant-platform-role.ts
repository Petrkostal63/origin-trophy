import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { writeFileSync, rmSync, rmdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { validateBootstrapAudit } from "../lib/auth/operational-account.ts";
import { BootstrapError, BootstrapCancelled } from "../lib/auth/bootstrap-terminal.ts";
import { preflightWrangler, runWrangler, readWranglerResults, executeBootstrapFile } from "../lib/auth/bootstrap-wrangler.ts";
import { GRANTABLE_ROLES, platformGrantSql, type GrantableRole } from "../lib/auth/platform-grant.ts";

/**
 * Grant or revoke a company-review role (docs/OPERATIONAL_ACCOUNTS.md):
 *
 *   npm run account:grant-role -- --email you@example.com --role reviewer --database origin-trophy-preview \
 *     --operator "Your name" --reason "Why"            (add --revoke to take it away)
 *
 * The account must already exist, have a verified e-mail and a verified work
 * mailbox (verify one through a Business application draft; it need not be
 * submitted). Runs only in a real terminal, asks for confirmation, and writes
 * the change and its audit event in one atomic D1 import.
 */
type Options={email:string;role:GrantableRole;database:string;action:"grant"|"revoke";operator:string;reason:string;operationId:string};

export function readGrantOptions(argv:string[]):Options {
  const values=new Map<string,string>();let revoke=false;
  for(let at=0;at<argv.length;at++) {
    const flag=argv[at];
    if(flag==="--revoke"&&!revoke){revoke=true;continue;}
    if(!["--email","--role","--database","--operator","--reason","--operation-id"].includes(flag)||values.has(flag))
      throw new BootstrapError("Unknown or duplicate option");
    const value=argv[++at];
    if(!value||value.startsWith("--"))throw new BootstrapError("Option requires a value");
    values.set(flag,value);
  }
  const role=values.get("--role")??"",database=values.get("--database")??"";
  if(!(GRANTABLE_ROLES as readonly string[]).includes(role))throw new BootstrapError(`--role must be one of ${GRANTABLE_ROLES.join(", ")}`);
  if(!/^[a-z0-9-]{3,64}$/.test(database))throw new BootstrapError("--database must be a D1 database name");
  const audit=validateBootstrapAudit({operator:values.get("--operator")??"",reason:values.get("--reason")??"",
    operationId:values.get("--operation-id")??randomUUID()});
  return {email:(values.get("--email")??"").trim().toLowerCase(),role:role as GrantableRole,database,
    action:revoke?"revoke":"grant",...audit};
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
  const options=readGrantOptions(process.argv.slice(2));
  const plan={email:options.email,role:options.role,action:options.action,now:Date.now(),
    audit:{operator:options.operator,reason:options.reason,operationId:options.operationId}};
  const sql=platformGrantSql(plan); // validates the e-mail before anything is contacted
  if(!process.stdin.isTTY)throw new BootstrapError("Run this in a terminal");
  preflightWrangler();
  // Say plainly why a grant would be refused, before asking anything.
  const rows=readWranglerResults(runWrangler(["d1","execute",options.database,"--remote","--json","--command",
    `SELECT email_verified_at IS NOT NULL AS email_ok, work_email_verified_at IS NOT NULL AS work_ok, disabled_at IS NULL AS enabled FROM accounts WHERE lower(email)='${options.email.replace(/'/g,"''")}'`]))[0].results??[];
  if(rows.length!==1)throw new BootstrapError("No account with that sign-in e-mail");
  const state=rows[0] as {email_ok:number;work_ok:number;enabled:number};
  if(options.action==="grant") {
    if(!state.enabled)throw new BootstrapError("That account is disabled");
    if(!state.email_ok)throw new BootstrapError("That account has not verified its e-mail yet");
    if(!state.work_ok)throw new BootstrapError("That account has no verified work mailbox yet: verify one in a Business application draft first");
  }
  console.log(`Account : ${options.email}\nRole    : ${options.role}\nAction  : ${options.action}\nDatabase: ${options.database}`);
  console.log(`Operator: ${options.operator}\nReason  : ${options.reason}\nOperation ID: ${options.operationId}`);
  if(!await confirm(`${options.action==="grant"?"Grant":"Revoke"} this role?`)){console.log("Nothing was written.");return;}
  const directory=mkdtempSync(join(tmpdir(),"ot-role-")),file=join(directory,"role.sql");
  try {writeFileSync(file,sql,{mode:0o600});executeBootstrapFile(options.database,file);}
  finally {rmSync(file,{force:true});rmdirSync(directory);}
  console.log(`Done. ${options.role} ${options.action==="grant"?"granted to":"revoked from"} ${options.email}. Audit ID: platform-role:${options.operationId}`);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error=>{
    console.error(error instanceof BootstrapError?error.message:"Role change failed; nothing is printed about the database. Check the operation ID before retrying.");
    process.exitCode=error instanceof BootstrapCancelled?130:1;
  });
}

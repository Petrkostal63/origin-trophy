import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { writeFileSync, rmSync, rmdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { hashPassword, passwordSchema } from "../lib/auth/password.ts";
import { generateTotpSecret, totpUri } from "../lib/auth/totp.ts";
import { usernameSchema } from "../lib/auth/login-identifier.ts";
import { PLATFORM_ROLES, type PlatformRole } from "../lib/auth/roles.ts";
import { operationalAccountEmail, operationalAccountSql, validateBootstrapAudit, type BootstrapAudit } from "../lib/auth/operational-account.ts";
import { BootstrapError, BootstrapCancelled, readSecret } from "../lib/auth/bootstrap-terminal.ts";
import { preflightWrangler, existingAccountId, executeBootstrapFile } from "../lib/auth/bootstrap-wrangler.ts";

type Options={username:string;role:PlatformRole;database:string;totp:boolean;email:string;audit:BootstrapAudit};

export function readOptions(argv:string[]):Options {
  const values=new Map<string,string>();
  let noTotp=false;
  for(let at=0;at<argv.length;at++) {
    const flag=argv[at];
    if(flag==="--no-totp"&&!noTotp) {noTotp=true;continue;}
    if(!["--username","--role","--database","--operator","--reason","--operation-id"].includes(flag)||values.has(flag))
      throw new BootstrapError("Unknown or duplicate bootstrap option");
    const value=argv[++at];
    if(!value||value.startsWith("--"))throw new BootstrapError("Bootstrap option requires a value");
    values.set(flag,value);
  }
  const username=values.get("--username")??"",role=values.get("--role")??"",database=values.get("--database")??"";
  if(!usernameSchema.safeParse(username).success)
    throw new BootstrapError("--username must be 3-32 lowercase letters, digits or inner hyphens");
  if(!(PLATFORM_ROLES as readonly string[]).includes(role))
    throw new BootstrapError(`--role must be one of ${PLATFORM_ROLES.join(", ")}`);
  if(role==="user")throw new BootstrapError("--role user is not an operational account; ordinary accounts are created by signing up");
  if(role==="admin"&&noTotp)throw new BootstrapError("An administrator requires a second factor; --no-totp is only for guests");
  if(!/^[a-z0-9-]{3,64}$/.test(database))throw new BootstrapError("--database must be a D1 database name");
  const audit=validateBootstrapAudit({operator:values.get("--operator")??"",reason:values.get("--reason")??"",
    operationId:values.get("--operation-id")??randomUUID()});
  return {username,role:role as PlatformRole,database,totp:!noTotp,email:operationalAccountEmail(username),audit};
}

async function confirm(question:string):Promise<boolean> {
  const rl=createInterface({input:process.stdin,output:process.stdout});
  try {
    const answer=await new Promise<string>((resolve,reject)=>{
      rl.once("SIGINT",()=>reject(new BootstrapCancelled()));
      rl.once("close",()=>reject(new BootstrapCancelled()));
      rl.question(`${question} [y/N] `,resolve);
    });
    return answer.trim().toLowerCase()==="y";
  } finally { rl.close(); }
}

async function main() {
  const options=readOptions(process.argv.slice(2));
  if(!process.stdin.isTTY)throw new BootstrapError("Refusing to read a password from a pipe: run this in a terminal");
  preflightWrangler();
  console.log(`Account   : ${options.username}\nRole      : ${options.role}\nDatabase  : ${options.database}`);
  console.log(`Manual operator: ${options.audit.operator}\nReason: ${options.audit.reason}\nOperation ID: ${options.audit.operationId}`);
  console.log(`Second factor: ${options.totp?"enrol a new one":"none"}`);
  console.log("Provisioning briefly blocks database queries during the atomic D1 import.");
  if(!await confirm("Create or re-credential this account?")) {console.log("Nothing was written.");return;}

  // Read the actual ID before sealing. SQL rechecks it within the atomic import.
  const id=existingAccountId(options.database,options.email)??randomUUID();
  const password=await readSecret("New password (not shown): ");
  const again=await readSecret("Repeat it            : ");
  if(password!==again)throw new BootstrapError("The two passwords differ; nothing was written");
  if(!passwordSchema.safeParse(password).success)
    throw new BootstrapError("The password does not meet the policy: 12-200 characters");
  const credential=await hashPassword(password);
  let sealedTotp:string|null=null,secret:string|null=null;
  if(options.totp) {
    const key=process.env.AUTH_MAIL_ENVELOPE_KEY;
    if(!key)throw new BootstrapError("AUTH_MAIL_ENVELOPE_KEY must be in the environment to seal the second factor");
    const { AesGcmSecretProtector }=await import("../lib/auth/secret-protector.ts");
    const protector=await AesGcmSecretProtector.fromBase64Key(process.env.AUTH_MAIL_ENVELOPE_KEY_ID??"k1",key);
    secret=generateTotpSecret();
    sealedTotp=JSON.stringify(await protector.seal(secret,`totp:${id}`));
  }
  const sql=operationalAccountSql({id,username:options.username,role:options.role,email:options.email,
    credential,sealedTotp,now:Date.now(),audit:options.audit});
  const directory=mkdtempSync(join(tmpdir(),"ot-bootstrap-")),file=join(directory,"bootstrap.sql");
  try {
    writeFileSync(file,sql,{mode:0o600});
    executeBootstrapFile(options.database,file);
  } finally {rmSync(file,{force:true});rmdirSync(directory);}

  console.log(`\nDone. ${options.username} can sign in at /sign-in. Operation ID: ${options.audit.operationId}`);
  if(secret) {
    console.log("\nSecond factor - scan this ONCE. This terminal output is sensitive; do not record or share it:");
    console.log(`  ${totpUri(secret,options.username)}\n  manual entry key: ${secret}`);
  }
}

// Importable option parsing for tests; unexpected/provider errors are never echoed.
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error=>{
    console.error(error instanceof BootstrapError?error.message:"Bootstrap failed; no secret details are printed. Check operation ID before retrying.");
    process.exitCode=error instanceof BootstrapCancelled?130:1;
  });
}

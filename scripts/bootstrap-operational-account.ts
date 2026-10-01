import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { writeFileSync, unlinkSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { hashPassword, passwordSchema } from "../lib/auth/password.ts";
import { generateTotpSecret, totpUri } from "../lib/auth/totp.ts";
import { usernameSchema } from "../lib/auth/login-identifier.ts";
import { PLATFORM_ROLES, type PlatformRole } from "../lib/auth/roles.ts";
import { operationalAccountEmail, operationalAccountSql } from "../lib/auth/operational-account.ts";

/**
 * Creates or re-credentials one operational account - the administrator or the
 * guest - without the password existing anywhere it could be read later.
 *
 * The password is typed at this prompt with echo off. It is hashed **here**, by
 * the same scrypt code the application uses, and only the hash reaches the
 * database. It is never written to a file, never passed as an argument (which
 * would put it in the shell history and the process list), never printed, and
 * never sent to a log. Nothing in this script writes it anywhere at all: it
 * lives in one local variable for as long as the derivation takes.
 *
 * The SQL is written to a temporary file outside the repository and deleted
 * immediately afterwards, so the hash does not travel as a command-line argument
 * either. Wrangler prints the command it runs; a hash there is no worse than the
 * hash already being the thing stored, but the password must never be near it.
 *
 * Usage:
 *   npm run account:bootstrap -- --username admin-origin --role admin --database origin-trophy-preview
 *   npm run account:bootstrap -- --username guest --role guest --database origin-trophy-preview --no-totp
 */

type Options={username:string;role:PlatformRole;database:string;totp:boolean;email:string};

function readOptions(argv:string[]):Options {
  const get=(name:string):string|undefined=>{
    const at=argv.indexOf(`--${name}`);
    return at>=0?argv[at+1]:undefined;
  };
  const username=get("username")??"";
  const role=get("role")??"";
  const database=get("database")??"";
  if(!usernameSchema.safeParse(username).success)
    throw new Error("--username must be 3-32 lowercase letters, digits or inner hyphens");
  if(!(PLATFORM_ROLES as readonly string[]).includes(role))
    throw new Error(`--role must be one of ${PLATFORM_ROLES.join(", ")}`);
  if(role==="user")
    throw new Error("--role user is not an operational account; ordinary accounts are created by signing up");
  if(role==="admin"&&argv.includes("--no-totp"))
    throw new Error("An administrator requires a second factor; --no-totp is only for guests");
  if(!/^[a-z0-9-]{3,64}$/.test(database))throw new Error("--database must be a D1 database name");
  return {username,role:role as PlatformRole,database,totp:!argv.includes("--no-totp"),
    email:operationalAccountEmail(username)};
}

/** Reads a line with the terminal's echo off, so nothing appears on screen. */
function readSecret(prompt:string):Promise<string> {
  process.stdout.write(prompt);
  const input=process.stdin;
  const wasRaw=input.isTTY?input.isRaw:false;
  if(input.isTTY)input.setRawMode(true);
  return new Promise(resolve=>{
    let value="";
    const onData=(chunk:Buffer)=>{
      for(const byte of chunk) {
        if(byte===3) { cleanup(); process.stdout.write("\n"); process.exit(130); }
        if(byte===13||byte===10) { cleanup(); process.stdout.write("\n"); resolve(value); return; }
        if(byte===127||byte===8) { value=value.slice(0,-1); continue; }
        value+=String.fromCharCode(byte);
      }
    };
    const cleanup=()=>{
      input.off("data",onData);
      if(input.isTTY)input.setRawMode(wasRaw);
      input.pause();
    };
    input.resume();
    input.on("data",onData);
  });
}

async function confirm(question:string):Promise<boolean> {
  const rl=createInterface({input:process.stdin,output:process.stdout});
  try {
    const answer=await new Promise<string>(resolve=>rl.question(`${question} [y/N] `,resolve));
    return answer.trim().toLowerCase()==="y";
  } finally { rl.close(); }
}


/**
 * The account's own id, read from the database rather than assumed.
 *
 * It matters because the second-factor envelope is bound to the account id: an
 * envelope sealed against a freshly invented id would never open for a row that
 * already exists, and the administrator would be refused for ever with no way to
 * tell why. So a re-credentialling run keeps the row's real id, and only a
 * genuinely new account gets a new one.
 */
function existingAccountId(database:string,email:string):string|null {
  const output=execFileSync("npx",["wrangler","d1","execute",database,"--remote","--json",
    "--command",`SELECT id FROM accounts WHERE email='${email.replace(/'/g,"''")}'`],
    {encoding:"utf8",stdio:["ignore","pipe","inherit"],shell:process.platform==="win32"});
  const start=output.indexOf("[");
  if(start<0)throw new Error("Could not read the account state: wrangler returned no JSON");
  const parsed=JSON.parse(output.slice(start)) as {results?:{id?:unknown}[]}[];
  const found=parsed[0]?.results?.[0]?.id;
  return typeof found==="string"?found:null;
}

async function main() {
  const options=readOptions(process.argv.slice(2));
  console.log(`Account   : ${options.username}`);
  console.log(`Role      : ${options.role}`);
  console.log(`Database  : ${options.database}`);
  console.log(`Second factor: ${options.totp?"enrol a new one":"none"}`);
  if(!await confirm("Create or re-credential this account?")) { console.log("Nothing was written."); return; }

  if(!process.stdin.isTTY)
    throw new Error("Refusing to read a password from a pipe: run this in a terminal");
  const password=await readSecret("New password (not shown): ");
  const again=await readSecret("Repeat it            : ");
  if(password!==again)throw new Error("The two passwords differ; nothing was written");
  const parsed=passwordSchema.safeParse(password);
  if(!parsed.success)throw new Error("The password does not meet the policy: at least 12 characters");

  // The one place the password is used, and the only thing that leaves it.
  const credential=await hashPassword(password);

  const id=existingAccountId(options.database,options.email)??randomUUID();

  let sealedTotp:string|null=null;
  let secret:string|null=null;
  if(options.totp) {
    secret=generateTotpSecret();
    const key=process.env.AUTH_MAIL_ENVELOPE_KEY;
    if(!key)throw new Error("AUTH_MAIL_ENVELOPE_KEY must be in the environment to seal the second factor");
    const { AesGcmSecretProtector }=await import("../lib/auth/secret-protector.ts");
    const protector=await AesGcmSecretProtector.fromBase64Key(process.env.AUTH_MAIL_ENVELOPE_KEY_ID??"k1",key);
    // The same binding the sign-in path opens it with, which is the account id.
    sealedTotp=JSON.stringify(await protector.seal(secret,`totp:${id}`));
  }

  const sql=operationalAccountSql({
    id,username:options.username,role:options.role,email:options.email,
    credential,sealedTotp,now:Date.now(),
  });

  const directory=mkdtempSync(join(tmpdir(),"ot-bootstrap-"));
  const file=join(directory,"bootstrap.sql");
  try {
    writeFileSync(file,sql,{mode:0o600});
    execFileSync("npx",["wrangler","d1","execute",options.database,"--remote","--file",file],
      {stdio:["ignore","inherit","inherit"],shell:process.platform==="win32"});
  } finally { unlinkSync(file); }

  console.log(`\nDone. ${options.username} can sign in at /sign-in with that password.`);
  if(secret) {
    console.log("\nSecond factor - scan this ONCE, it is not stored anywhere readable and is not shown again:");
    console.log(`  ${totpUri(secret,options.username)}`);
    console.log(`  manual entry key: ${secret}`);
  }
}

main().catch(error=>{
  // Never the password, never the hash: only why it stopped.
  console.error(error instanceof Error?error.message:"Bootstrap failed");
  process.exitCode=1;
});

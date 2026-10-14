import {test} from "node:test";
import assert from "node:assert/strict";
import {PassThrough} from "node:stream";
import {DatabaseSync} from "node:sqlite";
import {execFileSync} from "node:child_process";
import {readFileSync,readdirSync,mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
import {readSecret,BootstrapCancelled} from "../lib/auth/bootstrap-terminal.ts";
import {runWrangler,existingAccountId,executeBootstrapFile,preflightWrangler,readWranglerResults} from "../lib/auth/bootstrap-wrangler.ts";
import {operationalAccountSql,validateBootstrapAudit,type OperationalAccountPlan} from "../lib/auth/operational-account.ts";
import {readOptions} from "../scripts/bootstrap-operational-account.ts";
import {hashPassword,verifyPassword,MINIMUM_ITERATIONS} from "../lib/auth/password.ts";
import {AesGcmSecretProtector} from "../lib/auth/secret-protector.ts";

class Terminal extends PassThrough {
  isTTY=true;isRaw=false;
  setRawMode(raw:boolean) {this.isRaw=raw;return this;}
}
function prompt(input=new Terminal()) {
  let output="";
  const promise=readSecret("Secret: ",input,{write(text) {output+=text;}});
  return {input,promise,output:()=>output};
}

test("split UTF-8 accents and emoji preserve the password used by scrypt",async()=>{
  const p=prompt();
  const password="Příliš žluťoučký 🦊🔐";
  // Actual bytes arrive individually, including splits inside 2/4-byte sequences.
  for(const byte of Buffer.from(password+"\r","utf8"))p.input.emit("data",Buffer.from([byte]));
  const value=await p.promise;
  assert.equal(value,password);
  assert.equal(await verifyPassword(password,await hashPassword(value,MINIMUM_ITERATIONS)),true);
  assert.equal(p.output(),"Secret: \n");
});

test("backspace removes an accented grapheme, surrogate pair, or emoji sequence as one character",async()=>{
  const p=prompt();
  for(const chunk of ["correct ","e\u0301","\x7f","👩","\u200d💻","\b","🔐","\x7f","žluťoučký\r"])
    p.input.emit("data",Buffer.from(chunk));
  assert.equal(await p.promise,"correct žluťoučký");
  assert.equal(p.output(),"Secret: \n");
});

for(const raw of [false,true])for(const paused of [false,true]) {
  test(`terminal restores initial raw=${raw} paused=${paused} and existing listeners after Enter`,async()=>{
    const input=new Terminal();input.isRaw=raw;if(paused)input.pause();else input.resume();
    const listener=()=>{};input.on("data",listener);
    const before={data:input.listeners("data"),end:input.listeners("end"),error:input.listeners("error")};
    const p=prompt(input);assert.equal(input.isRaw,true);
    input.emit("data",Buffer.from("long secret password\n"));await p.promise;
    assert.equal(input.isRaw,raw);assert.equal(input.isPaused(),paused);
    for(const name of ["data","end","error"] as const)assert.deepEqual(input.listeners(name),before[name]);
  });
}

for(const event of ["cancel","end","error"] as const) {
  test(`terminal ${event} rejects without leaking the accumulated secret and restores listeners`,async()=>{
    const input=new Terminal();input.pause();const p=prompt(input);
    input.emit("data",Buffer.from("private-password🔐"));
    if(event==="cancel")input.emit("data",Buffer.from([3]));
    else if(event==="end")input.emit("end");
    else input.emit("error",new Error("private-password🔐"));
    await assert.rejects(p.promise,error=>{
      assert.ok(error instanceof Error);assert.ok(!error.message.includes("private-password"));
      if(event==="cancel")assert.ok(error instanceof BootstrapCancelled);
      return true;
    });
    assert.equal(input.isRaw,false);assert.equal(input.isPaused(),true);
    for(const name of ["data","end","error"])assert.equal(input.listenerCount(name),0);
    assert.equal(p.output(),"Secret: \n");
  });
}

test("malformed split UTF-8 fails without replacement characters or secret error output",async()=>{
  const p=prompt();p.input.pause();
  p.input.emit("data",Buffer.from("private-password"));
  p.input.emit("data",Buffer.from([0xc3]));
  p.input.emit("data",Buffer.from([0x0d]));
  await assert.rejects(p.promise,/not valid UTF-8/);
  assert.equal(p.input.isRaw,false);assert.equal(p.input.listenerCount("data"),0);
  assert.equal(p.output(),"Secret: \n");
});

test("Ctrl-C cancels even during an incomplete UTF-8 character and preserves caller listeners",async()=>{
  const input=new Terminal();input.isRaw=true;input.pause();
  const listener=()=>{};input.on("data",listener);const p=prompt(input);
  input.emit("data",Buffer.from("private-password"));
  input.emit("data",Buffer.from([0xf0,0x9f]));
  input.emit("data",Buffer.from([3]));
  await assert.rejects(p.promise,BootstrapCancelled);
  assert.equal(input.isRaw,true);assert.equal(input.isPaused(),true);
  assert.deepEqual(input.listeners("data"),[listener]);
  assert.equal(p.output(),"Secret: \n");
});

test("raw-mode setup failure cleans up without exposing the underlying error",async()=>{
  const input=new Terminal();input.pause();
  input.setRawMode=raw=>{if(raw)throw new Error("private-password");input.isRaw=raw;return input;};
  const p=prompt(input);await assert.rejects(p.promise,/Could not read terminal input/);
  assert.equal(input.isRaw,false);assert.equal(input.isPaused(),true);
  for(const name of ["data","end","error"])assert.equal(input.listenerCount(name),0);
});

test("secret input rejects a pipe before displaying a prompt",async()=>{
  const input=new Terminal();input.isTTY=false;const p=prompt(input);
  await assert.rejects(p.promise,/pipe/);assert.equal(p.output(),"");
});

test("real shell-free Node argv preserves complete SELECT SQL and paths containing spaces",()=>{
  const directory=mkdtempSync(join(tmpdir(),"bootstrap argv with spaces "));
  const entry=join(directory,"fake wrangler entry.cjs"),file=join(directory,"bootstrap input.sql");
  writeFileSync(entry,"console.log(JSON.stringify(process.argv.slice(2)))");
  writeFileSync(file,"-- fixture only");
  try {
    const sql="SELECT id FROM accounts WHERE email='test value@accounts.invalid'";
    const select=["d1","execute","test-db","--remote","--json","--command",sql];
    const execute=["d1","execute","test-db","--remote","--json","--yes","--file",file];
    for(const args of [select,execute]) {
      const output=runWrangler(args,(executable,argv,options)=>{
        assert.equal(executable,process.execPath);assert.equal(argv[0],entry);
        assert.equal(options.shell,false);assert.equal(options.windowsHide,true);
        // An empty piped stdin, not "ignore": with no stdin handle, Node aborts on Windows
        // consoles (libuv UV_HANDLE_CLOSING assertion), found running the CLI in PowerShell.
        assert.deepEqual(options.stdio,["pipe","pipe","pipe"]);assert.equal(options.input,"");
        assert.equal(options.env?.WRANGLER_WRITE_LOGS,"false");
        assert.equal(options.env?.WRANGLER_LOG_SANITIZE,"true");
        assert.equal(options.env?.WRANGLER_SEND_METRICS,"false");
        return execFileSync(executable,argv,options);
      },entry);
      assert.deepEqual(JSON.parse(output),args);
    }
  } finally {unlinkSync(entry);unlinkSync(file);rmdirSync(directory);}
});

test("account lookup and provisioning use the shell-free runner with separate complete argv",()=>{
  const runner:Parameters<typeof runWrangler>[1]=(executable,argv,options)=>{
    assert.equal(executable,process.execPath);assert.equal(options.shell,false);
    assert.deepEqual(argv.slice(1),["d1","execute","test-db","--remote","--json","--command",
      "SELECT id FROM accounts WHERE email='operator''s address@accounts.invalid'"]);
    return JSON.stringify([{success:true,results:[{id:"actual-existing-id"}]}]);
  };
  assert.equal(existingAccountId("test-db","operator's address@accounts.invalid",runner),"actual-existing-id");
  executeBootstrapFile("test-db","C:\\space directory\\bootstrap.sql",(_executable,argv,options)=>{
    assert.equal(options.shell,false);
    assert.deepEqual(argv.slice(1),["d1","execute","test-db","--remote","--json","--yes","--file","C:\\space directory\\bootstrap.sql"]);
    return '[{"success":true,"results":[]}]';
  });
});

test("provider failures and malformed JSON never expose SQL, hashes, or factor values",()=>{
  const leaked="private-password credential-hash factor-secret";
  assert.throws(()=>runWrangler([],()=>{throw new Error(leaked);}),error=>{
    assert.ok(error instanceof Error);assert.ok(!error.message.includes(leaked));return true;
  });
  for(const output of [leaked,'[]','[{"success":false,"error":"'+leaked+'"}]'])
    assert.throws(()=>readWranglerResults(output),/Could not verify Wrangler success/);
  assert.throws(()=>existingAccountId("test-db","guest@accounts.invalid",()=>
    '[{"success":true,"results":[{"id":123}]}]'),/account state/);
});

test("preflight pins the reviewed Wrangler release and bundled source proves the remote import path",()=>{
  preflightWrangler();
  const source=readFileSync("node_modules/wrangler/wrangler-dist/cli.js","utf8");
  const remote=source.slice(source.indexOf("async function executeRemotely("),source.indexOf("async function uploadAndBeginIngestion("));
  assert.match(remote,/if \(input\.file\)/);
  assert.match(remote,/d1ApiPost\(config, accountId, db, "import", \{ action: "init", etag \}\)/);
  assert.match(remote,/if the execution fails to complete, your DB will return to its original state/);
  assert.match(remote,/finalResponse\.status !== "complete"/);
  assert.match(source,/process\.env\.WRANGLER_WRITE_LOGS/);
  const directory=mkdtempSync(join(tmpdir(),"bootstrap preflight "));
  const manifest=join(directory,"package.json");
  try {
    writeFileSync(manifest,JSON.stringify({version:"4.93.0"}));
    assert.throws(()=>preflightWrangler(pathToFileURL(directory+"/")),/reviewed Wrangler/);
  } finally {unlinkSync(manifest);rmdirSync(directory);}
});

const baseArgs=["--username","guest","--role","guest","--database","test-db","--no-totp"];
test("options require nonsecret manual operator and reason, with a traceable operation UUID",()=>{
  assert.throws(()=>readOptions(baseArgs),/--operator/);
  assert.throws(()=>readOptions([...baseArgs,"--operator","fixture operator"]),/--reason/);
  const options=readOptions([...baseArgs,"--operator","Fixture operator","--reason","Approved recovery"]);
  assert.equal(options.audit.operator,"Fixture operator");assert.equal(options.audit.reason,"Approved recovery");
  assert.match(options.audit.operationId,/^[0-9a-f-]{36}$/);
  for(const bad of ["", "contains\nnewline", "x".repeat(501)])
    assert.throws(()=>validateBootstrapAudit({...options.audit,reason:bad}),/--reason/);
  assert.throws(()=>readOptions([...baseArgs,"--password","never-print-this"]),error=>{
    assert.ok(error instanceof Error);assert.equal(error.message,"Unknown or duplicate bootstrap option");return true;
  });
});

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync("drizzle/"+file,"utf8"));
  return sql;
}
// Model the independently verified remote import's all-or-nothing contract.
// BEGIN/COMMIT appear only in the local test adapter, never in the emitted SQL.
function importFile(sql:DatabaseSync,plan:OperationalAccountPlan) {
  sql.exec("BEGIN");
  try {sql.exec(operationalAccountSql(plan));sql.exec("COMMIT");}
  catch(error) {sql.exec("ROLLBACK");throw error;}
}
const PASSWORD="Příliš žluťoučký 🦊🔐";
const credential=await hashPassword(PASSWORD,MINIMUM_ITERATIONS);
const protector=await AesGcmSecretProtector.fromRawKey("test-key",new Uint8Array(32).fill(7));
const factor="JBSWY3DPEHPK3PXP";
const sealed=JSON.stringify(await protector.seal(factor,"totp:actual-account"));
function plan(overrides:Partial<OperationalAccountPlan>={}):OperationalAccountPlan {
  return {id:"actual-account",username:"guest",email:"guest@accounts.invalid",role:"guest",credential,sealedTotp:null,now:1000,
    audit:{operator:"Manual fixture operator",reason:"Approved credential recovery",operationId:crypto.randomUUID()},...overrides};
}
function snapshot(sql:DatabaseSync) {
  return ["accounts","account_credentials","auth_sessions","audit_events"].map(table=>{
    const key=table==="account_credentials"?"account_id":"id";
    return sql.prepare(`SELECT * FROM ${table} ORDER BY ${key}`).all();
  });
}
function liveSession(sql:DatabaseSync) {
  sql.exec("INSERT INTO auth_sessions(id,token_hash,account_id,created_at,expires_at,last_seen_at) VALUES('old-session','digest','actual-account',1000,9000,1000)");
}

test("provisioning audits actual account ID, role, credential, factor and exact revocation count without secrets",async()=>{
  const sql=migratedDatabase();
  try {
    importFile(sql,plan());liveSession(sql);
    const replacement=await hashPassword("another private password",MINIMUM_ITERATIONS);
    const next=plan({role:"admin",sealedTotp:sealed,credential:replacement,now:2000,
      audit:{operator:"Operator O'Neil",reason:"Founder's approved recovery",operationId:crypto.randomUUID()}});
    importFile(sql,next);
    const row=sql.prepare("SELECT * FROM audit_events WHERE id=?").get("bootstrap:"+next.audit.operationId)!;
    assert.equal(row.actor_id,null);assert.equal(row.target_id,"actual-account");
    assert.equal(row.action,"account.operational_provisioned");
    const details=JSON.parse(row.details_json as string);
    assert.deepEqual(details,{source:"trusted_manual_cli",...next.audit,changedFacts:{role:"admin",username:"guest",
      credentialReplaced:true,factor:"enrolled_or_replaced",totpReplayReset:true,sessionsRevoked:1}});
    const auditJson=JSON.stringify(sql.prepare("SELECT * FROM audit_events").all());
    for(const secret of [PASSWORD,"another private password",factor,sealed,credential.hash,credential.salt,replacement.hash,replacement.salt])
      assert.ok(!auditJson.includes(secret));
    assert.equal(await protector.open(JSON.parse(sql.prepare("SELECT totp_secret FROM accounts").get()!.totp_secret as string),"totp:actual-account"),factor);
    assert.equal(sql.prepare("SELECT work_email_verified_at FROM accounts").get()!.work_email_verified_at,null);
    assert.equal(sql.prepare("SELECT revoked_reason FROM auth_sessions").get()!.revoked_reason,"password_changed");
    assert.doesNotMatch(operationalAccountSql(next),/\b(?:BEGIN|COMMIT|ROLLBACK)\b/);
  } finally {sql.close();}
});

for(const existing of [false,true]) {
  test(`final audit failure rolls back ${existing?"role, credential, factor and sessions":"new account and credentials"}`,async()=>{
    const sql=migratedDatabase();
    try {
      if(existing) {importFile(sql,plan({role:"admin",sealedTotp:sealed}));liveSession(sql);sql.exec("UPDATE accounts SET totp_last_used_step=12");}
      const before=snapshot(sql);
      sql.exec("CREATE TRIGGER fail_bootstrap_audit BEFORE INSERT ON audit_events WHEN NEW.action='account.operational_provisioned' BEGIN SELECT RAISE(ABORT,'simulated audit outage'); END");
      const replacement=await hashPassword("another private password",MINIMUM_ITERATIONS);
      assert.throws(()=>importFile(sql,plan({credential:replacement,now:2000})),/simulated audit outage/);
      assert.deepEqual(snapshot(sql),before);
    } finally {sql.close();}
  });
}

test("stale account ID and repeated operation ID fail closed and roll back the whole import",()=>{
  const sql=migratedDatabase();
  try {
    const original=plan({role:"admin",sealedTotp:sealed});importFile(sql,original);liveSession(sql);
    const before=snapshot(sql);
    assert.throws(()=>importFile(sql,plan({id:"wrong-id",role:"admin",sealedTotp:sealed,now:2000})),/NOT NULL/);
    assert.deepEqual(snapshot(sql),before);
    assert.throws(()=>importFile(sql,plan({audit:original.audit,now:3000})),/UNIQUE/);
    assert.deepEqual(snapshot(sql),before);
  } finally {sql.close();}
});

test("a username collision and downstream credential failure leave neither partial accounts nor audit rows",()=>{
  const sql=migratedDatabase();
  try {
    importFile(sql,plan());const before=snapshot(sql);
    assert.throws(()=>importFile(sql,plan({id:"other-id",email:"other@accounts.invalid"})),/UNIQUE/);
    assert.deepEqual(snapshot(sql),before);
    assert.throws(()=>importFile(sql,plan({id:"other-id",username:"other",email:"other@accounts.invalid",credential:{...credential,algorithm:"invalid"}})),/CHECK/);
    assert.deepEqual(snapshot(sql),before);
  } finally {sql.close();}
});

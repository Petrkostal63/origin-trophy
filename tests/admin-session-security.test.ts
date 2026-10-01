import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync, type SQLInputValue} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {AccountService} from "../lib/auth/accounts.ts";
import {SessionService} from "../lib/auth/session.ts";
import {AesGcmSecretProtector} from "../lib/auth/secret-protector.ts";
import {hashPassword,MINIMUM_ITERATIONS} from "../lib/auth/password.ts";
import {totpCode,generateTotpSecret} from "../lib/auth/totp.ts";
import {operationalAccountSql} from "../lib/auth/operational-account.ts";
import type {Database,Statement} from "../lib/preseason/repository.ts";

const NOW=1_700_000_000_000;
const PASSWORD="correct horse battery staple";
const protector=await AesGcmSecretProtector.fromRawKey("test-key",new Uint8Array(32).fill(7));

async function setup(options:{admin?:boolean;factor?:boolean}={}) {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())
    sql.exec(readFileSync("drizzle/"+file,"utf8"));
  const secret=generateTotpSecret();
  const sealed=JSON.stringify(await protector.seal(secret,"totp:account-1"));
  const credential=await hashPassword(PASSWORD,MINIMUM_ITERATIONS);
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at,platform_role,username,totp_secret,totp_enrolled_at) VALUES('account-1','password','admin@example.test','admin@example.test',? ,?,'admin-origin',?,?)")
    .run(NOW,options.admin===false?"user":"admin",options.factor===false?null:sealed,options.factor===false?null:NOW);
  sql.prepare("INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at) VALUES('account-1',?,?,?,?,?)")
    .run(credential.algorithm,credential.iterations,credential.salt,credential.hash,NOW);
  let beforeCommit:(()=>void)|undefined;
  const runInterleaving=()=>{const next=beforeCommit;beforeCommit=undefined;next?.();};
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind:(...v:unknown[])=>prepare(query,v as SQLInputValue[]),
      async first<T>() {return (sql.prepare(query).get(...values)??null) as T|null;},
      async all<T>() {
        if(/^\s*INSERT INTO auth_sessions/.test(query))runInterleaving();
        return {results:sql.prepare(query).all(...values) as T[]};
      }};
  }
  // D1 serializes write batches; avoid artificial nested transactions on the
  // single in-memory SQLite connection while two KDFs run concurrently.
  let tail=Promise.resolve();
  const db:Database={prepare,async batch<T>(statements:Statement[]) {
    const previous=tail;let release=()=>{};
    tail=new Promise<void>(resolve=>{release=resolve;});await previous;
    runInterleaving();sql.exec("BEGIN");
    try {const r=[];for(const s of statements)r.push(await s.all<T>());sql.exec("COMMIT");return r;}
    catch(e){sql.exec("ROLLBACK");throw e;}
    finally{release();}
  }};
  const accounts=new AccountService(db,MINIMUM_ITERATIONS,protector);
  const signIn=async(now=NOW)=>accounts.signIn({email:"admin-origin",password:PASSWORD,
    totpCode:(await totpCode(secret,now))!},now);
  const count=(table:string)=>Number((sql.prepare("SELECT COUNT(*) AS n FROM "+table).get() as {n:number}).n);
  const successes=()=>Number((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='account.signin'").get() as {n:number}).n);
  return {sql,secret,sealed,credential,db,accounts,signIn,count,successes,
    beforeNextCommit:(callback:()=>void)=>{beforeCommit=callback;},sessions:new SessionService(db)};
}

test("an admin missing the second factor cannot authenticate",async()=>{
  const f=await setup({factor:false});
  assert.deepEqual(await f.signIn(),{status:"rejected"});
  assert.equal(f.count("auth_sessions"),0);assert.equal(f.successes(),0);
});

test("bootstrap cannot provision an admin without a sealed second factor",async()=>{
  const f=await setup();
  assert.throws(()=>operationalAccountSql({id:"new-admin",username:"new-admin",role:"admin",
    email:"new-admin@accounts.invalid",audit:{operator:"test fixture operator",reason:"Provisioning regression fixture",operationId:crypto.randomUUID()},
    sealedTotp:null,credential:f.credential,now:NOW}),/second factor/i);
});

test("replaying the accepted TOTP creates neither another session nor another success audit",async()=>{
  const f=await setup();
  assert.equal((await f.signIn()).status,"authenticated");
  assert.deepEqual(await f.signIn(),{status:"rejected"});
  assert.equal(f.count("auth_sessions"),1);assert.equal(f.successes(),1);
});

test("two concurrent attempts using the same TOTP have exactly one winner",async()=>{
  const f=await setup();
  const results=await Promise.all([f.signIn(),f.signIn()]);
  assert.deepEqual(results.map(r=>r.status).sort(),["authenticated","rejected"]);
  assert.equal(f.count("auth_sessions"),1);assert.equal(f.successes(),1);
});

test("a new TOTP step may authenticate independently",async()=>{
  const f=await setup();
  assert.equal((await f.signIn()).status,"authenticated");
  assert.equal((await f.signIn(NOW+30_000)).status,"authenticated");
  assert.equal(f.count("auth_sessions"),2);assert.equal(f.successes(),2);
});

for(const [name,change] of [
  ["disabled",(f:Awaited<ReturnType<typeof setup>>)=>f.sql.prepare("UPDATE accounts SET disabled_at=? WHERE id='account-1'").run(NOW)],
  ["factor replaced",(f:Awaited<ReturnType<typeof setup>>)=>f.sql.prepare("UPDATE accounts SET totp_secret='changed-envelope' WHERE id='account-1'").run()],
  ["role changed",(f:Awaited<ReturnType<typeof setup>>)=>f.sql.prepare("UPDATE accounts SET platform_role='guest' WHERE id='account-1'").run()],
  ["password replaced",(f:Awaited<ReturnType<typeof setup>>)=>f.sql.prepare("UPDATE account_credentials SET hash='changed-hash' WHERE account_id='account-1'").run()],
] as const) {
  test("sign-in rejects if the account is "+name+" before the commit",async()=>{
    const f=await setup();f.beforeNextCommit(()=>{change(f);});
    assert.deepEqual(await f.signIn(),{status:"rejected"});
    assert.equal(f.count("auth_sessions"),0);assert.equal(f.successes(),0);
    const row=f.sql.prepare("SELECT totp_last_used_step AS used FROM accounts WHERE id='account-1'").get() as {used:number|null};
    assert.equal(row.used,null,"a rejected attempt must not consume the factor");
  });
}

test("promotion while signing in cannot bypass the newly enrolled administrator factor",async()=>{
  const f=await setup({admin:false,factor:false});
  f.beforeNextCommit(()=>f.sql.prepare("UPDATE accounts SET platform_role='admin',totp_secret=?,totp_enrolled_at=? WHERE id='account-1'").run(f.sealed,NOW));
  const result=await f.accounts.signIn({email:"admin-origin",password:PASSWORD},NOW);
  assert.deepEqual(result,{status:"rejected"});assert.equal(f.count("auth_sessions"),0);assert.equal(f.successes(),0);
});

test("audit failure rolls back the session and TOTP consumption so a retry works",async()=>{
  const f=await setup();
  f.sql.exec("CREATE TRIGGER fail_signin_audit BEFORE INSERT ON audit_events WHEN NEW.action='account.signin' BEGIN SELECT RAISE(ABORT,'simulated audit outage'); END");
  await assert.rejects(()=>f.signIn(),/simulated audit outage/);
  assert.equal(f.count("auth_sessions"),0);assert.equal(f.successes(),0);
  f.sql.exec("DROP TRIGGER fail_signin_audit");
  assert.equal((await f.signIn()).status,"authenticated");
});

// A consumed future-window step must also prevent an older still-valid code.
test("an accepted future-window code prevents a lower step from authenticating",async()=>{
  const f=await setup();
  const future=(await totpCode(f.secret,NOW+30_000))!;
  assert.equal((await f.accounts.signIn({email:"admin-origin",password:PASSWORD,totpCode:future},NOW)).status,"authenticated");
  assert.deepEqual(await f.signIn(),{status:"rejected"});
  assert.equal(f.count("auth_sessions"),1);assert.equal(f.successes(),1);
});

test("unreadable or inconsistent admin enrollment fails closed without session secrets in audits",async()=>{
  for(const factor of ["not-json",JSON.stringify({version:"bad",keyId:"test-key",nonce:"bad",ciphertext:"bad"}),null]) {
    const f=await setup();f.sql.prepare("UPDATE accounts SET totp_secret=? WHERE id='account-1'").run(factor);
    assert.deepEqual(await f.signIn(),{status:"rejected"});assert.equal(f.count("auth_sessions"),0);
    const audits=JSON.stringify(f.sql.prepare("SELECT details_json FROM audit_events").all());
    assert.ok(!audits.includes(PASSWORD));assert.ok(!audits.includes(f.secret));assert.ok(!audits.includes(f.sealed));
  }
});

test("a missing factor decryption key cannot authenticate an enrolled admin",async()=>{
  const f=await setup();
  assert.deepEqual(await new AccountService(f.db,MINIMUM_ITERATIONS).signIn({email:"admin-origin",password:PASSWORD,
    totpCode:(await totpCode(f.secret,NOW))!},NOW),{status:"rejected"});
  assert.equal(f.count("auth_sessions"),0);
});

test("successful authentication stores only a session digest and non-secret audit identity",async()=>{
  const f=await setup();const result=await f.signIn();assert.equal(result.status,"authenticated");
  if(result.status!=="authenticated")throw new Error("expected authentication");
  const persisted=JSON.stringify(f.sql.prepare("SELECT * FROM auth_sessions").all())+
    JSON.stringify(f.sql.prepare("SELECT details_json FROM audit_events").all());
  assert.ok(!persisted.includes(result.token));assert.ok(!persisted.includes(result.token.split(".")[1]));
  assert.ok(!persisted.includes(PASSWORD));assert.ok(!persisted.includes(f.secret));
  assert.ok(await f.sessions.resolve(result.token,NOW+1));
});


test("the bootstrap CLI refuses --no-totp for admin before any prompt or remote call",()=>{
  const result=spawnSync(process.execPath,["--experimental-strip-types","scripts/bootstrap-operational-account.ts",
    "--username","admin-origin","--role","admin","--database","never-contact-this-db","--no-totp"],
    {encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:10_000});
  assert.equal(result.status,1);assert.match(result.stderr,/administrator requires a second factor/i);
  assert.equal(result.stdout,"");
});

test("the consumed counter database constraint rejects invalid persisted values",async()=>{
  const f=await setup();
  for(const bad of [-1,1.5,"not-a-counter"])
    assert.throws(()=>f.sql.prepare("UPDATE accounts SET totp_last_used_step=? WHERE id='account-1'").run(bad),/CHECK constraint/);
  f.sql.prepare("UPDATE accounts SET totp_last_used_step=0 WHERE id='account-1'").run();
});

test("the replay migration upgrades populated accounts without replacing their credentials",async()=>{
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")&&!f.startsWith("0025_")).sort())
    sql.exec(readFileSync("drizzle/"+file,"utf8"));
  sql.exec("INSERT INTO accounts(id,provider,subject,email,created_at,platform_role) VALUES('existing','password','existing@example.test','existing@example.test',100,'user')");
  const credential=await hashPassword(PASSWORD,MINIMUM_ITERATIONS);
  sql.prepare("INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at) VALUES('existing',?,?,?,?,100)")
    .run(credential.algorithm,credential.iterations,credential.salt,credential.hash);
  const beforeCredential=sql.prepare("SELECT * FROM account_credentials").get();
  const before=sql.prepare("SELECT * FROM accounts").get();
  sql.exec(readFileSync("drizzle/0025_totp_replay.sql","utf8"));
  const after=sql.prepare("SELECT * FROM accounts").get() as Record<string,unknown>;
  assert.equal(after.totp_last_used_step,null);delete after.totp_last_used_step;
  assert.deepEqual(after,before);
  assert.deepEqual(sql.prepare("SELECT * FROM account_credentials").get(),beforeCredential);sql.close();
});

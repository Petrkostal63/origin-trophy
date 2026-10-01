import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync,type SQLInputValue} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {AccountService} from "../lib/auth/accounts.ts";
import {AesGcmSecretProtector} from "../lib/auth/secret-protector.ts";
import {hashPassword,MINIMUM_ITERATIONS} from "../lib/auth/password.ts";
import {generateTotpSecret} from "../lib/auth/totp.ts";
import type {Database,Statement} from "../lib/preseason/repository.ts";

for(const readable of [true,false])test(`MFA ${readable?"invalid":"unreadable"} rejections share the hourly audit bucket`,async()=>{
 const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
 try{
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  function prepare(query:string,values:SQLInputValue[]=[]):Statement{return {bind:(...v:unknown[])=>prepare(query,v as SQLInputValue[]),
   async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};}};}
  const db:Database={prepare,async batch<T>(statements:Statement[]){sql.exec("BEGIN");try{const r=[];for(const s of statements)r.push(await s.all<T>());sql.exec("COMMIT");return r;}catch(e){sql.exec("ROLLBACK");throw e;}}};
  const now=1700000000000,password="a long test-only password",secret=generateTotpSecret();
  const protector=await AesGcmSecretProtector.fromRawKey("test-key",new Uint8Array(32).fill(7));
  const sealed=JSON.stringify(await protector.seal(secret,"totp:actor"));
  const credential=await hashPassword(password,MINIMUM_ITERATIONS);
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at,platform_role,username,totp_secret,totp_enrolled_at) VALUES('actor','password','actor@example.test','actor@example.test',?,'admin','admin-origin',?,?)").run(now,sealed,now);
  sql.prepare("INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at) VALUES('actor',?,?,?,?,?)").run(credential.algorithm,credential.iterations,credential.salt,credential.hash,now);
  const accounts=new AccountService(db,MINIMUM_ITERATIONS,readable?protector:undefined);
  for(const time of [now,now+1])assert.deepEqual(await accounts.signIn({email:"admin-origin",password,totpCode:"not-a-code"},time),{status:"rejected"});
  const rows=sql.prepare("SELECT * FROM audit_events WHERE action='account.signin_rejected'").all();assert.equal(rows.length,1);
  const persisted=JSON.stringify(rows);
  for(const sensitive of [password,credential.hash,secret,"not-a-code"])assert.ok(!persisted.includes(sensitive));
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions").get()?.n,0);
 }finally{sql.close();}
});

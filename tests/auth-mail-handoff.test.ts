import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync,type SQLInputValue} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {AccountService,type AuthMailPurpose,type AuthMailSender} from "../lib/auth/accounts.ts";
import {AesGcmSecretProtector,type SecretProtector} from "../lib/auth/secret-protector.ts";
import {MINIMUM_ITERATIONS} from "../lib/auth/password.ts";
import {installDatabaseClock} from "./helpers/database-clock.ts";
import type {Database,Statement} from "../lib/preseason/repository.ts";

function adapter(sql:DatabaseSync):Database {
  const prepare=(query:string,values:SQLInputValue[]=[]):Statement=>({
    bind(...args:unknown[]){return prepare(query,args as SQLInputValue[]);},
    async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},
    async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};},
  });
  return {prepare,async batch<T>(statements:Statement[]){
    sql.exec("BEGIN");
    try{const rows=[];for(const statement of statements)rows.push(await statement.all<T>());sql.exec("COMMIT");return rows;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}
const protector=await AesGcmSecretProtector.fromRawKey("test-mail-handoff",new Uint8Array(32).fill(8));
const email="handoff@example.test",password="a secure example passphrase";
async function setup(purpose:AuthMailPurpose="password_reset",native=false) {
  const sql=new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync("drizzle/"+file,"utf8"));
  const clock={value:native?Date.now():2000};
  if(!native)installDatabaseClock(sql,()=>clock.value);
  const accounts=new AccountService(adapter(sql),MINIMUM_ITERATIONS);
  await accounts.signUp({email,password},clock.value,"actor");
  const requestId="mail-handoff-request0001";
  const result=purpose==="password_reset"
    ?await accounts.preparePasswordResetFulfilment({kind:"password_reset_request",email,requestId,requestedAt:clock.value},clock.value,protector)
    :await accounts.prepareEmailVerificationFulfilment({kind:"email_verification_request",accountId:"actor",requestId,requestedAt:clock.value},clock.value,protector);
  assert.equal(result.status,"prepared");
  return {sql,clock,accounts,requestId,now:clock.value};
}
function opening(action:()=>void|Promise<void>):SecretProtector {
  return {keyId:protector.keyId,version:protector.version,
    seal:(value,context)=>protector.seal(value,context),
    async open(envelope,context){const value=await protector.open(envelope,context);await action();return value;},
  };
}
function sender(){
  const messages:Parameters<AuthMailSender["send"]>[0][]=[];
  return {messages,service:{async send(message:Parameters<AuthMailSender["send"]>[0]){
    messages.push(message);return {providerMessageId:"test-accepted"};
  }}};
}
const terminal=(sql:DatabaseSync)=>sql.prepare("SELECT state FROM auth_mail_outbox").get()?.state;

for(const purpose of ["password_reset","email_verification"] as const) {
  for(const change of ["disabled","consumed","account-binding","purpose"] as const) {
    test(purpose+" rechecks "+change+" during asynchronous envelope opening",async()=>{
      const {sql,accounts,now}=await setup(purpose);
      try {
        const provider=sender();
        const opened=opening(async()=>{
          if(change==="disabled")sql.exec("UPDATE accounts SET disabled_at=1");
          if(change==="consumed")sql.exec("UPDATE auth_tokens SET consumed_at=1");
          if(change==="account-binding"){
            await accounts.signUp({email:"other@example.test",password},now,"other");
            sql.exec("UPDATE auth_tokens SET account_id='other'");
          }
          if(change==="purpose")sql.exec("UPDATE auth_tokens SET purpose='work_email_verification'");
        });
        assert.deepEqual(await accounts.deliverPendingAuthMail(now,opened,provider.service),
          {delivered:0,failed:0,expired:0,cancelled:1});
        assert.equal(provider.messages.length,0);
        assert.equal(terminal(sql),"cancelled");
      } finally{sql.close();}
    });
  }
}
test("generic verification completed during envelope opening is not mailed again",async()=>{
  const {sql,accounts,now}=await setup("email_verification");
  try {
    const provider=sender();
    await accounts.deliverPendingAuthMail(now,opening(()=>{sql.exec("UPDATE accounts SET email_verified_at=1");}),provider.service);
    assert.equal(provider.messages.length,0);assert.equal(terminal(sql),"cancelled");
    assert.equal(sql.prepare("SELECT work_email_verified_at FROM accounts").get()?.work_email_verified_at,null);
  } finally{sql.close();}
});
for(const state of ["cancelled","delivered","failed"] as const) {
  test("outbox becoming "+state+" while opening is skipped without fabricated delivery counts",async()=>{
    const {sql,accounts,now}=await setup();
    try {
      const provider=sender();
      assert.deepEqual(await accounts.deliverPendingAuthMail(now,opening(()=>{
        sql.prepare("UPDATE auth_mail_outbox SET state=?,delivered_at=CASE WHEN ?='delivered' THEN 2000 ELSE NULL END,provider_message_id=CASE WHEN ?='delivered' THEN 'test-other-drain' ELSE NULL END").run(state,state,state);
      }),provider.service),{delivered:0,failed:0,expired:0,cancelled:0});
      assert.equal(provider.messages.length,0);assert.equal(terminal(sql),state);
    } finally{sql.close();}
  });
}
for(const delta of [-1,0,1]) {
  test("handoff checks authoritative SQL clock at expiry "+delta+" milliseconds",async()=>{
    const {sql,accounts,clock,now}=await setup();
    try {
      sql.exec("UPDATE auth_tokens SET expires_at=3000");
      const provider=sender();
      await accounts.deliverPendingAuthMail(now,opening(()=>{clock.value=3000+delta;}),provider.service);
      assert.equal(provider.messages.length,delta<0?1:0);
      assert.equal(terminal(sql),delta<0?"delivered":"expired");
    } finally{sql.close();}
  });
}
test("native SQL clock rejects a token that expires during envelope opening",async()=>{
  const {sql,accounts,now}=await setup("password_reset",true);
  try {
    const expiry=Date.now()+25;
    sql.prepare("UPDATE auth_tokens SET expires_at=?").run(expiry);
    const provider=sender();
    assert.deepEqual(await accounts.deliverPendingAuthMail(now,opening(async()=>{
      await new Promise(resolve=>setTimeout(resolve,Math.max(0,expiry-Date.now()+15)));
    }),provider.service),{delivered:0,failed:0,expired:1,cancelled:0});
    assert.equal(provider.messages.length,0);assert.equal(terminal(sql),"expired");
  } finally{sql.close();}
});
test("valid encrypted retry preserves the same token, locale and delivery key",async()=>{
  const {sql,accounts,clock,now}=await setup();
  try {
    const messages:Parameters<AuthMailSender["send"]>[0][]=[];
    const retry:AuthMailSender={async send(message){
      messages.push(message);if(messages.length===1)throw new Error("bounded provider failure");
      return {providerMessageId:"test-retry-accepted"};
    }};
    const original=sql.prepare("SELECT envelope_ciphertext,token_id,delivery_key FROM auth_mail_outbox").get();
    assert.deepEqual(await accounts.deliverPendingAuthMail(now,protector,retry),{delivered:0,failed:1,expired:0,cancelled:0});
    clock.value+=100;
    assert.deepEqual(await accounts.deliverPendingAuthMail(clock.value,protector,retry),{delivered:1,failed:0,expired:0,cancelled:0});
    assert.deepEqual(messages[1],messages[0]);
    assert.deepEqual(sql.prepare("SELECT envelope_ciphertext,token_id,delivery_key FROM auth_mail_outbox").get(),original);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM auth_tokens").get()?.n,1);
    assert.ok(!JSON.stringify(sql.prepare("SELECT * FROM auth_mail_outbox").all()).includes(messages[0].token));
    assert.ok(!JSON.stringify(sql.prepare("SELECT details_json FROM audit_events").all()).includes(messages[0].token));
  } finally{sql.close();}
});

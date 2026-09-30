import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import {
  createAccountMailSender, deliverPendingAccountMail, projectAccountMail,
} from "../lib/email/account-mail.ts";
import { recordDeliveryEvent } from "../lib/email/delivery-events.ts";

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}
function adapter(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {
      bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; },
    };
  }
  return {prepare,async batch<T>(statements:Statement[]) {
    sql.exec("BEGIN");
    try {const results=[];for(const s of statements)results.push(await s.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}
const preview={APP_ENV:"production",APP_BASE_URL:"https://origin-trophy.petrko63.workers.dev",
  COMPANY_EMAIL_READY:"true",MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-key"};

function seed(sql:DatabaseSync) {
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at,locale)
    VALUES ('account-1','password','member@example.test','member@example.test',1000,900,'ja')`).run();
}
function event(sql:DatabaseSync,id:string,action:string,at:number) {
  sql.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
    VALUES (?,?,?,?,?,?)`).run(id,"account-1",action,"account-1","{}",at);
}
function transport() {
  const sent:{key:string;body:string}[]=[];
  const fn=(async(_url:string|URL|Request,init?:RequestInit)=>{
    sent.push({key:new Headers(init?.headers).get("Idempotency-Key")??"",body:String(init?.body)});
    return Response.json({id:`mail_${sent.length}`});
  }) as typeof fetch;
  return {sent,fn};
}

test("verified-account event creates one welcome mail with the account locale snapshot",async()=>{
  const sql=migratedDatabase(),db=adapter(sql);seed(sql);
  try {
    event(sql,"email-verified:token-1","account.email_verified",1_000);
    assert.deepEqual(await projectAccountMail(db,1_100),{projected:1,cancelled:0});
    assert.deepEqual(await projectAccountMail(db,1_200),{projected:0,cancelled:0});
    const row=sql.prepare(`SELECT purpose,locale,state,delivery_key AS key FROM account_mail_outbox`).get() as Record<string,unknown>;
    assert.deepEqual({...row},{purpose:"account_welcome",locale:"ja",state:"pending",
      key:"account_mail:email-verified:token-1"});

    // Changing the account preference later must not alter this concrete message.
    sql.prepare("UPDATE accounts SET locale='cs' WHERE id='account-1'").run();
    const t=transport(),sender=createAccountMailSender(preview,{transport:t.fn});
    assert.deepEqual(await deliverPendingAccountMail(db,1_300,sender),{delivered:1,failed:0,cancelled:0,parked:0});
    const body=JSON.parse(t.sent[0].body) as {subject:string;html:string;text:string};
    assert.match(body.subject,/Origin Trophy/);
    assert.match(body.html,/<html lang="ja" dir="ltr">/);
    assert.ok(body.text.includes("https://origin-trophy.petrko63.workers.dev/account"));
  } finally {sql.close();}
});

test("both password-change audit actions produce security mail, while unrelated account events do not",async()=>{
  const sql=migratedDatabase(),db=adapter(sql);seed(sql);
  try {
    event(sql,"password-changed:account-1:2000","account.password_changed",2_000);
    event(sql,"reset-completed:token-2","account.password_reset_completed",2_100);
    event(sql,"signin:session-1","account.signin",2_200);
    assert.deepEqual(await projectAccountMail(db,2_300),{projected:2,cancelled:0});
    const rows=sql.prepare("SELECT purpose,event_at AS eventAt FROM account_mail_outbox ORDER BY event_at").all() as Array<Record<string,unknown>>;
    assert.deepEqual(rows.map(row=>[row.purpose,row.eventAt]),[
      ["security_password_changed",2_000],["security_password_changed",2_100],
    ]);
    const t=transport(),sender=createAccountMailSender(preview,{transport:t.fn});
    await deliverPendingAccountMail(db,2_400,sender);
    for(const request of t.sent) {
      const body=JSON.parse(request.body) as {html:string;text:string};
      assert.match(body.html,/<html lang="ja" dir="ltr">/);
      assert.ok(body.text.includes("/forgot-password"));
    }
  } finally {sql.close();}
});

test("provider delivery events find account service mail too",async()=>{
  const sql=migratedDatabase(),db=adapter(sql);seed(sql);
  try {
    event(sql,"email-verified:token-3","account.email_verified",3_000);
    await projectAccountMail(db,3_100);
    const t=transport(),sender=createAccountMailSender(preview,{transport:t.fn});
    await deliverPendingAccountMail(db,3_200,sender);
    const providerMessageId=sql.prepare("SELECT provider_message_id AS id FROM account_mail_outbox").get()?.id as string;
    assert.deepEqual(await recordDeliveryEvent(db,"svix-welcome-1",{
      type:"email.delivered",occurredAt:3_300,providerMessageId,bounce:null,
    },3_301),{status:"recorded",matched:true});
    assert.equal(sql.prepare("SELECT delivery_status AS s FROM account_mail_outbox").get()?.s,"delivered");
  } finally {sql.close();}
});

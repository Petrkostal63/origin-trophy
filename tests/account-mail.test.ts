import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import {
  createAccountMailSender, deliverPendingAccountMail, projectAccountMail,
  MAX_ACCOUNT_MAIL_AGE_MS,
} from "../lib/email/account-mail.ts";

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

function transportRecorder() {
  const calls:{key:string;body:{subject:string;text:string;html:string}}[]=[];
  const transport=(async(_url:string|URL|Request,init?:RequestInit)=>{
    calls.push({key:new Headers(init?.headers).get("Idempotency-Key")??"",
      body:JSON.parse(String(init?.body))});
    return Response.json({id:"re_welcome_1"});
  }) as typeof fetch;
  return {calls,transport};
}

function seedAccount(sql:DatabaseSync,id:string,email:string,locale:string,verifiedAt:number,disabled=false) {
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,disabled_at,created_at,preferred_locale)
    VALUES (?,'password',?,?,?,?,?,?)`).run(id,email,email,verifiedAt,disabled?verifiedAt:null,verifiedAt-1,locale);
}

function verifiedEvent(sql:DatabaseSync,id:string,accountId:string,at:number) {
  sql.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
    VALUES (?,?, 'account.email_verified',?,'{}',?)`).run(id,accountId,accountId,at);
}

test("verified account produces one localized durable welcome mail",async()=>{
  const sql=migratedDatabase();
  try {
    const db=adapter(sql); const now=Date.UTC(2026,8,30,12,0);
    seedAccount(sql,"account-1","member@example.org","de",now-10_000);
    verifiedEvent(sql,"email-verified:token-1","account-1",now-10_000);

    assert.deepEqual(await projectAccountMail(db,now),{projected:1,cancelled:0});
    assert.deepEqual(await projectAccountMail(db,now+1),{projected:0,cancelled:0});

    const row=sql.prepare(`SELECT purpose,locale,state FROM account_mail_outbox`).get() as Record<string,unknown>;
    assert.deepEqual({...row},{purpose:"account_welcome",locale:"de",state:"pending"});

    const mail=transportRecorder();
    const sent=await deliverPendingAccountMail(db,now+2,createAccountMailSender(preview,{transport:mail.transport}));
    assert.deepEqual(sent,{delivered:1,failed:0,cancelled:0,parked:0});
    assert.equal(mail.calls.length,1);
    assert.equal(mail.calls[0].key,"account_mail:email-verified:token-1");
    assert.match(mail.calls[0].body.html,/<html lang="de" dir="ltr">/);
    assert.match(mail.calls[0].body.text,/https:\/\/origin-trophy\.petrko63\.workers\.dev\/account/);

    const delivered=sql.prepare(`SELECT state,provider_message_id AS providerId,template_version AS version
      FROM account_mail_outbox`).get() as Record<string,unknown>;
    assert.deepEqual({...delivered},{state:"delivered",providerId:"re_welcome_1",version:"account_welcome.v1"});
  } finally {sql.close();}
});

test("multiple verification events still produce at most one welcome per account",async()=>{
  const sql=migratedDatabase();
  try {
    const db=adapter(sql); const now=100_000;
    seedAccount(sql,"account-1","member@example.org","cs",90_000);
    verifiedEvent(sql,"email-verified:token-a","account-1",90_000);
    verifiedEvent(sql,"email-verified:token-b","account-1",91_000);
    assert.deepEqual(await projectAccountMail(db,now),{projected:1,cancelled:0});
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM account_mail_outbox").get() as {n:number}).n,1);
  } finally {sql.close();}
});

test("disabled, suppressed and stale welcome events never send",async()=>{
  const sql=migratedDatabase();
  try {
    const db=adapter(sql); const now=MAX_ACCOUNT_MAIL_AGE_MS+200_000;
    seedAccount(sql,"disabled","disabled@example.org","fr",now-10_000,true);
    verifiedEvent(sql,"email-verified:disabled","disabled",now-10_000);

    seedAccount(sql,"stale","stale@example.org","ja",1_000);
    verifiedEvent(sql,"email-verified:stale","stale",1_000);

    assert.deepEqual(await projectAccountMail(db,now),{projected:0,cancelled:1});
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM account_mail_outbox WHERE account_id='stale'").get() as {n:number}).n,0);

    seedAccount(sql,"suppressed","suppressed@example.org","es",now-5_000);
    verifiedEvent(sql,"email-verified:suppressed","suppressed",now-5_000);
    assert.deepEqual(await projectAccountMail(db,now),{projected:1,cancelled:0});
    sql.prepare(`INSERT INTO mail_suppressions(email,reason,source_event_id,created_at)
      VALUES ('suppressed@example.org','bounced','evt',?)`).run(now);

    const mail=transportRecorder();
    assert.deepEqual(await deliverPendingAccountMail(db,now+1,createAccountMailSender(preview,{transport:mail.transport})),
      {delivered:0,failed:0,cancelled:1,parked:0});
    assert.equal(mail.calls.length,0);
  } finally {sql.close();}
});

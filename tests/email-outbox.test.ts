import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync,type SQLInputValue} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {EmailOutboxRepository} from "../lib/email/outbox.ts";
import type {Database,Statement} from "../lib/preseason/repository.ts";

function setup(){
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  function prepare(query:string,values:SQLInputValue[]=[]):Statement{return{
    bind(...args:unknown[]){return prepare(query,args as SQLInputValue[]);},
    async first<T>(){return(sql.prepare(query).get(...values)??null)as T|null;},
    async all<T>(){return{results:sql.prepare(query).all(...values)as T[]};},
  };}
  const db:Database={prepare,async batch<T>(statements:Statement[]){sql.exec("BEGIN");try{const result=[];for(const statement of statements)result.push(await statement.all<T>());sql.exec("COMMIT");return result;}catch(error){sql.exec("ROLLBACK");throw error;}}};
  return{sql,repo:new EmailOutboxRepository(db)};
}

const intent={id:"mail-1",deduplicationKey:"account:welcome:1",kind:"account_welcome",templateKey:"account-welcome",templateVersion:1,
  recipientEmail:"Member@Example.org",relatedType:"account",relatedId:"account-1",renderData:{displayName:"Member"},createdAt:100};

test("outbox intent is immutable, normalized and rejects secret-bearing render data",async()=>{
  const{sql,repo}=setup();try{
    assert.deepEqual(await repo.enqueue(intent),{id:"mail-1",state:"pending"});
    assert.deepEqual(await repo.enqueue({...intent,id:"replay"}),{id:"mail-1",state:"pending"});
    assert.equal(sql.prepare("SELECT recipient_email AS email FROM outbox").get()?.email,"member@example.org");
    await assert.rejects(repo.enqueue({...intent,id:"conflict",templateVersion:2}),/Conflicting email intent replay/);
    await assert.rejects(repo.enqueue({...intent,id:"secret",deduplicationKey:"secret-intent",renderData:{resetToken:"never-store"}}));
  }finally{sql.close();}
});

test("lease prevents concurrent sends and accepted is distinct from delivered",async()=>{
  const{sql,repo}=setup();try{
    await repo.enqueue(intent);
    assert.equal((await repo.claim("mail-1","worker-a",100))?.recipientEmail,"member@example.org");
    assert.equal(await repo.claim("mail-1","worker-b",101),null);
    await assert.rejects(repo.markAccepted("mail-1","worker-b","resend","provider-1",102),/lease lost/);
    await repo.markAccepted("mail-1","worker-a","resend","provider-1",102);
    assert.equal(sql.prepare("SELECT state FROM outbox").get()?.state,"accepted");
    const delivered={id:"delivery-1",provider:"resend" as const,providerEventId:"event-1",providerMessageId:"provider-1",kind:"delivered" as const,occurredAt:110,receivedAt:111,payloadHash:"a".repeat(64)};
    await repo.recordVerifiedDelivery(delivered);await repo.recordVerifiedDelivery({...delivered,id:"delivery-replay"});
    assert.equal(sql.prepare("SELECT state FROM outbox").get()?.state,"delivered");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM email_delivery_events").get()?.n,1);
    await assert.rejects(repo.recordVerifiedDelivery({...delivered,id:"delivery-conflict",kind:"bounced",payloadHash:"b".repeat(64)}),/Conflicting delivery event replay/);
    assert.equal(sql.prepare("SELECT state FROM outbox").get()?.state,"delivered");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM email_suppressions").get()?.n,0);
  }finally{sql.close();}
});

test("retry leases recover safely and bounce suppresses future intents",async()=>{
  const{sql,repo}=setup();try{
    await repo.enqueue(intent);await repo.claim("mail-1","worker-a",100,1_000);
    const retry=await repo.markFailure("mail-1","worker-a","retryable",101);
    assert.deepEqual(retry,{state:"retry",nextAttemptAt:30_101,retryCount:1});
    assert.equal(await repo.claim("mail-1","early",30_100),null);
    await repo.claim("mail-1","worker-b",30_101);await repo.markAccepted("mail-1","worker-b","resend","provider-2",30_102);
    await repo.recordVerifiedDelivery({id:"bounce-1",provider:"resend",providerEventId:"bounce-event",providerMessageId:"provider-2",kind:"bounced",occurredAt:31_000,receivedAt:31_001,payloadHash:"c".repeat(64)});
    assert.equal(sql.prepare("SELECT state FROM outbox").get()?.state,"bounced");
    assert.equal(sql.prepare("SELECT reason FROM email_suppressions WHERE email='member@example.org'").get()?.reason,"bounced");
    const suppressed=await repo.enqueue({...intent,id:"mail-2",deduplicationKey:"account:welcome:2",createdAt:32_000});
    assert.equal(suppressed.state,"suppressed");
    assert.equal(await repo.claim("mail-2","worker-c",32_001),null);
  }finally{sql.close();}
});

test("outbox migration preserves legacy rows with safe defaults",()=>{
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  try{
    const files=readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
    for(const file of files.slice(0,5))sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
    sql.prepare("INSERT INTO outbox(id,deduplication_key,kind,payload_json,state,created_at) VALUES (?,?,?,?,?,?)").run("legacy","legacy-key","legacy-kind","{}","pending",9);
    sql.exec(readFileSync(`drizzle/${files[5]}`,"utf8"));
    const row=sql.prepare("SELECT template_key AS templateKey,template_version AS templateVersion,recipient_email AS recipientEmail,updated_at AS updatedAt FROM outbox WHERE id='legacy'").get();
    assert.equal(row?.templateKey,"legacy");assert.equal(row?.templateVersion,1);assert.equal(row?.recipientEmail,"");assert.equal(row?.updatedAt,9);
  }finally{sql.close();}
});

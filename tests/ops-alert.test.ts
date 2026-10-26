import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { MAX_ALERT_ATTEMPTS, opsIssues, runOpsAlert, type OpsAlertSend } from "../lib/email/ops-alert.ts";

/** The founder's daily alert: only when something needs attention, at most one a day, retried when sending fails. */
function migrated() {
  const sql=new DatabaseSync(":memory:");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}
function adapter(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; }};
  }
  return {prepare,async batch<T>(statements:Statement[]) { const out=[];for(const s of statements)out.push(await s.all<T>());return out; }};
}
const NOW=Date.UTC(2026,9,26,8,0);
const recorder=(fail=false)=>{const sent:Parameters<OpsAlertSend>[0][]=[];
  const send:OpsAlertSend=async message=>{if(fail)throw new Error("down");sent.push(message);return `re_${sent.length}`;};return {sent,send};};
const failedEvent=(sql:DatabaseSync,id:string,at:number)=>sql.prepare(`INSERT INTO webhook_inbox(provider_event_id,type,object_id,mode,payload_hash,created_at,received_at,state)
  VALUES (?,'checkout.session.completed','o','live','h',?,?,'failed')`).run(id,at,at);

test("a healthy site sends nothing and records nothing",async()=>{
  const sql=migrated();const {sent,send}=recorder();
  assert.deepEqual(await runOpsAlert(adapter(sql),NOW,send),{status:"healthy"});
  assert.equal(sent.length,0);
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM ops_alerts").get() as {n:number}).n,0);
});

test("a failed payment event mails the founder once that day, with what is wrong",async()=>{
  const sql=migrated();const db=adapter(sql);const {sent,send}=recorder();
  failedEvent(sql,"evt_1",NOW-60_000);
  assert.deepEqual(await runOpsAlert(db,NOW,send),{status:"sent"});
  assert.deepEqual(await runOpsAlert(db,NOW+60_000,send),{status:"already_sent"});
  assert.equal(sent.length,1);
  assert.equal(sent[0].key,"ops-alert:2026-10-26");
  assert.match(sent[0].text,/1 payment event\(s\) failed/);
  failedEvent(sql,"evt_2",NOW+DAYMS());
  assert.deepEqual(await runOpsAlert(db,NOW+DAYMS()+1000,send),{status:"sent"},"a new day may alert again");
});
function DAYMS(){return 86_400_000;}

test("a failed send is retried on later runs, then given up",async()=>{
  const sql=migrated();const db=adapter(sql);
  failedEvent(sql,"evt_1",NOW-60_000);
  const down=recorder(true);
  for(let i=0;i<MAX_ALERT_ATTEMPTS;i++)assert.deepEqual(await runOpsAlert(db,NOW+i,down.send),{status:"failed"});
  assert.deepEqual(await runOpsAlert(db,NOW+99,down.send),{status:"gave_up"});
});

test("each signal has its own line",()=>{
  assert.deepEqual(opsIssues({paymentFailed:0,paymentStuck:0,rankingBehind:0,mailFailed:0,applicationsWaiting:0}),[]);
  assert.equal(opsIssues({paymentFailed:1,paymentStuck:2,rankingBehind:3,mailFailed:4,applicationsWaiting:5}).length,5);
});

test("a payment failure that starts after the day's alert gets one follow-up that day (review of #182, F2)",async()=>{
  const sql=migrated();const db=adapter(sql);const {sent,send}=recorder();
  // First alert of the day: one failed payment event.
  failedEvent(sql,"evt_1",NOW-60_000);
  assert.deepEqual(await runOpsAlert(db,NOW,send),{status:"sent"});
  assert.deepEqual(await runOpsAlert(db,NOW+1000,send),{status:"already_sent"},"nothing new");
  // Later the same day another fails: the count changes, one follow-up goes out.
  failedEvent(sql,"evt_2",NOW+HOURS(3));
  assert.deepEqual(await runOpsAlert(db,NOW+HOURS(3)+1000,send),{status:"sent"});
  assert.match(sent[1].subject,/follow-up/);
  failedEvent(sql,"evt_3",NOW+HOURS(5));
  assert.deepEqual(await runOpsAlert(db,NOW+HOURS(5)+1000,send),{status:"already_sent"},"at most one follow-up a day");
  assert.equal(sent.length,2);
});
function HOURS(n:number){return n*3_600_000;}

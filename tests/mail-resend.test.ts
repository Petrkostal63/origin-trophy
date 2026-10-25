import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { FailedMailService } from "../lib/email/resend-failed.ts";

const NOW=1_800_000_000_000;

function setup() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  for(const [id,disabled] of [["operator",null],["reviewer",null],["applicant",null],["gone",NOW]] as const)
    sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at,disabled_at) VALUES (?,?,?,?,?,?,?,?)")
      .run(id,"password",`${id}@ot.test`,`${id}@ot.test`,1,1,1,disabled);
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('operator','operator',1),('reviewer','reviewer',1)").run();
  const mail=(id:string,state:string,account="applicant",email="applicant@ot.test")=>sql.prepare(`INSERT INTO application_mail_outbox
    (id,event_id,application_id,company_id,account_id,purpose,recipient_email,company_name,delivery_key,state,attempts,event_at,created_at,updated_at,delivered_at)
    VALUES (?,?,?,?,?,'application_approved',?,'Acme',?,?,8,1,1,?,?)`).run(id,`ev-${id}`,"app","co",account,email,`key-${id}`,state,NOW-1000,state==="delivered"?NOW-2000:null);
  mail("failed-1","failed"); mail("sent-1","delivered"); mail("failed-gone","failed","gone","gone@ot.test");
  mail("failed-bounced","failed","applicant","bounced@ot.test");
  sql.prepare("INSERT INTO mail_suppressions(email,reason,source_event_id,created_at) VALUES ('bounced@ot.test','bounced','e',1)").run();
  const db:Database={
    prepare(query:string){const make=(values:SQLInputValue[]):Statement=>({bind:(...a:unknown[])=>make(a as SQLInputValue[]),
      async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},
      async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};}});return make([]);},
    async batch<T>(statements:Statement[]){sql.exec("BEGIN");try{const r=[];for(const s of statements)r.push(await s.all<T>());sql.exec("COMMIT");return r;}catch(e){sql.exec("ROLLBACK");throw e;}},
  };
  return {sql,service:new FailedMailService(db)};
}
const row=(sql:DatabaseSync,id:string)=>({...sql.prepare("SELECT state,attempts,last_error_at FROM application_mail_outbox WHERE id=?").get(id)});
const audits=(sql:DatabaseSync)=>sql.prepare("SELECT action,actor_id,target_id,details_json FROM audit_events").all().map(r=>({...r}));

test("only resendable failed mail is listed: not delivered, not suppressed, not for a disabled account",async()=>{
  const {service}=setup();
  assert.deepEqual((await service.list("operator")).map(m=>m.id),["failed-1"]);
  await assert.rejects(()=>service.list("reviewer"),/Platform access denied/);
});

test("an operator puts a failed mail back to pending with one audit event carrying the reason",async()=>{
  const {sql,service}=setup();
  assert.deepEqual(await service.resend("operator","failed-1","Customer fixed their mailbox",NOW),{status:"requeued"});
  assert.deepEqual(row(sql,"failed-1"),{state:"pending",attempts:0,last_error_at:null});
  assert.deepEqual(audits(sql),[{action:"mail.resend_requested",actor_id:"operator",target_id:"failed-1",
    details_json:JSON.stringify({outbox:"application_mail_outbox",reason:"Customer fixed their mailbox"})}]);
  assert.deepEqual(await service.resend("operator","failed-1","again",NOW+1),{status:"rejected",reason:"not_found"},"a second resend of a pending row does nothing");
  assert.equal(audits(sql).length,1);
});

test("refusals write nothing: wrong role, delivered, suppressed, disabled account, missing reason",async()=>{
  const {sql,service}=setup();
  assert.deepEqual(await service.resend("reviewer","failed-1","x",NOW),{status:"rejected",reason:"forbidden"});
  assert.deepEqual(await service.resend("operator","failed-1","  ",NOW),{status:"rejected",reason:"invalid_request"});
  for(const id of ["sent-1","failed-bounced","failed-gone","nope"])
    assert.deepEqual(await service.resend("operator",id,"try",NOW),{status:"rejected",reason:"not_found"},id);
  assert.equal(row(sql,"failed-1").state,"failed");
  assert.deepEqual(audits(sql),[]);
});

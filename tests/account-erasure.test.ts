import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { eraseDueAccounts } from "../lib/auth/erasure.ts";
import { DELETION_GRACE_PERIOD_MS } from "../lib/auth/lifecycle.ts";

/** Erasure after the 30-day grace period: personal data gone, money and audit kept, sole owners held back. */
function setup() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; }};
  }
  const db:Database={prepare,async batch<T>(s:Statement[]){sql.exec("BEGIN");try{const out=[];for(const x of s)out.push(await x.all<T>());sql.exec("COMMIT");return out;}catch(e){sql.exec("ROLLBACK");throw e;}}};
  return {sql,db};
}
const NOW=Date.UTC(2027,2,1);
const requested=(sql:DatabaseSync,id:string,at:number)=>{
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at) VALUES (?,'password',?,?,1,1)`).run(id,id,`${id}@p.test`);
  sql.prepare("UPDATE accounts SET lifecycle_state='deletion_requested',disabled_at=?,deletion_requested_at=? WHERE id=?").run(at,at,id);
};

test("an account past the grace period loses its personal data; its People entry and photo go, the audit stays", async () => {
  const {sql,db}=setup();
  requested(sql,"gone",NOW-DELETION_GRACE_PERIOD_MS-1);
  requested(sql,"waiting",NOW-1000);
  sql.prepare("INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,created_at) VALUES ('r1','gone','Quiet Name','quietname',1,1)").run();
  sql.prepare(`INSERT INTO person_profiles(account_id,reservation_id,display_name,country,category,adult_attested_at,self_attested_at,state,created_at,updated_at)
    VALUES ('gone','r1','Quiet Name','CZ','music',1,1,'pending',1,1)`).run();
  sql.prepare(`INSERT INTO person_portraits(id,account_id,mime_type,width,height,byte_size,checksum,bytes,state,rights_attested_at,created_at,updated_at)
    VALUES ('p1','gone','image/png',64,64,3,'c',X'010203','pending',1,1,1)`).run();
  assert.deepEqual(await eraseDueAccounts(db,NOW),{erased:1,blocked:0,failed:0});
  const account=sql.prepare("SELECT email,lifecycle_state AS state FROM accounts WHERE id='gone'").get() as {email:string;state:string};
  assert.equal(account.state,"deletion_completed");
  assert.match(account.email,/@accounts\.invalid$/);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM person_portraits").get()?.n,0);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM person_profiles").get()?.n,0);
  assert.equal((sql.prepare("SELECT display_name AS d FROM person_name_reservations").get() as {d:string}).d,"Deleted");
  assert.equal(sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='account.erased'").get()?.n,1);
  assert.equal((sql.prepare("SELECT lifecycle_state AS s FROM accounts WHERE id='waiting'").get() as {s:string}).s,"deletion_requested");
  assert.deepEqual(await eraseDueAccounts(db,NOW+1),{erased:0,blocked:0,failed:0},"never twice");
});

test("the only owner of a company is held back until ownership is transferred", async () => {
  const {sql,db}=setup();
  requested(sql,"owner",NOW-DELETION_GRACE_PERIOD_MS-1);
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
    VALUES ('c','c','C','C s.r.o.','1','c.test','CZ','Retail','',1,'verified')`).run();
  sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('c','owner','owner',1)").run();
  assert.deepEqual(await eraseDueAccounts(db,NOW),{erased:0,blocked:1,failed:0});
});

test("review of #187: TOTP and login name, drafts, mail addresses and consents go; pending mail is cancelled; a co-owner frees the owner", async () => {
  const {sql,db}=setup();
  requested(sql,"u",NOW-DELETION_GRACE_PERIOD_MS-1);
  requested(sql,"co",NOW);
  sql.prepare("UPDATE accounts SET totp_secret='SECRET',totp_enrolled_at=1 WHERE id='u'").run();
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
    VALUES ('c','c','C','C s.r.o.','1','c.test','CZ','Retail','',1,'verified')`).run();
  sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('c','u','owner',1),('c','co','owner',1)").run();
  sql.prepare(`INSERT INTO email_consents(id,account_id,email,purpose,status,policy_version,source,granted_at,created_at) VALUES ('ec','u','u@p.test','newsletter','granted','v','form',1,1)`).run();
  sql.prepare(`INSERT INTO weekly_recap_outbox(id,week,company_id,account_id,recipient_email,company_name,rank,clicks,state,attempts,created_at,updated_at)
    VALUES ('w','2027-W08','c','u','U@p.test','C',1,0,'pending',0,1,1)`).run();
  assert.deepEqual(await eraseDueAccounts(db,NOW),{erased:1,blocked:0,failed:0});
  const account=sql.prepare("SELECT totp_secret AS t,username AS u FROM accounts WHERE id='u'").get() as {t:unknown;u:unknown};
  assert.equal(account.t,null);assert.equal(account.u,null);
  const mail=sql.prepare("SELECT recipient_email AS e,state FROM weekly_recap_outbox").get() as {e:string;state:string};
  assert.match(mail.e,/@accounts\.invalid$/);assert.equal(mail.state,"cancelled");
  const consent=sql.prepare("SELECT email,status FROM email_consents").get() as {email:string;status:string};
  assert.match(consent.email,/@consents\.invalid$/);assert.equal(consent.status,"revoked");
  assert.equal(sql.prepare("SELECT count(*) AS n FROM memberships WHERE account_id='u'").get()?.n,0);
});

test("re-review of #187: two consents of one purpose do not stop erasure", async () => {
  const {sql,db}=setup();
  requested(sql,"u",NOW-DELETION_GRACE_PERIOD_MS-1);
  sql.prepare(`INSERT INTO email_consents(id,account_id,email,purpose,status,policy_version,source,granted_at,created_at)
    VALUES ('c1','u','old@p.test','newsletter','granted','v','form',1,1),('c2',NULL,'u@p.test','newsletter','granted','v','form',1,1)`).run();
  assert.deepEqual(await eraseDueAccounts(db,NOW),{erased:1,blocked:0,failed:0});
  assert.equal(sql.prepare("SELECT count(*) AS n FROM email_consents WHERE email LIKE '%@consents.invalid' AND status='revoked'").get()?.n,2);
});

test("operators see a held-back sole owner in the overview", async () => {
  const {sql,db}=setup();
  requested(sql,"owner",NOW-DELETION_GRACE_PERIOD_MS-1);
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
    VALUES ('c','c','Kovárna','Kovárna s.r.o.','1','c.test','CZ','Retail','',1,'verified')`).run();
  sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('c','owner','owner',1)").run();
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at) VALUES ('op','password','op','op@p.test',1,1,1)").run();
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('op','reviewer',1),('op','operator',1)").run();
  const { OverviewService }=await import("../lib/admin/overview.ts");
  const overview=await new OverviewService(db).read("op",NOW);
  assert.deepEqual(overview.operations?.erasureBlocked.map(r=>r.companyName),["Kovárna"]);
});

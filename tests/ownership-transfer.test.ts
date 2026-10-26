import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { ownershipTransferSql, type OwnershipTransferPlan } from "../lib/business/ownership-transfer.ts";
import { readTransferOptions } from "../scripts/transfer-company-owner.ts";

/**
 * Operator ownership transfer (founder decision 2026-10-26): atomic, gated on
 * the named previous owner, never leaves zero or two owners, requires a new
 * owner who can pass company authorization, and always audited.
 */
function migrated() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  const account=(id:string,more="")=>sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at${more?",disabled_at":""})
    VALUES (?,'password',?,?,1,1${more?",1":""})`).run(id,id,`${id}@acme.test`);
  account("old"); account("new"); account("off","disabled");
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
    VALUES ('co','acme','Acme','Acme s.r.o.','CZ1','acme.test','CZ','Manufacturing','',1,'verified')`).run();
  sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('co','old','owner',1)").run();
  const draft=(account:string,state="verified")=>sql.prepare(`INSERT INTO business_application_drafts(id,account_id,domain,work_email,
    work_email_state,work_email_verified_at,claim_generation_id,created_at,updated_at) VALUES (?,?,'acme.test',?,?,?,'g',1,1)`)
    .run(`d-${account}`,account,`${account}@acme.test`,state,state==="verified"?5:null);
  return {sql,draft};
}
/** D1 import owns rollback; locally the file runs in one transaction. */
function run(sql:DatabaseSync,text:string) {
  sql.exec("BEGIN");
  try {sql.exec(text);sql.exec("COMMIT");return true;} catch {sql.exec("ROLLBACK");return false;}
}
const plan=(more:Partial<OwnershipTransferPlan>={}):OwnershipTransferPlan=>({company:"acme",fromEmail:"old@acme.test",
  toEmail:"new@acme.test",previous:"admin",now:100,audit:{operator:"Petr",reason:"Owner left",operationId:"0b0e8a3a-6b1f-4d43-9a3e-1f2a3b4c5d6e"},...more});
const members=(sql:DatabaseSync)=>sql.prepare("SELECT account_id AS a,role FROM memberships WHERE company_id='co' ORDER BY account_id").all()
  .map(r=>`${String(r.a)}:${String(r.role)}`);

test("the new owner takes over, the previous one stays as admin, a claim is written and the transfer is audited",()=>{
  const {sql,draft}=migrated(); draft("new");
  assert.equal(run(sql,ownershipTransferSql(plan())),true);
  assert.deepEqual(members(sql),["new:owner","old:admin"]);
  assert.equal((sql.prepare("SELECT work_email FROM business_work_email_claims WHERE account_id='new'").get() as {work_email:string}).work_email,"new@acme.test");
  const audit=sql.prepare("SELECT action,target_id,details_json FROM audit_events WHERE action='company.owner_transferred'").get() as {target_id:string;details_json:string};
  assert.equal(audit.target_id,"co");
  assert.deepEqual(JSON.parse(audit.details_json),{source:"trusted_manual_cli",operator:"Petr",reason:"Owner left",
    operationId:"0b0e8a3a-6b1f-4d43-9a3e-1f2a3b4c5d6e",from:"old",to:"new",previousOwner:"admin"});
  assert.equal(run(sql,ownershipTransferSql(plan())),false,"replaying the same operation is refused: old no longer owns it");
  assert.deepEqual(members(sql),["new:owner","old:admin"]);
});

test("removing the previous owner leaves exactly one owner",()=>{
  const {sql,draft}=migrated(); draft("new");
  assert.equal(run(sql,ownershipTransferSql(plan({previous:"remove"}))),true);
  assert.deepEqual(members(sql),["new:owner"]);
});

test("refused and nothing written: no verified mailbox, disabled target, wrong previous owner, unknown company",()=>{
  const {sql,draft}=migrated(); draft("new","pending"); draft("off");
  const before=()=>[members(sql),sql.prepare("SELECT COUNT(*) AS n FROM business_work_email_claims").get(),
    sql.prepare("SELECT COUNT(*) AS n FROM audit_events").get()];
  const start=JSON.stringify(before());
  for(const p of [plan(),plan({toEmail:"off@acme.test"}),plan({fromEmail:"new@acme.test",toEmail:"old@acme.test"}),plan({company:"nope"})]) {
    assert.equal(run(sql,ownershipTransferSql(p)),false,JSON.stringify(p));
    assert.equal(JSON.stringify(before()),start);
  }
});

test("bad input is refused before anything is contacted",()=>{
  assert.throws(()=>ownershipTransferSql(plan({toEmail:"old@acme.test"})),/different/);
  assert.throws(()=>ownershipTransferSql(plan({company:"Acme'; DROP"})),/slug/);
  assert.throws(()=>ownershipTransferSql(plan({previous:"viewer" as "admin"})),/previous-owner/);
  assert.throws(()=>ownershipTransferSql(plan({audit:{operator:"",reason:"x",operationId:"0b0e8a3a-6b1f-4d43-9a3e-1f2a3b4c5d6e"}})),/operator/);
  assert.throws(()=>readTransferOptions(["--company","acme","--previous-owner","admin","--database","x"]),/database/);
  assert.throws(()=>readTransferOptions(["--company","acme","--previous-owner","keep","--database","origin-trophy"]),/previous-owner/);
});

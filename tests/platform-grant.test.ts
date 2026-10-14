import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { platformGrantSql } from "../lib/auth/platform-grant.ts";
import { readGrantOptions } from "../scripts/grant-platform-role.ts";

const NOW=1_700_000_000_000;
const audit=(operationId:string)=>({operator:"Founder",reason:"First reviewer",operationId});
const ID1="11111111-1111-4111-8111-111111111111", ID2="22222222-2222-4222-8222-222222222222", ID3="33333333-3333-4333-8333-333333333333";

function database() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync("drizzle/"+file,"utf8"));
  const account=(id:string,email:string,workVerified:boolean,disabled=false)=>sql.prepare(
    "INSERT INTO accounts(id,provider,subject,email,created_at,email_verified_at,work_email_verified_at,disabled_at) VALUES(?,?,?,?,?,?,?,?)")
    .run(id,"password",email,email,NOW,NOW,workVerified?NOW:null,disabled?NOW:null);
  account("ready","founder@origintrophy.test",true);
  account("no-work","plain@example.test",false);
  account("disabled","gone@origintrophy.test",true,true);
  return sql;
}
// D1's remote import rolls back the whole file on any failure; mirror that here.
function apply(sql:DatabaseSync,script:string) {
  sql.exec("BEGIN");
  try {sql.exec(script);sql.exec("COMMIT");} catch(error) {sql.exec("ROLLBACK");throw error;}
}
const roles=(sql:DatabaseSync)=>sql.prepare("SELECT account_id,role FROM platform_roles ORDER BY account_id").all();
const audits=(sql:DatabaseSync)=>sql.prepare("SELECT id,action,target_id FROM audit_events ORDER BY id").all();

test("a verified account with a work-mailbox proof gets the reviewer role, with exactly one audit event",()=>{
  const sql=database();
  apply(sql,platformGrantSql({email:"Founder@OriginTrophy.test",role:"reviewer",action:"grant",now:NOW,audit:audit(ID1)}));
  assert.deepEqual(roles(sql).map(r=>({...r})),[{account_id:"ready",role:"reviewer"}]);
  assert.deepEqual(audits(sql).map(r=>({...r})),[{id:`platform-role:${ID1}`,action:"platform_role.granted",target_id:"ready"}]);
});

test("an account without a work-mailbox proof, a disabled one or an unknown e-mail is refused and nothing is written",()=>{
  for(const email of ["plain@example.test","gone@origintrophy.test","nobody@example.test"]) {
    const sql=database();
    assert.throws(()=>apply(sql,platformGrantSql({email,role:"reviewer",action:"grant",now:NOW,audit:audit(ID1)})));
    assert.equal(roles(sql).length,0,email);assert.equal(audits(sql).length,0,email);
  }
});

test("revoking removes the role and records it; the same operation ID cannot be replayed",()=>{
  const sql=database();
  apply(sql,platformGrantSql({email:"founder@origintrophy.test",role:"reviewer",action:"grant",now:NOW,audit:audit(ID1)}));
  assert.throws(()=>apply(sql,platformGrantSql({email:"founder@origintrophy.test",role:"operator",action:"grant",now:NOW,audit:audit(ID1)})));
  assert.equal(roles(sql).length,1);
  apply(sql,platformGrantSql({email:"founder@origintrophy.test",role:"reviewer",action:"revoke",now:NOW,audit:audit(ID2)}));
  assert.equal(roles(sql).length,0);
  assert.deepEqual(audits(sql).map(r=>r.action),["platform_role.granted","platform_role.revoked"]);
  // Granting twice keeps one role row and still audits the second operation.
  apply(sql,platformGrantSql({email:"founder@origintrophy.test",role:"reviewer",action:"grant",now:NOW,audit:audit(ID3)}));
  assert.equal(roles(sql).length,1);
});

test("options and inputs are validated before anything is contacted",()=>{
  assert.throws(()=>platformGrantSql({email:"x'; DROP TABLE accounts;--@a.b",role:"reviewer",action:"grant",now:NOW,audit:audit(ID1)}));
  assert.throws(()=>platformGrantSql({email:"a@b.test",role:"admin" as never,action:"grant",now:NOW,audit:audit(ID1)}));
  assert.throws(()=>readGrantOptions(["--email","a@b.test","--role","admin","--database","origin-trophy-preview","--operator","x","--reason","y"]));
  assert.throws(()=>readGrantOptions(["--email","a@b.test","--role","reviewer","--database","origin-trophy-preview","--operator","x"]));
  const parsed=readGrantOptions(["--email"," A@B.test ","--role","reviewer","--database","origin-trophy-preview","--operator","x","--reason","y","--revoke"]);
  assert.equal(parsed.email,"a@b.test");assert.equal(parsed.action,"revoke");
});

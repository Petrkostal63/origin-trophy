import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { deliverModerationNotices, moderationNoticeText, projectModerationNotices, type ModerationNoticeSend } from "../lib/email/moderation-notice.ts";

/** DSA Art. 17: a hidden profile is explained to the company's owners and admins, once each, with a way to object. */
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
const NOW=1_800_000_000_000;
function seed(sql:DatabaseSync) {
  for(const [id,verified,disabled] of [["owner",1,null],["admin",1,null],["viewer",1,null],["unverified",null,null],["gone",1,1]] as const)
    sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,disabled_at,created_at) VALUES (?,'password',?,?,?,?,1)").run(id,id,`${id}@acme.test`,verified,disabled);
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
    VALUES ('co','acme','Acme','Acme s.r.o.','CZ1','acme.test','CZ','Retail','',1,'verified')`).run();
  for(const [id,role] of [["owner","owner"],["admin","admin"],["viewer","viewer"],["unverified","admin"],["gone","admin"]])
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('co',?,?,1)").run(id,role);
}
const event=(sql:DatabaseSync,id:string,action:string,reason:string|null)=>sql.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
  VALUES (?,'owner',?,'co',?,?)`).run(id,action,JSON.stringify({reason}),NOW-1000);
const recorder=()=>{const sent:Parameters<ModerationNoticeSend>[0][]=[];const send:ModerationNoticeSend=async m=>{sent.push(m);return `re_${sent.length}`;};return {sent,send};};

test("hiding a profile tells each verified, enabled owner and admin once, with the reason",async()=>{
  const sql=migrated();const db=adapter(sql);seed(sql);
  event(sql,"e1","company.profile_hidden","Logo belongs to another company");
  assert.equal(await projectModerationNotices(db,NOW),2);
  assert.equal(await projectModerationNotices(db,NOW+1),0,"never twice");
  const {sent,send}=recorder();
  assert.deepEqual(await deliverModerationNotices(db,NOW+2,send),{delivered:2,failed:0,cancelled:0});
  assert.deepEqual(sent.map(m=>m.email).sort(),["admin@acme.test","owner@acme.test"]);
  assert.equal(sent[0].reason,"Logo belongs to another company");
  event(sql,"e2","company.profile_restored",null);
  await projectModerationNotices(db,NOW+3);
  await deliverModerationNotices(db,NOW+4,send);
  assert.deepEqual(sent.slice(2).map(m=>m.action),["restored","restored"]);
});

test("the words give the reason and a way to ask for reconsideration",()=>{
  const hidden=moderationNoticeText("Acme","hidden","Misleading claim");
  assert.match(hidden.text,/Reason: Misleading claim/);
  assert.match(hidden.text,/support@origintrophy\.com/);
  assert.match(hidden.text,/reconsider/);
  assert.match(moderationNoticeText("Acme","restored",null).subject,/visible again/);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { deliverListingNotices, listingNoticeText, noticeRecipient, projectListingNotices, type ListingNoticeSend } from "../lib/email/listing-notice.ts";

/**
 * Independent review of #158: after an automatic approval on the domain basis
 * the company's own domain hears about it once - never for a register-based or
 * human approval, never back to the applicant's own mailbox, never twice.
 */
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
function company(sql:DatabaseSync,id:string,details:Record<string,unknown>,actor:string|null=null,applicantMailbox="owner") {
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at) VALUES (?,'password',?,?,1,1)`).run(`a-${id}`,`a-${id}`,`a-${id}@x.test`);
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
    VALUES (?,?,?,?,?,?,'DE','Retail','',1,'verified')`).run(id,id,`${id} GmbH`,`${id} GmbH`,`R-${id}`,`${id}.test`);
  sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,updated_at) VALUES (?,?,?,'accepted',1)`).run(`app-${id}`,id,`a-${id}`);
  sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at) VALUES (?,?,?,?,1,1)`)
    .run(id,`a-${id}`,`${id}.test`,`${applicantMailbox}@${id}.test`);
  sql.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,'application.transition',?,?,?)`)
    .run(`e-${id}`,actor,`app-${id}`,JSON.stringify({from:"submitted",to:"accepted",...details}),NOW-1000);
}
const recorder=()=>{const sent:Parameters<ListingNoticeSend>[0][]=[];const send:ListingNoticeSend=async m=>{sent.push(m);return `re_${sent.length}`;};return {sent,send};};

test("only an automatic domain-basis approval is noticed, once, to info@ on the company's domain",async()=>{
  const sql=migrated();const db=adapter(sql);
  company(sql,"dom",{auto:true,basis:"domain"});
  company(sql,"reg",{auto:true,basis:"register"});
  company(sql,"human",{auto:false},"a-human");
  assert.equal(await projectListingNotices(db,NOW),1);
  assert.equal(await projectListingNotices(db,NOW+1),0,"never twice");
  const {sent,send}=recorder();
  assert.deepEqual(await deliverListingNotices(db,NOW+2,send),{delivered:1,failed:0,cancelled:0});
  assert.deepEqual(await deliverListingNotices(db,NOW+3,send),{delivered:0,failed:0,cancelled:0});
  assert.deepEqual(sent.map(m=>m.email),["info@dom.test"]);
});

test("not back to the applicant's own mailbox, and suppressed addresses are cancelled",async()=>{
  const sql=migrated();const db=adapter(sql);
  company(sql,"inf",{auto:true,basis:"domain"},null,"info");
  company(sql,"sup",{auto:true,basis:"domain"});
  sql.prepare("INSERT INTO mail_suppressions(email,reason,source_event_id,created_at) VALUES ('info@sup.test','bounced','x',1)").run();
  await projectListingNotices(db,NOW);
  const {sent,send}=recorder();
  assert.equal((await deliverListingNotices(db,NOW+1,send)).cancelled,1);
  assert.deepEqual(sent.map(m=>m.email),["contact@inf.test"]);
});

test("an approval undone before sending is not announced, and an approval without a recorded basis is not noticed (review of #182, F6)",async()=>{
  const sql=migrated();const db=adapter(sql);
  company(sql,"und",{auto:true,basis:"domain"});
  company(sql,"nob",{auto:true});
  assert.equal(await projectListingNotices(db,NOW),1,"no basis, no notice");
  sql.prepare("UPDATE applications SET state='rejected' WHERE id='app-und'").run();
  const {sent,send}=recorder();
  assert.deepEqual(await deliverListingNotices(db,NOW+1,send),{delivered:0,failed:0,cancelled:1});
  assert.equal(sent.length,0);
});

test("the recipient and the words",()=>{
  assert.equal(noticeRecipient("Acme.de","owner@acme.de"),"info@acme.de");
  assert.equal(noticeRecipient("acme.de","info@acme.de"),"contact@acme.de");
  assert.equal(noticeRecipient("not a domain",null),null);
  const {subject,text}=listingNoticeText("Acme\nGmbH","acme.de","https://origintrophy.com/policies/verification");
  assert.doesNotMatch(subject,/\n/);
  assert.match(text,/approved automatically/);
  assert.match(text,/support@origintrophy\.com/);
  assert.match(text,/once it pays/,"approval is not listing");
});

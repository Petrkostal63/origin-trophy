import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { deliverWeeklyRecaps, isoWeek, projectWeeklyRecaps, weeklyRecapText, type WeeklyRecapSend } from "../lib/email/weekly-recap.ts";

/** Weekly recap: recorded ranks and visits only, once per week and member, never on a quiet week. */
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
const MONDAY=Date.UTC(2027,0,18,6);
const DAY=86_400_000;
let n=0;
function setup() {
  const sql=migrated();
  const company=(id:string)=>{
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at) VALUES (?,'password',?,?,1,1)`).run(`o-${id}`,`o-${id}`,`o-${id}@p.test`);
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
      VALUES (?,?,?,?,?,?,'CZ','Retail','',1,'verified')`).run(id,id,`${id} Ltd`,`${id} s.r.o.`,`CZ-${id}`,`${id}.test`);
    sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,
      verification_state,moderation_state,ranking_eligible,created_at,updated_at)
      VALUES (?,'business',?,?,'CZ','Retail','active','published','verified','clear',1,1,1)`).run(id,id,id);
    sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)").run(id,id);
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,'owner',1)").run(id,`o-${id}`);
  };
  const rank=(id:string,to:number|null,at:number,universe="business-preseason-live")=>sql.prepare(`INSERT INTO participant_events(id,participant_id,universe_id,kind,
    deduplication_key,payload_json,occurred_at,created_at) VALUES (?,?,?,'rank_changed',?,?,?,?)`).run(`e${++n}`,id,universe,`k${n}`,JSON.stringify({to}),at,at);
  return {sql,db:adapter(sql),company,rank};
}
const recorder=()=>{const sent:Parameters<WeeklyRecapSend>[0][]=[];const send:WeeklyRecapSend=async m=>{sent.push(m);return `re_${sent.length}`;};return {sent,send};};

test("ISO weeks", () => {
  assert.equal(isoWeek(MONDAY),"2027-W03");
  assert.equal(isoWeek(Date.UTC(2026,11,31)),"2026-W53");
  assert.equal(isoWeek(Date.UTC(2027,0,4)),"2027-W01");
});

test("a moved company's member gets one recap a week from recorded ranks; quiet weeks and test boards get none", async () => {
  const {sql,db,company,rank}=setup();
  company("up");company("quiet");company("fresh");company("testonly");company("gone");
  rank("up",5,MONDAY-20*DAY);rank("up",2,MONDAY-2*DAY);
  rank("quiet",4,MONDAY-20*DAY);
  rank("fresh",7,MONDAY-DAY);
  rank("testonly",1,MONDAY-DAY,"business-preseason-test");
  rank("gone",3,MONDAY-20*DAY);rank("gone",null,MONDAY-DAY);
  assert.equal(await projectWeeklyRecaps(db,MONDAY-DAY),0,"only on Monday");
  assert.equal(await projectWeeklyRecaps(db,MONDAY),2);
  assert.equal(await projectWeeklyRecaps(db,MONDAY+3600_000),0,"never twice a week");
  const {sent,send}=recorder();
  assert.equal((await deliverWeeklyRecaps(db,MONDAY,send)).delivered,2);
  assert.deepEqual(sent.map(m=>[m.companyName,m.rank,m.previousRank]).sort(),[["fresh Ltd",7,null],["up Ltd",2,5]]);
  // Visits alone make a quiet week worth a recap.
  sql.prepare("INSERT INTO outbound_clicks(company_id,day,clicks) VALUES ('quiet',?,3)").run(new Date(MONDAY+6*DAY).toISOString().slice(0,10));
  assert.equal(await projectWeeklyRecaps(db,MONDAY+7*DAY),1,"the next week: only the company with visits");
});

test("opted-out members get nothing and the text never states an amount", async () => {
  const {sql,db,company,rank}=setup();
  company("a");rank("a",1,MONDAY-DAY);
  sql.prepare("INSERT INTO account_notification_preferences(account_id,category,state,updated_at) VALUES ('o-a','ranking','disabled',1)").run();
  assert.equal(await projectWeeklyRecaps(db,MONDAY),0);
  const {text,subject}=weeklyRecapText({companyName:"A",rank:2,previousRank:5,clicks:4},"https://x/rankings","https://x/account");
  assert.match(subject,/sponsored #2/);
  assert.match(text,/Up from #5/);
  assert.doesNotMatch(text,/€|EUR/);
});

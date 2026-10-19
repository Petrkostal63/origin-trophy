import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { OverviewService } from "../lib/admin/overview.ts";
import { AUTO_APPROVALS_PER_DAY } from "../lib/business/auto-review.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

const NOW=1_800_000_000_000;
const DAY=86_400_000;

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}
function adapter(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]){return prepare(query,args as SQLInputValue[]);},
      async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},
      async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};}};
  }
  return {prepare,async batch<T>(statements:Statement[]) {
    const results=[];for(const s of statements)results.push(await s.all<T>());return results;
  }};
}

/** A reviewer, an operator, a plain account, and one company per application state. */
function seed(sql:DatabaseSync) {
  for(const [id,email] of [["reviewer","r@ot.cz"],["operator","o@ot.cz"],["plain","p@ot.cz"],["applicant","a@kov.cz"]])
    sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at) VALUES (?,?,?,?,?,?,?)")
      .run(id,"password",email,email,NOW,NOW,NOW);
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('reviewer','reviewer',?)").run(NOW);
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('operator','reviewer',?)").run(NOW);
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('operator','operator',?)").run(NOW);
  const states=["submitted","under_review","changes_requested","accepted","rejected","draft"];
  states.forEach((state,at)=>{
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,website,created_at)
      VALUES (?,?,?,?,?,?,?,'Manufacturing','','https://x.cz',?)`)
      .run(`co${at}`,`c${at}`,`Firma ${at}`,`Firma ${at} s.r.o.`,`1000000${at}`,`c${at}.cz`,at===0?"DE":"CZ",NOW);
    sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,terms_version,revision,updated_at)
      VALUES (?,?,'applicant',?,?,'v1',1,?)`).run(`app${at}`,`co${at}`,state,NOW,NOW);
  });
}
const roleless=async(service:OverviewService,accountId:string)=>
  await service.read(accountId,NOW).then(()=>null).catch(error=>(error as Error).message);

test("only a reviewer may read the overview at all",async()=>{
  const sql=migratedDatabase();seed(sql);
  const service=new OverviewService(adapter(sql));
  assert.equal(await roleless(service,"plain"),"Platform access denied");
  assert.equal(await roleless(service,"nobody"),"Verified work-email identity required");
  sql.prepare("UPDATE accounts SET disabled_at=? WHERE id='reviewer'").run(NOW);
  assert.equal(await roleless(service,"reviewer"),"Verified work-email identity required","a disabled reviewer loses it too");
});

test("the counts, the queue total and the states a reviewer acts on",async()=>{
  const sql=migratedDatabase();seed(sql);
  const overview=await new OverviewService(adapter(sql)).read("reviewer",NOW);
  assert.deepEqual(overview.applications,{draft:1,submitted:1,underReview:1,changesRequested:1,
    accepted:1,rejected:1,withdrawn:0});
  assert.equal(overview.automation.cap,AUTO_APPROVALS_PER_DAY);
  assert.deepEqual(overview.people,{reservations:0,waitlistConfirmed:0,waitlistPending:0});
});

test("money is for the operator role only, and never leaks to a reviewer",async()=>{
  const sql=migratedDatabase();seed(sql);
  sql.exec("PRAGMA foreign_keys=OFF");
  // The live business universe already exists; the overview sums whatever is in it.
  const universe=(sql.prepare("SELECT id FROM ranking_universes WHERE participant_type='business' AND mode='live' LIMIT 1").get() as {id:string}).id;
  sql.prepare("INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at) VALUES ('p','business','p','Firma','CZ','Manufacturing','active','published','verified','clear',1,?,?)").run(NOW,NOW);
  for(const [id,state,gross] of [["s1","confirmed",120000],["s2","confirmed",80000],["s3","disputed",50000],["s4","pending",9900]])
    sql.prepare(`INSERT INTO support_records(id,universe_id,recipient_participant_id,supporter_account_id,source,gross_minor,currency,state,created_at,updated_at)
      VALUES (?,?,'p','applicant','third_party',?,'EUR',?,?,?)`).run(id,universe,gross,state,NOW,NOW);
  const service=new OverviewService(adapter(sql));
  assert.equal((await service.read("reviewer",NOW)).money,null,"a company reviewer has no reason to see revenue");
  const money=(await service.read("operator",NOW)).money;
  assert.deepEqual(money,[{currency:"EUR",confirmedMinor:200000,supporters:1,openOrders:0,disputedMinor:50000}]);
});

test("what the automatic review refused, and why, while the application still waits",async()=>{
  const sql=migratedDatabase();seed(sql);
  const findings=(target:string,at:number,signals:{name:string;passed:boolean|null;detail:string}[])=>
    sql.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,NULL,'application.auto_review',?,?,?)")
      .run(`e-${target}-${at}`,target,JSON.stringify({outcome:"manual",signals}),at);
  findings("app0",NOW-1000,[{name:"age",passed:false,detail:"domain registered 10 days ago"},
    {name:"registry",passed:null,detail:"ARES did not answer"},{name:"claim",passed:true,detail:"verified mailbox"}]);
  // On an application a person has since accepted: not a problem any more.
  findings("app3",NOW-2000,[{name:"age",passed:false,detail:"too new"}]);
  const overview=await new OverviewService(adapter(sql)).read("reviewer",NOW);
  assert.equal(overview.refused.length,1,"only applications still waiting");
  assert.equal(overview.refused[0].companyName,"Firma 0");
  assert.deepEqual(overview.refused[0].failed,[{name:"age",detail:"domain registered 10 days ago"}]);
  assert.deepEqual(overview.refused[0].unknown,[{name:"registry",detail:"ARES did not answer"}]);
  // Unreadable details are not a crash and not an invented reason.
  sql.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES ('bad',NULL,'application.auto_review','app1','not json',?)").run(NOW);
  const again=await new OverviewService(adapter(sql)).read("reviewer",NOW);
  assert.equal(again.refused.length,2);
  assert.deepEqual(again.refused.find(row=>row.companyName==="Firma 1"),{companyName:"Firma 1",country:"CZ",at:NOW,failed:[],unknown:[]});
});

test("how approvals were reached: the latest acceptance per company decides",async()=>{
  const sql=migratedDatabase();seed(sql);
  const accepted=(id:string,target:string,actor:string|null,details:object,at:number)=>
    sql.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,'application.transition',?,?,?)")
      .run(id,actor,target,JSON.stringify({from:"submitted",to:"accepted",...details}),at);
  accepted("t1","app3",null,{auto:true,basis:"domain"},NOW-3*DAY);
  accepted("t2","app3","reviewer",{notes:"checked"},NOW-2*DAY);
  accepted("t3","app4",null,{auto:true,basis:"register"},NOW-2000);
  accepted("t4","app0",null,{auto:true},NOW-1000);
  const overview=await new OverviewService(adapter(sql)).read("reviewer",NOW);
  assert.deepEqual(overview.verification,{review:1,register:1,domain:1});
  assert.equal(overview.automation.approvedToday,2,"two automatic approvals in the last 24 hours");
});

test("the retry queue is counted, and only while an application still waits",async()=>{
  const sql=migratedDatabase();seed(sql);
  sql.prepare("INSERT INTO auto_review_runs(application_id,attempts,last_started_at) VALUES ('app0',1,?)").run(NOW);
  sql.prepare("INSERT INTO auto_review_runs(application_id,attempts,last_started_at) VALUES ('app1',3,?)").run(NOW);
  sql.prepare("INSERT INTO auto_review_runs(application_id,attempts,last_started_at) VALUES ('app3',3,?)").run(NOW);
  const overview=await new OverviewService(adapter(sql)).read("reviewer",NOW);
  // app1 is under_review and app3 accepted, so neither is still submitted.
  assert.deepEqual(overview.automation.waiting,1);
  assert.deepEqual(overview.automation.givingUp,0);
});

test("the page is a reviewer surface that only reads",()=>{
  const page=readFileSync("app/review/overview/page.tsx","utf8");
  assert.match(page,/readOverviewFor\(viewer\.accountId\)/);
  assert.match(page,/state==="forbidden"\)notFound\(\)/,"no page at all for anyone else");
  assert.doesNotMatch(page,/fetch\(|method:"POST"|useState/,"nothing on it can change anything");
});

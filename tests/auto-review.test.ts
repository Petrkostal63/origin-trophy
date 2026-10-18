import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AutoReviewService, evaluate, isPublicMailDomain, sameLegalName, websiteOnDomain, MIN_DOMAIN_AGE_DAYS,
  type CompanyFacts } from "../lib/business/auto-review.ts";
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
    sql.exec("BEGIN");
    try {const results=[];for(const s of statements)results.push(await s.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}

/** A provider stand-in: RDAP age, a live site, and ARES. */
function world(options:{ageDays?:number|null;live?:boolean;ares?:{legalName:string;dissolved?:boolean}|"missing"}={}) {
  const {ageDays=900,live=true,ares={legalName:"Kovárna Novák s.r.o."}}=options;
  return async(url:string)=>{
    if(url.startsWith("https://rdap.org/"))return ageDays===null?new Response("",{status:404})
      :new Response(JSON.stringify({events:[{eventAction:"registration",eventDate:new Date(NOW-ageDays*DAY).toISOString()}]}));
    if(url.startsWith("https://ares.gov.cz/"))return ares==="missing"?new Response("",{status:404})
      :new Response(JSON.stringify({ico:"26168685",obchodniJmeno:ares.legalName,...(ares.dissolved?{datumZaniku:"2020-01-01"}:{})}));
    return new Response("",{status:live?200:500});
  };
}

const facts=(over:Partial<CompanyFacts>={}):CompanyFacts=>({state:"submitted",attested:true,domain:"kovarna.cz",
  website:"https://www.kovarna.cz",country:"CZ",legalName:"Kovarna Novak s. r. o.",registrationNumber:"26168685",
  claimDomain:"kovarna.cz",claimEmail:"jan@kovarna.cz",...over});

test("helpers: public mail domains, website on domain, legal-name folding",()=>{
  for(const domain of ["gmail.com","seznam.cz","yahoo.co.uk","outlook.cz"])assert.ok(isPublicMailDomain(domain),domain);
  assert.ok(!isPublicMailDomain("kovarna.cz"));
  assert.ok(websiteOnDomain("https://www.kovarna.cz/o-nas","kovarna.cz"));
  assert.ok(!websiteOnDomain("https://kovarna-cz.com","kovarna.cz"));
  assert.ok(!websiteOnDomain("https://evilkovarna.cz","kovarna.cz"),"suffix without a dot is another domain");
  assert.ok(sameLegalName("Kovárna Novák s.r.o.","KOVARNA NOVAK S. R. O."));
  assert.ok(!sameLegalName("Kovárna Novák s.r.o.","Kovárna Nová s.r.o."));
});

test("a clear-cut Czech company passes every check",async()=>{
  const result=await evaluate(facts(),NOW,world());
  assert.equal(result.eligible,true);
  assert.deepEqual(result.signals.map(signal=>signal.name),["claim","business","website","age","live","registry"]);
});

test("a company outside Czechia passes on its domain checks",async()=>{
  const result=await evaluate(facts({country:"DE",domain:"schmiede.de",website:"https://schmiede.de",claimDomain:"schmiede.de",
    claimEmail:"anna@schmiede.de",registrationNumber:"HRB 1234"}),NOW,world());
  assert.equal(result.eligible,true);
});

test("each failing check leaves the application for a person",async()=>{
  const cases:[string,Partial<CompanyFacts>,Parameters<typeof world>[0]][]=[
    ["no verified mailbox",{claimDomain:null,claimEmail:null},{}],
    ["mailbox on another domain",{claimDomain:"kovarna.cz",claimEmail:"jan@gmail.com"},{}],
    ["public mail domain",{domain:"gmail.com",website:"https://gmail.com",claimDomain:"gmail.com",claimEmail:"x@gmail.com"},{}],
    ["shared hosting",{domain:"kovarna.github.io",website:"https://kovarna.github.io",claimDomain:"kovarna.github.io",claimEmail:"x@kovarna.github.io"},{}],
    ["website elsewhere",{website:"https://kovarna-shop.com"},{}],
    ["young domain",{},{ageDays:MIN_DOMAIN_AGE_DAYS-1}],
    ["unknown age",{},{ageDays:null}],
    ["dead site",{},{live:false}],
    ["IČO not in ARES",{},{ares:"missing"}],
    ["dissolved",{},{ares:{legalName:"Kovárna Novák s.r.o.",dissolved:true}}],
    ["name differs",{},{ares:{legalName:"Úplně jiná firma a.s."}}],
    ["invalid IČO",{registrationNumber:"12345678"},{}],
    ["not attested",{attested:false},{}],
    ["already under review",{state:"under_review"},{}],
  ];
  for(const [name,over,env] of cases)assert.equal((await evaluate(facts(over),NOW,world(env))).eligible,false,name);
});

function seed(sql:DatabaseSync,over:{claim?:boolean;disabled?:boolean}={}) {
  const {claim=true,disabled=false}=over;
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at,disabled_at,lifecycle_state) VALUES ('acc','password','jan@kovarna.cz','jan@kovarna.cz',?,?,?,?)")
    .run(NOW,NOW,disabled?NOW:null,disabled?"suspended":"active");
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,website,created_at)
    VALUES ('co','kovarna','Kovárna Novák','Kovárna Novák s.r.o.','26168685','kovarna.cz','CZ','Manufacturing','','https://www.kovarna.cz',?)`).run(NOW);
  sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,terms_version,revision,updated_at)
    VALUES ('app','co','acc','submitted',?,'v1',3,?)`).run(NOW,NOW);
  if(claim)sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
    VALUES ('co','acc','kovarna.cz','jan@kovarna.cz',?,?)`).run(NOW,NOW);
}

test("an approved application is accepted, verified, made eligible and audited like a reviewer decision",async()=>{
  const sql=migratedDatabase();seed(sql);
  const outcome=await new AutoReviewService(adapter(sql)).run("co",NOW,world());
  assert.equal(outcome.status,"approved");
  assert.deepEqual({...sql.prepare("SELECT state,revision FROM applications").get()},{state:"accepted",revision:4});
  assert.deepEqual({...sql.prepare("SELECT verification,ranking_eligible AS eligible FROM companies").get()},{verification:"verified",eligible:1});
  const audit=sql.prepare("SELECT actor_id AS actor,details_json AS details FROM audit_events WHERE action='application.transition'").get() as {actor:null;details:string};
  assert.equal(audit.actor,null);
  const details=JSON.parse(audit.details);
  assert.equal(details.to,"accepted");assert.equal(details.auto,true);assert.equal(details.signals.length,6);
});

test("a failing application stays submitted and the findings are recorded for the reviewer",async()=>{
  const sql=migratedDatabase();seed(sql);
  const outcome=await new AutoReviewService(adapter(sql)).run("co",NOW,world({ageDays:10}));
  assert.equal(outcome.status,"manual");
  assert.equal((sql.prepare("SELECT state FROM applications").get() as {state:string}).state,"submitted");
  assert.equal((sql.prepare("SELECT verification FROM companies").get() as {verification:string}).verification,"pending");
  const audit=sql.prepare("SELECT details_json AS details FROM audit_events WHERE action='application.auto_review'").get() as {details:string};
  assert.equal(JSON.parse(audit.details).signals.find((s:{name:string})=>s.name==="age").passed,false);
});

test("the approval is guarded in SQL: a disabled applicant or a changed revision is not approved",async()=>{
  const sql=migratedDatabase();seed(sql,{disabled:true});
  assert.equal((await new AutoReviewService(adapter(sql)).run("co",NOW,world())).status,"manual");
  assert.equal((sql.prepare("SELECT state FROM applications").get() as {state:string}).state,"submitted");
  const raced=migratedDatabase();seed(raced);
  const db=adapter(raced);
  const fetcher=world();
  // The application moves on while the network checks run.
  const moving=async(url:string)=>{raced.prepare("UPDATE applications SET revision=revision+1").run();return fetcher(url);};
  assert.equal((await new AutoReviewService(db).run("co",NOW,moving)).status,"manual");
  assert.equal((raced.prepare("SELECT state FROM applications").get() as {state:string}).state,"submitted");
});

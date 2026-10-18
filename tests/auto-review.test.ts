import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { findImprint, imprintShows, pageText } from "../lib/business/auto-review.ts";
import { AutoReviewService, autoReviewMode, brandMatches, domainRegisteredAt, evaluate, foldCompanyName, isPublicMailDomain,
  namesAgree, plainHostname, registrableLabel, sameLegalName, siteAnswers, websiteOnDomain, MIN_DOMAIN_AGE_DAYS,
  type CompanyFacts } from "../lib/business/auto-review.ts";
import { projectApplicationMail } from "../lib/email/application-mail.ts";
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
function world(options:{ageDays?:number|null;live?:boolean|"redirect-away"|"redirect-home";ares?:{legalName:string;dissolved?:boolean}|"missing";rdap?:"html"}={}) {
  const {ageDays=900,live=true,ares={legalName:"Kovárna Novák s.r.o."}}=options;
  return async(url:string)=>{
    if(url.startsWith("https://rdap.org/")) {
      if(options.rdap==="html")return new Response("<html>",{status:200});
      return ageDays===null?new Response("",{status:404})
        :new Response(JSON.stringify({ldhName:decodeURIComponent(url.split("/").pop()!),events:[{eventAction:"registration",eventDate:new Date(NOW-ageDays*DAY).toISOString()}]}));
    }
    if(url.startsWith("https://ares.gov.cz/"))return ares==="missing"?new Response("",{status:404})
      :new Response(JSON.stringify({ico:"26168685",obchodniJmeno:ares.legalName,...(ares.dissolved?{datumZaniku:"2020-01-01"}:{})}));
    if(live==="redirect-away")return new Response(null,{status:302,headers:{location:"https://parking.example/"}});
    if(live==="redirect-home")return new Response(null,{status:301,headers:{location:"https://www.kovarna-novak.cz/"}});
    return new Response("",{status:live?200:500});
  };
}

const facts=(over:Partial<CompanyFacts>={}):CompanyFacts=>({state:"submitted",attested:true,domain:"kovarna-novak.cz",
  website:"https://www.kovarna-novak.cz",country:"CZ",displayName:"Kovárna Novák",legalName:"Kovárna Novák s.r.o.",registrationNumber:"26168685",
  claimDomain:"kovarna-novak.cz",claimEmail:"jan@kovarna-novak.cz",duplicate:false,humanDecided:false,...over});
const de=(over:Partial<CompanyFacts>={})=>facts({country:"DE",domain:"schmiede-berg.de",website:"https://schmiede-berg.de",
  displayName:"Schmiede Berg",legalName:"Schmiede Berg GmbH",registrationNumber:"HRB 1234",claimDomain:"schmiede-berg.de",
  claimEmail:"anna@schmiede-berg.de",...over});

test("helpers: names, labels, hostnames and public domains",()=>{
  assert.equal(foldCompanyName("Kovárna Novák, s. r. o."),"kovarnanovak");
  assert.equal(registrableLabel("acme.co.uk"),"acme");
  assert.equal(registrableLabel("shop.kovarna-novak.cz"),"kovarna-novak");
  assert.ok(brandMatches("kovarna-novak.cz","Kovárna Novák s.r.o."));
  assert.ok(brandMatches("skoda-auto.cz","ŠKODA AUTO a.s."));
  assert.ok(!brandMatches("old-domain.com","Škoda Auto a.s."),"an unrelated domain does not carry the name");
  assert.ok(!brandMatches("skoda.eu","ŠKODA AUTO a.s."),"a surname domain does not carry the legal name (B2)");
  assert.ok(!namesAgree("Škoda","ŠKODA AUTO a.s."),"a display name must be the legal name, not part of it");
  assert.ok(namesAgree("Kovárna Novák","Kovárna Novák s.r.o."));
  assert.ok(!namesAgree("Apple","Kovárna Novák s.r.o."));
  for(const domain of ["gmail.com","seznam.cz","yahoo.co.uk","bigpond.com","posteo.de"])assert.ok(isPublicMailDomain(domain),domain);
  assert.ok(!plainHostname("xn--pple-43d.com"),"punycode look-alikes are not plain");
  assert.ok(!plainHostname("192.168.1.10"),"no IP literals");
  assert.ok(plainHostname("kovarna-novak.cz"));
  assert.ok(!websiteOnDomain("https://evilkovarna-novak.cz","kovarna-novak.cz"));
  assert.ok(!websiteOnDomain("javascript:alert(1)","kovarna-novak.cz"));
  assert.ok(sameLegalName("Kovárna Novák s.r.o.","KOVARNA NOVAK S. R. O."));
  assert.equal(autoReviewMode("on"),"on");assert.equal(autoReviewMode("cz"),"cz");assert.equal(autoReviewMode("yes"),"off");
});

test("a clear-cut Czech company passes every check",async()=>{
  const result=await evaluate(facts(),NOW,"on",world());
  assert.equal(result.eligible,true,JSON.stringify(result.signals));
  assert.deepEqual(result.signals.map(signal=>signal.name),["claim","business","website","name","unique","age","live","registry","brand"]);
});

test("outside Czechia: never on the domain name alone (review of #155, finding 1); cz mode keeps them for a person",async()=>{
  assert.equal((await evaluate(de(),NOW,"on",world())).eligible,false);
  assert.equal((await evaluate(de(),NOW,"cz",world())).eligible,false);
});

test("impersonation with an aged, unrelated domain is never approved",async()=>{
  // The reviewer's case: a real IČO and legal name, someone else's old domain.
  const fake=facts({domain:"old-shop.cz",website:"https://old-shop.cz",claimDomain:"old-shop.cz",claimEmail:"x@old-shop.cz",
    displayName:"Škoda Auto",legalName:"Škoda Auto a.s.",registrationNumber:"00177041"});
  assert.equal((await evaluate(fake,NOW,"on",world({ares:{legalName:"Škoda Auto a.s."}}))).eligible,false);
  const apple=de({displayName:"Apple",legalName:"Apple Inc."});
  assert.equal((await evaluate(apple,NOW,"on",world())).eligible,false);
});

test("each failing check leaves the application for a person",async()=>{
  const cases:[string,Partial<CompanyFacts>,Parameters<typeof world>[0]][]=[
    ["no verified mailbox",{claimDomain:null,claimEmail:null},{}],
    ["mailbox on another domain",{claimEmail:"jan@gmail.com"},{}],
    ["public mail domain",{domain:"gmail.com",website:"https://gmail.com",claimDomain:"gmail.com",claimEmail:"x@gmail.com",displayName:"Gmail",legalName:"Gmail s.r.o."},{}],
    ["ISP mailbox",{domain:"bigpond.com",website:"https://bigpond.com",claimDomain:"bigpond.com",claimEmail:"x@bigpond.com",displayName:"Bigpond",legalName:"Bigpond s.r.o."},{}],
    ["shared hosting",{domain:"kovarna.github.io",website:"https://kovarna.github.io",claimDomain:"kovarna.github.io",claimEmail:"x@kovarna.github.io"},{}],
    ["academic",{domain:"kovarna.edu",website:"https://kovarna.edu",claimDomain:"kovarna.edu",claimEmail:"x@kovarna.edu"},{}],
    ["website elsewhere",{website:"https://kovarna-shop.com"},{}],
    ["display name differs",{displayName:"Best Deals"},{}],
    ["duplicate of a verified company",{duplicate:true},{}],
    ["a person already decided",{humanDecided:true},{}],
    ["young domain",{},{ageDays:MIN_DOMAIN_AGE_DAYS-1}],
    ["unknown age",{},{ageDays:null}],
    ["RDAP answers HTML",{},{rdap:"html"}],
    ["dead site",{},{live:false}],
    ["site redirects to another domain",{},{live:"redirect-away"}],
    ["IČO not in ARES",{},{ares:"missing"}],
    ["dissolved",{},{ares:{legalName:"Kovárna Novák s.r.o.",dissolved:true}}],
    ["ARES name differs",{},{ares:{legalName:"Úplně jiná firma a.s."}}],
    ["invalid IČO",{registrationNumber:"12345678"},{}],
    ["not attested",{attested:false},{}],
    ["already under review",{state:"under_review"},{}],
  ];
  for(const [name,over,env] of cases)assert.equal((await evaluate(facts(over),NOW,"on",world(env))).eligible,false,name);
  assert.equal((await evaluate(facts(),NOW,"on",world({live:"redirect-home"}))).eligible,true,"a redirect within the domain is live");
});

test("RDAP must describe this exact domain; odd hosts are never fetched",async()=>{
  const parent=async()=>new Response(JSON.stringify({ldhName:"example.com",events:[{eventAction:"registration",eventDate:"2000-01-01T00:00:00Z"}]}));
  assert.equal(await domainRegisteredAt("shop.example.com",parent),null);
  let fetched=false;
  assert.equal(await siteAnswers("10.0.0.1",async()=>{fetched=true;return new Response("");}),false);
  assert.ok(!fetched);
});

function seed(sql:DatabaseSync,over:{disabled?:boolean}={}) {
  const {disabled=false}=over;
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at,disabled_at,lifecycle_state) VALUES ('acc','password','jan@kovarna-novak.cz','jan@kovarna-novak.cz',?,?,?,?)")
    .run(NOW,NOW,disabled?NOW:null,disabled?"suspended":"active");
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,website,created_at)
    VALUES ('co','kovarna','Kovárna Novák','Kovárna Novák s.r.o.','26168685','kovarna-novak.cz','CZ','Manufacturing','','https://www.kovarna-novak.cz',?)`).run(NOW);
  sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,terms_version,revision,updated_at)
    VALUES ('app','co','acc','submitted',?,'v1',3,?)`).run(NOW,NOW);
  sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
    VALUES ('co','acc','kovarna-novak.cz','jan@kovarna-novak.cz',?,?)`).run(NOW,NOW);
}
const one=(sql:DatabaseSync,query:string)=>({...sql.prepare(query).get()});

test("an approved application is accepted, audited without claiming reviewer checks, and the acceptance mail follows",async()=>{
  const sql=migratedDatabase();seed(sql);const db=adapter(sql);
  const outcome=await new AutoReviewService(db).run("co",NOW,"on",world());
  assert.equal(outcome.status,"approved");
  assert.deepEqual(one(sql,"SELECT state,revision FROM applications"),{state:"accepted",revision:4});
  assert.deepEqual(one(sql,"SELECT verification,ranking_eligible AS eligible FROM companies"),{verification:"verified",eligible:1});
  const audit=one(sql,"SELECT actor_id AS actor,details_json AS details FROM audit_events WHERE action='application.transition'") as {actor:null;details:string};
  assert.equal(audit.actor,null);
  const details=JSON.parse(audit.details);
  assert.equal(details.to,"accepted");assert.equal(details.auto,true);assert.equal(details.checks,null);assert.equal(details.signals.length,9);
  assert.deepEqual(await projectApplicationMail(db,NOW+1000),{projected:1,cancelled:0});
  assert.equal((one(sql,"SELECT purpose FROM application_mail_outbox") as {purpose:string}).purpose,"application_approved");
});

test("a failing application stays submitted with its findings; mode off does nothing",async()=>{
  const sql=migratedDatabase();seed(sql);
  assert.equal((await new AutoReviewService(adapter(sql)).run("co",NOW,"off",world())).status,"manual");
  assert.equal((one(sql,"SELECT COUNT(*) AS n FROM audit_events") as {n:number}).n,0);
  const outcome=await new AutoReviewService(adapter(sql)).run("co",NOW,"on",world({ageDays:10}));
  assert.equal(outcome.status,"manual");
  assert.equal((one(sql,"SELECT state FROM applications") as {state:string}).state,"submitted");
  const audit=one(sql,"SELECT details_json AS details FROM audit_events WHERE action='application.auto_review'") as {details:string};
  assert.equal(JSON.parse(audit.details).signals.find((s:{name:string})=>s.name==="age").passed,false);
});

test("the approval is guarded in SQL: disabled applicant, moved revision, removed claim, a reviewer or a person's decision",async()=>{
  {
    const sql=migratedDatabase();seed(sql,{disabled:true});
    assert.equal((await new AutoReviewService(adapter(sql)).run("co",NOW,"on",world())).status,"manual");
  }
  const races:[string,(sql:DatabaseSync)=>void][]=[
    ["revision moved",sql=>sql.prepare("UPDATE applications SET revision=revision+1").run()],
    ["claim removed",sql=>sql.prepare("DELETE FROM business_work_email_claims").run()],
    ["reviewer picked it up",sql=>sql.prepare("UPDATE applications SET state='under_review'").run()],
    ["a person decided",sql=>sql.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES ('h','a-reviewer','application.transition','app','{}',?)").run(NOW)],
  ];
  for(const [name,change] of races) {
    const sql=migratedDatabase();seed(sql);
    const fetcher=world();let changed=false;
    const racing=async(url:string)=>{if(!changed){changed=true;change(sql);}return fetcher(url);};
    assert.equal((await new AutoReviewService(adapter(sql)).run("co",NOW,"on",racing)).status,"manual",name);
    assert.notEqual((one(sql,"SELECT state FROM applications") as {state:string}).state,"accepted",name);
  }
});

test("the sweep reviews first submissions once, claims each run, and gives up after three attempts",async()=>{
  const {sweepAutoReview,MAX_ATTEMPTS,RETRY_AFTER_MS}=await import("../lib/business/auto-review-sweep.ts");
  const sql=migratedDatabase();seed(sql);const db=adapter(sql);
  const first=await sweepAutoReview(db,()=>NOW,"cz",null,world());
  assert.deepEqual(first,{reviewed:1,approved:1,retrying:0});
  assert.deepEqual(await sweepAutoReview(db,()=>NOW+RETRY_AFTER_MS+1,"cz",null,world()),{reviewed:0,approved:0,retrying:0},"decided: not again");
  // A run that never finished (no findings row) is retried, ten minutes apart, at most three times.
  const stuck=migratedDatabase();seed(stuck);const sdb=adapter(stuck);
  const crash=async()=>{throw new Error("down");};
  stuck.prepare("INSERT INTO auto_review_runs(application_id,attempts,last_started_at) VALUES ('app',1,?)").run(NOW);
  assert.equal((await sweepAutoReview(sdb,()=>NOW+1000,"cz",null,crash)).reviewed,0,"too soon to retry");
  stuck.prepare("UPDATE auto_review_runs SET attempts=?").run(MAX_ATTEMPTS);
  assert.equal((await sweepAutoReview(sdb,()=>NOW+RETRY_AFTER_MS*2,"cz",null,world())).reviewed,0,"gave up");
  assert.deepEqual(await sweepAutoReview(sdb,()=>NOW,"off",null,world()),{reviewed:0,approved:0,retrying:0});
});

test("an outage is retried, the last attempt always leaves findings (review of #156, finding 4)",async()=>{
  const {sweepAutoReview,MAX_ATTEMPTS,RETRY_AFTER_MS}=await import("../lib/business/auto-review-sweep.ts");
  const sql=migratedDatabase();seed(sql);const db=adapter(sql);
  const base=world();
  const aresDown=async(url:string)=>url.startsWith("https://ares.gov.cz/")?new Response("",{status:503}):base(url);
  const findings=()=>(one(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='application.auto_review'") as {n:number}).n;
  for(let attempt=1;attempt<MAX_ATTEMPTS;attempt++) {
    assert.deepEqual(await sweepAutoReview(db,()=>NOW+attempt*(RETRY_AFTER_MS+1),"cz",null,aresDown),{reviewed:1,approved:0,retrying:1},`attempt ${attempt}`);
    assert.equal(findings(),0,"no findings while it can still be retried");
  }
  assert.deepEqual(await sweepAutoReview(db,()=>NOW+MAX_ATTEMPTS*(RETRY_AFTER_MS+1),"cz",null,aresDown),{reviewed:1,approved:0,retrying:0});
  assert.equal(findings(),1,"the last attempt hands it to a person with findings");
  assert.equal((one(sql,"SELECT state FROM applications") as {state:string}).state,"submitted");
  // A failed check is final at once: no retry for a domain that is too young.
  const young=migratedDatabase();seed(young);
  assert.deepEqual(await sweepAutoReview(adapter(young),()=>NOW,"cz",null,world({ageDays:10})),{reviewed:1,approved:0,retrying:0});
});

test("each claim takes the time it starts, so a long sweep's last item is not claimed again (finding 1)",async()=>{
  const {sweepAutoReview,RETRY_AFTER_MS}=await import("../lib/business/auto-review-sweep.ts");
  const sql=migratedDatabase();seed(sql);
  let time=NOW;
  // The selection reads the clock first; the claim reads it again eight minutes later.
  const clock=()=>{const t=time;time+=8*60_000;return t;};
  const stalled=async(url:string)=>url.startsWith("https://ares.gov.cz/")?new Response("",{status:503}):world()(url);
  await sweepAutoReview(adapter(sql),clock,"cz",null,stalled);
  const run=one(sql,"SELECT last_started_at AS at FROM auto_review_runs") as {at:number};
  assert.equal(run.at,NOW+8*60_000);
  assert.equal((await sweepAutoReview(adapter(sql),()=>NOW+RETRY_AFTER_MS,"cz",null,stalled)).reviewed,0,"still within ten minutes of its own start");
});

test("overlapping sweeps review an application once; a resubmission after changes is never picked",async()=>{
  const {sweepAutoReview}=await import("../lib/business/auto-review-sweep.ts");
  const sql=migratedDatabase();seed(sql);const db=adapter(sql);
  const [a,b]=await Promise.all([sweepAutoReview(db,()=>NOW,"cz",null,world()),sweepAutoReview(db,()=>NOW,"cz",null,world())]);
  assert.equal(a.reviewed+b.reviewed,1);
  const again=migratedDatabase();seed(again);
  for(const [id,to] of [["t1","under_review"],["t2","changes_requested"]])
    again.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,'a-reviewer','application.transition','app',?,?)")
      .run(id,JSON.stringify({to}),NOW);
  assert.equal((await sweepAutoReview(adapter(again),()=>NOW,"cz",null,world())).reviewed,0);
});

test("a run that lost to a decision made meanwhile writes no findings",async()=>{
  const sql=migratedDatabase();seed(sql);
  let decided=false;
  const racing=async(url:string)=>{if(!decided){decided=true;sql.prepare("UPDATE applications SET state='accepted'").run();}return world({ageDays:10})(url);};
  assert.equal((await new AutoReviewService(adapter(sql)).run("co",NOW,"cz",racing)).status,"manual");
  assert.equal((one(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='application.auto_review'") as {n:number}).n,0);
});

test("applications waiting before the sweep existed are left for a person (finding 3)",()=>{
  const migration=readFileSync("drizzle/0037_auto_review_runs.sql","utf8");
  assert.ok(migration.includes("INSERT INTO `auto_review_runs`")&&migration.includes("WHERE `state` = 'submitted'"));
});

test("a run whose checks throw leaves a findings row and approves nothing",async()=>{
  const sql=migratedDatabase();seed(sql);
  const outcome=await new AutoReviewService(adapter(sql)).run("co",NOW,"cz",async()=>{throw new Error("network");});
  assert.equal(outcome.status,"manual");
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='application.auto_review'").get() as {n:number}).n,1);
  assert.equal((sql.prepare("SELECT state FROM applications").get() as {state:string}).state,"submitted");
});

test("the submit route no longer reviews inside the request",()=>{
  const route=readFileSync("app/api/business/application/submit/route.ts","utf8");
  assert.doesNotMatch(route,/AutoReviewService|waitUntil/);
  const worker=readFileSync("workers/mail/index.ts","utf8");
  assert.ok(worker.includes("sweepAutoReview("));
  // Mail is drained before the review, so account mail never waits behind it (review of #156, finding 2).
  const scheduled=worker.slice(worker.indexOf("async scheduled("));
  assert.ok(scheduled.indexOf("await drainMail(env)")>=0&&scheduled.indexOf("await drainMail(env)")<scheduled.indexOf("sweepAutoReview("));
});

test("look-alike domains never carry the name (independent review, finding B)",()=>{
  for(const [domain,name,legal] of [["skodaauto-servis.cz","Škoda Auto","ŠKODA AUTO a.s."],["apple-repair-shop.com","Apple","Apple Inc."],
    ["applestore-outlet.com","Apple Store","Apple Inc."],["skoda.eu","Škoda Auto","ŠKODA AUTO a.s."]])
    assert.ok(!brandMatches(domain,legal)||!namesAgree(name,legal),domain);
  assert.ok(brandMatches("skoda-auto.cz","ŠKODA AUTO a.s."));
});

test("the applicant's own submission row does not count as a person's decision (finding A)",async()=>{
  const sql=migratedDatabase();seed(sql);
  sql.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES ('s','acc','application.transition','app',?,?)")
    .run(JSON.stringify({from:"draft",to:"submitted"}),NOW);
  assert.equal((await new AutoReviewService(adapter(sql)).run("co",NOW,"on",world())).status,"approved");
});

test("another pending application with the same name or domain label sends both to a person",async()=>{
  const sql=migratedDatabase();seed(sql);
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,website,created_at)
    VALUES ('other','kovarna-2','Kovárna Novák','Kovárna Novák s.r.o.','00000001','kovarna-novak.de','DE','Manufacturing','','https://kovarna-novak.de',?)`).run(NOW);
  assert.equal((await new AutoReviewService(adapter(sql)).run("co",NOW,"on",world())).status,"manual");
});

test("RDAP without the domain's own name is not trusted (finding D)",async()=>{
  const nameless=async()=>new Response(JSON.stringify({events:[{eventAction:"registration",eventDate:"2000-01-01T00:00:00Z"}]}));
  assert.equal(await domainRegisteredAt("kovarna-novak.cz",nameless),null);
});

/** A Czech company whose website is named differently: novak-a-syn s.r.o. at kovarna-brno.cz. */
const other=(over:Partial<CompanyFacts>={})=>facts({domain:"kovarna-brno.cz",website:"https://www.kovarna-brno.cz",
  displayName:"Novák a syn",legalName:"Novák a syn s.r.o.",claimDomain:"kovarna-brno.cz",claimEmail:"jan@kovarna-brno.cz",...over});
function site(pages:Record<string,string>,options:{size?:string|null|"down";ares?:string;archive?:"old"|"recent"|"none"|"other"|"predates"|"redirect"}={}) {
  const base=world({ares:{legalName:options.ares??"Novák a syn s.r.o."}});
  const archive=options.archive??"old";
  return async(url:string)=>{
    if(url.startsWith("https://archive.org/wayback/available")) {
      if(archive==="none")return new Response(JSON.stringify({archived_snapshots:{}}));
      // The domain was registered 900 days before NOW (mid 2024); the cutoff is 180 days before NOW.
      const stamp=archive==="recent"?"20270101000000":archive==="predates"?"20230115093000":"20250315093000";
      return new Response(JSON.stringify({archived_snapshots:{closest:{available:true,status:"200",timestamp:stamp,url:"x"}}}));
    }
    if(url.startsWith("https://web.archive.org/web/"))
      return archive==="redirect"?new Response(null,{status:302,headers:{location:"https://web.archive.org/web/20260101000000id_/https://kovarna-brno.cz/"}})
        :new Response(archive==="other"?"<p>Jiná firma</p>":imprint,{headers:{"content-type":"text/html"}});
    if(url.startsWith("https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty-res/"))
      return options.size==="down"?new Response("",{status:503}):options.size===null?new Response("",{status:404})
        :new Response(JSON.stringify({zaznamy:[{statistickeUdaje:{kategoriePoctuPracovniku:options.size??"220"}}]}));
    const path=url.startsWith("https://kovarna-brno.cz")?new URL(url).pathname:null;
    if(path==="/"&&!("/" in pages))return new Response("<p>Vítejte</p>",{headers:{"content-type":"text/html"}});
    if(path!==null&&!url.startsWith("https://rdap"))return path in pages
      ?new Response(pages[path],{headers:{"content-type":"text/html"}}):new Response("",{status:404});
    return base(url);
  };
}
const imprint="<footer>Novák a syn, s. r. o. &nbsp;|&nbsp; IČO: 261 68 685 | Brno</footer>";

test("imprint: name and IČO found in page text, spacing and entities tolerated",()=>{
  assert.ok(imprintShows(pageText(imprint),"Novák a syn s.r.o.","26168685"));
  assert.ok(!imprintShows(pageText("<p>Novák a syn s.r.o.</p>"),"Novák a syn s.r.o.","26168685"),"the IČO is required");
  assert.ok(!imprintShows(pageText("<p>IČO 126168685 Novák a syn</p>"),"Novák a syn s.r.o.","26168685"),"part of a longer number is not the IČO");
  assert.ok(!imprintShows(pageText("<script>Novák a syn 26168685</script>"),"Novák a syn s.r.o.","26168685"),"scripts are not page text");
});

test("a Czech company with a differently named website is approved through its imprint",async()=>{
  const result=await evaluate(other(),NOW,"cz",site({"/kontakt":imprint}));
  assert.equal(result.eligible,true,JSON.stringify(result.signals));
  assert.ok(result.signals.some(s=>s.name==="imprint"&&s.passed===true));
  assert.ok(result.signals.some(s=>s.name==="history"&&s.passed===true));
});

test("the imprint route refuses: no imprint, a large company, ARES disagreeing, a foreign company",async()=>{
  assert.equal((await evaluate(other(),NOW,"cz",site({"/":"<p>Vítejte</p>"}))).eligible,false,"no imprint");
  assert.equal((await evaluate(other(),NOW,"cz",site({"/":imprint},{size:"510"}))).eligible,false,"10,000+ employees");
  assert.equal((await evaluate(other(),NOW,"cz",site({"/":imprint},{ares:"Úplně jiná s.r.o."}))).eligible,false,"ARES name differs");
  assert.equal((await evaluate(other({country:"DE"}),NOW,"on",site({"/":imprint}))).eligible,false,"no register outside Czechia");
});

test("imprint pages are read on the domain only: a redirect elsewhere is not followed",async()=>{
  const away=async(url:string)=>url.startsWith("https://kovarna-brno.cz")
    ?new Response(null,{status:302,headers:{location:"https://elsewhere.example/"}}):new Response(imprint);
  assert.equal(await findImprint("kovarna-brno.cz","Novák a syn s.r.o.","26168685",away),null);
});

test("imprint route fails closed: register down, no category, 990, new or missing archive",async()=>{
  for(const [name,options] of [["ARES RES down",{size:"down"}],["no category",{size:null}],["990 not stated",{size:"990"}],
    ["archive too recent",{archive:"recent"}],["no archive",{archive:"none"}],["archive shows another company",{archive:"other"}],
    ["snapshot from before the current registration (dropped domain)",{archive:"predates"}],["archive redirects to another capture",{archive:"redirect"}]] as const)
    assert.equal((await evaluate(other(),NOW,"cz",site({"/":imprint},options as Parameters<typeof site>[1]))).eligible,false,name);
});

test("a planted identity on an unrelated aged domain is not approved (documents the residual risk)",async()=>{
  // Someone writes a real small company's name and IČO on their own old domain today:
  // the archive from 180+ days ago does not show it, so it goes to a person.
  assert.equal((await evaluate(other(),NOW,"cz",site({"/":imprint},{archive:"other"}))).eligible,false);
});

test("page text: entities decoded, IČO not glued to a following phone number",()=>{
  assert.ok(imprintShows(pageText("<p>Nov&aacute;k a syn s.r.o., I&#268;O 26168685</p>"),"Novák a syn s.r.o.","26168685"));
  assert.ok(imprintShows(pageText("<p>Nov&#xE1;k a syn s.r.o. IČO: 26168685 602 123 456</p>"),"Novák a syn s.r.o.","26168685"));
  assert.ok(imprintShows(pageText("<p>Novák a syn s.r.o. IČ: 261 68 685</p>"),"Novák a syn s.r.o.","26168685"));
  assert.ok(!imprintShows(pageText("<p>Novák a syn s.r.o. tel 2616 8685</p>"),"Novák a syn s.r.o.","26168685"),"digits are glued only after an IČ label");
});

test("the employee register: the primary record is used",async()=>{
  const {lookupAresSize}=await import("../lib/business/ares.ts");
  const answer=async()=>new Response(JSON.stringify({zaznamy:[{primarniZaznam:false,statistickeUdaje:{kategoriePoctuPracovniku:"220"}},
    {primarniZaznam:true,statistickeUdaje:{kategoriePoctuPracovniku:"510"}}]}));
  assert.deepEqual(await lookupAresSize("26168685",answer),{status:"found",code:510});
});

test("automatic approvals stop at the daily cap",async()=>{
  const sql=migratedDatabase();seed(sql);
  const insert=sql.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,NULL,'application.transition','x',?,?)");
  for(let i=0;i<10;i++)insert.run("auto-"+i,JSON.stringify({auto:true,to:"accepted"}),NOW-1000);
  const outcome=await new AutoReviewService(adapter(sql)).run("co",NOW,"on",world());
  assert.equal(outcome.status,"manual");
  assert.ok(outcome.signals.some(s=>s.name==="cap"&&s.passed===false));
});

test("employee category 000 (no employees) counts as small",async()=>{
  assert.equal((await evaluate(other(),NOW,"cz",site({"/":imprint},{size:"000"}))).eligible,true);
});

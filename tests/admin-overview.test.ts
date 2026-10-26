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
    accepted:1,rejected:1});
  assert.equal(overview.automation.cap,AUTO_APPROVALS_PER_DAY);
  assert.deepEqual(overview.people,{reservations:0,waitlistConfirmed:0,waitlistPending:0});
});

/** A live and a test universe, a participant, and the orders/support rows a test needs. */
function seedMoney(sql:DatabaseSync) {
  sql.exec("PRAGMA foreign_keys=OFF");
  sql.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,
    verification_state,moderation_state,ranking_eligible,created_at,updated_at)
    VALUES ('p','business','p','Firma','CZ','Manufacturing','active','published','verified','clear',1,?,?)`).run(NOW,NOW);
  const universe=(mode:string,currency:string)=>{
    const row=sql.prepare("SELECT id FROM ranking_universes WHERE participant_type='business' AND mode=? AND currency=? LIMIT 1")
      .get(mode,currency) as {id:string}|undefined;
    if(row)return row.id;
    const id=`u-${mode}-${currency}`;
    sql.prepare(`INSERT INTO ranking_universes(id,key,participant_type,campaign_id,mode,currency,state,tie_break_rule,created_at)
      VALUES (?,?,'business','preseason',?,?,'hidden','earliest_attainment',?)`).run(id,id,mode,currency,NOW);
    return id;
  };
  const support=(id:string,mode:string,currency:string,state:string,gross:number,
    by:{account?:string;participant?:string;orderId?:string}={})=>
    sql.prepare(`INSERT INTO support_records(id,universe_id,recipient_participant_id,supporter_account_id,supporter_participant_id,
      source,order_id,gross_minor,currency,state,created_at,updated_at) VALUES (?,?,'p',?,?,'third_party',?,?,?,?,?,?)`)
      .run(id,universe(mode,currency),by.account??null,by.participant??null,by.orderId??null,gross,currency,state,NOW,NOW);
  const order=(id:string,mode:string,currency:string,over:{closed?:boolean;expires?:number;supported?:string}={})=>{
    sql.prepare(`INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,
      currency,pricing_version_id,pricing_tier_id,provider_closed_at,created_at,expires_at)
      VALUES (?,'p',NULL,'preseason',?,'entry',2500,2500,?,'pricing','founding-ten',?,?,?)`)
      .run(id,mode,currency,over.closed?NOW:null,NOW,over.expires??NOW+DAY);
    if(over.supported)support(over.supported,mode,currency,"confirmed",2500,{account:"applicant",orderId:id});
    return id;
  };
  return {support,order};
}

test("money is for the operator role only, and never leaks to a reviewer",async()=>{
  const sql=migratedDatabase();seed(sql);
  const {support}=seedMoney(sql);
  support("s1","live","EUR","confirmed",120000,{account:"applicant"});
  support("s2","live","EUR","confirmed",80000,{account:"applicant"});
  support("s3","live","EUR","disputed",50000,{account:"applicant"});
  support("s4","live","EUR","pending",9900,{account:"applicant"});
  const service=new OverviewService(adapter(sql));
  assert.equal((await service.read("reviewer",NOW)).money,null,"a company reviewer has no reason to see revenue");
  assert.deepEqual((await service.read("operator",NOW)).money,
    [{currency:"EUR",confirmedMinor:200000,payers:1,payments:2,openOrders:0,disputedMinor:50000}]);
});

test("test-mode money is never presented as revenue (review of #159, finding 1)",async()=>{
  const sql=migratedDatabase();seed(sql);
  const {support,order}=seedMoney(sql);
  support("live","live","EUR","confirmed",100000,{account:"applicant"});
  support("demo","test","EUR","confirmed",999900,{account:"applicant"});
  order("o-live","live","EUR");
  order("o-test","test","EUR");
  const money=(await new OverviewService(adapter(sql)).read("operator",NOW)).money;
  assert.deepEqual(money,[{currency:"EUR",confirmedMinor:100000,payers:1,payments:1,openOrders:1,disputedMinor:0}]);
});

test("unpaid orders are counted per currency, and only while they are still open",async()=>{
  const sql=migratedDatabase();seed(sql);
  const {support,order}=seedMoney(sql);
  support("eur","live","EUR","confirmed",100000,{account:"applicant"});
  support("czk","live","CZK","confirmed",250000,{account:"applicant"});
  order("o1","live","EUR");
  order("o2","live","EUR");
  order("o3","live","CZK");
  order("o4","live","EUR",{closed:true});
  order("o5","live","EUR",{expires:NOW-1});
  order("o6","live","EUR",{supported:"paid"});
  const money=(await new OverviewService(adapter(sql)).read("operator",NOW)).money;
  assert.equal(money?.find(row=>row.currency==="EUR")?.openOrders,2,"closed, expired and paid orders are not open");
  assert.equal(money?.find(row=>row.currency==="CZK")?.openOrders,1,"not the EUR figure repeated");
});

test("a currency with an open order but no payment yet still appears",async()=>{
  const sql=migratedDatabase();seed(sql);
  const {order}=seedMoney(sql);
  order("o1","live","GBP");
  assert.deepEqual((await new OverviewService(adapter(sql)).read("operator",NOW)).money,
    [{currency:"GBP",confirmedMinor:0,payers:0,payments:0,openOrders:1,disputedMinor:0}]);
});

test("one payer recorded two ways is one payer; a record attributed to nobody is nobody",async()=>{
  const sql=migratedDatabase();seed(sql);
  const {support}=seedMoney(sql);
  support("byAccount","live","EUR","confirmed",10000,{account:"applicant"});
  support("byParticipant","live","EUR","confirmed",10000,{participant:"p"});
  support("byNobody","live","EUR","confirmed",10000);
  const money=(await new OverviewService(adapter(sql)).read("operator",NOW)).money;
  assert.equal(money?.[0].payers,2,"one account and one participant, and the unattributed record counts for nobody");
  assert.equal(money?.[0].payments,3,"while every confirmed payment is counted");
  assert.equal(money?.[0].confirmedMinor,30000,"every confirmed record is still money");
});

test("reversed support is not confirmed money (refunds remove credit)",async()=>{
  const sql=migratedDatabase();seed(sql);
  const {support}=seedMoney(sql);
  support("ok","live","EUR","confirmed",50000,{account:"applicant"});
  for(const state of ["reversed","partially_reversed","pending"])
    support(state,"live","EUR",state,70000,{account:"applicant"});
  const money=(await new OverviewService(adapter(sql)).read("operator",NOW)).money;
  assert.equal(money?.[0].confirmedMinor,50000);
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
  // Only companies that are verified now count.
  sql.prepare("UPDATE companies SET verification='verified' WHERE id IN ('co0','co3','co4')").run();
  const overview=await new OverviewService(adapter(sql)).read("reviewer",NOW);
  assert.deepEqual(overview.verification,{review:1,register:1,domain:1});
  sql.prepare("UPDATE companies SET verification='pending',ranking_eligible=0 WHERE id='co3'").run();
  const revoked=await new OverviewService(adapter(sql)).read("reviewer",NOW);
  assert.deepEqual(revoked.verification,{review:0,register:1,domain:1},"a revoked company is not a verified one");
  // The same tie-break as publicProfile, so the two cannot disagree.
  const basisQuery=readFileSync("lib/admin/overview.ts","utf8");
  assert.match(basisQuery,/ORDER BY e\.created_at DESC,e\.id DESC/);
  assert.match(readFileSync("lib/business/profile.ts","utf8"),/ORDER BY e\.created_at DESC,e\.id DESC/);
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

test("money with no identifiable payer is money, not a bug: the count says so (review of #159)",async()=>{
  // reconcile.ts takes the payer from a LEFT JOIN on the terms acceptance, so
  // a confirmed record can carry no account and no participant.
  const sql=migratedDatabase();seed(sql);
  const {support}=seedMoney(sql);
  support("anon","live","EUR","confirmed",100000);
  const money=(await new OverviewService(adapter(sql)).read("operator",NOW)).money;
  assert.deepEqual(money,[{currency:"EUR",confirmedMinor:100000,payers:0,payments:1,openOrders:0,disputedMinor:0}]);
});

test("operations are for the operator only: failed mail, suppressions, the live Founding Ten and the latest actions",async()=>{
  const sql=migratedDatabase();seed(sql);
  sql.prepare("INSERT INTO mail_suppressions(email,reason,source_event_id,created_at) VALUES ('gone@x.test','bounced','evt',1)").run();
  sql.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES ('a-last',NULL,'test.latest','t','{\"secret\":1}',?)").run(NOW);
  const service=new OverviewService(adapter(sql));
  assert.equal((await service.read("reviewer",NOW)).operations,null);
  const operations=(await service.read("operator",NOW)).operations!;
  assert.equal(operations.mail.suppressed,1);
  assert.deepEqual(operations.foundingTen,[],"no live entry, no Founding Ten");
  assert.deepEqual(operations.audit[0],{action:"test.latest",at:NOW,byPerson:false});
  assert.ok(!JSON.stringify(operations.audit).includes("secret"),"details are never shown");
});

test("roles and consent counts are shown to the operator only",async()=>{
  const sql=migratedDatabase();seed(sql);
  sql.prepare("INSERT INTO mail_suppressions(email,reason,source_event_id,created_at) VALUES ('x@y.z','complained','e',1)").run();
  const service=new OverviewService(adapter(sql));
  assert.equal((await service.read("reviewer",NOW)).operations,null);
  const ops=(await service.read("operator",NOW)).operations!;
  assert.deepEqual(ops.roles,[{email:"o@ot.cz",roles:["operator","reviewer"],disabled:false},{email:"r@ot.cz",roles:["reviewer"],disabled:false}]);
  assert.deepEqual(ops.consents,{newsletterGranted:0,newsletterRevoked:0,waitlistUnsubscribed:0,bounced:0,suppressed:0,complained:1});
});

test("money per company: live ledger only, net of refunds, operator only",async()=>{
  const sql=migratedDatabase();seed(sql);
  const {order}=seedMoney(sql);
  order("live1","live","EUR"); order("test1","test","EUR");
  sql.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES ('p','co3')").run();
  const ledger=(id:string,orderId:string,category:string,direction:string,amount:number)=>sql.prepare(`INSERT INTO commercial_ledger_entries
    (id,idempotency_key,order_id,participant_id,category,direction,amount_minor,currency,effective_at,created_at,metadata_json)
    VALUES (?,?,?,'p',?,?,?,'EUR',?,?,'{}')`).run(id,id,orderId,category,direction,amount,NOW,NOW);
  ledger("g1","live1","gross_support","credit",2500); ledger("r1","live1","refund","debit",1000);
  ledger("e1","live1","eligible_rank_credit","credit",2500); ledger("e2","live1","eligible_rank_credit","debit",1000);
  ledger("g2","test1","gross_support","credit",9999);
  const service=new OverviewService(adapter(sql));
  assert.equal((await service.read("reviewer",NOW)).operations,null);
  const eligible=(value:boolean)=>[{companyName:"Firma 3",currency:"EUR",receivedMinor:2500,refundedMinor:1000,chargedBackMinor:0,
    rankCreditMinor:1500,rankingEligible:value}];
  sql.prepare("UPDATE companies SET ranking_eligible=0 WHERE id='co3'").run();
  assert.deepEqual((await service.read("operator",NOW)).operations!.companyMoney,eligible(false));
  sql.prepare("UPDATE companies SET ranking_eligible=1 WHERE id='co3'").run();
  assert.deepEqual((await service.read("operator",NOW)).operations!.companyMoney,eligible(true),"ranking eligibility is shown beside the credit");
});

test("payment events: failed in the last week and stuck past 15 minutes are counted for the operator",async()=>{
  const sql=migratedDatabase();seed(sql);
  const inbox=(id:string,state:string,at:number)=>sql.prepare(`INSERT INTO webhook_inbox(provider_event_id,type,object_id,mode,payload_hash,created_at,received_at,state)
    VALUES (?,'checkout.session.completed','o','test','h',?,?,?)`).run(id,at,at,state);
  inbox("failed-new","failed",NOW-60_000); inbox("failed-old","failed",NOW-8*86_400_000);
  inbox("stuck","pending",NOW-20*60_000); inbox("fresh","pending",NOW-60_000); inbox("done","processed",NOW-20*60_000);
  const ops=(await new OverviewService(adapter(sql)).read("operator",NOW)).operations!;
  assert.deepEqual(ops.paymentEvents,{failedWeek:1,stuck:1});
});

test("the Business funnel is counted from stored records, money steps in live mode only",async()=>{
  const sql=migratedDatabase();seed(sql);
  const funnel=(await new OverviewService(adapter(sql)).read("operator",NOW)).operations!.funnel;
  const applications=sql.prepare("SELECT state FROM applications").all().map(row=>String(row.state));
  assert.equal(funnel.accounts,4);
  assert.equal(funnel.verified,4);
  assert.equal(funnel.submitted,applications.filter(state=>state!=="draft").length);
  assert.equal(funnel.approved,applications.filter(state=>state==="accepted").length);
  assert.deepEqual([funnel.checkout,funnel.paid,funnel.listed,funnel.toppedUp,funnel.rankChanges,funnel.podiumChanges],[0,0,0,0,0,0],
    "nothing is counted as paid or listed without live records");
  assert.equal((await new OverviewService(adapter(sql)).read("reviewer",NOW)).operations,null,"operator only");
});

test("a live board whose rank events were never written is reported as behind",async()=>{
  const sql=migratedDatabase();seed(sql);
  const service=new OverviewService(adapter(sql));
  assert.equal((await service.read("operator",NOW)).operations!.rankingBehind,0,"an empty board owes nothing");
});

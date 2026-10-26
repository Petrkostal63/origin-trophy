import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { PersonCheckoutService, personParticipantId, type PersonCheckoutProvider } from "../lib/people/checkout.ts";
import { PERSON_PAYMENT_TERMS_VERSION } from "../lib/people/payment-terms.ts";
import { PaymentReconciler, type ProviderPayment } from "../lib/preseason/reconcile.ts";
import { personBoard } from "../lib/people/board.ts";

/** People payments: only an approved entry pays, from EUR 10; confirmed money ranks it and a refund takes it away. */
function setup() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; }};
  }
  const db:Database={prepare,async batch<T>(s:Statement[]){sql.exec("BEGIN");try{const out=[];for(const x of s)out.push(await x.all<T>());sql.exec("COMMIT");return out;}catch(e){sql.exec("ROLLBACK");throw e;}}};
  const person=(id:string,state="approved")=>{
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,created_at) VALUES (?,'password',?,?,1,1)`).run(id,id,`${id}@p.test`);
    sql.prepare(`INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,created_at) VALUES (?,?,?,?,1,1)`).run(`r-${id}`,id,`Name ${id}`,`name${id}`);
    sql.prepare(`INSERT INTO person_profiles(account_id,reservation_id,display_name,country,category,adult_attested_at,self_attested_at,state,
      reviewed_by,approved_day,created_at,updated_at) VALUES (?,?,?,'CZ','music',1,1,?,?,?,1,1)`)
      .run(id,`r-${id}`,`Name ${id}`,state,state==="approved"?id:null,state==="approved"?"2027-01-01":null);
  };
  let n=0;
  const sessions:string[]=[];
  const provider:PersonCheckoutProvider={mode:"test",async create(order){sessions.push(order.id);return {id:`cs_test_${order.id}`,url:`https://checkout.stripe.test/${order.id}`};}};
  return {sql,db,person,provider,sessions,service:new PersonCheckoutService(db,()=>`id-${++n}`,"test")};
}
const NOW=Date.UTC(2027,0,18,10);
const pay=(amountMinor:number)=>({amountMinor,termsAccepted:true,termsVersion:PERSON_PAYMENT_TERMS_VERSION});

test("only an approved entry may pay, at least EUR 10, with the current terms", async () => {
  const {person,service,provider}=setup();
  person("ok");person("pending","pending");
  assert.deepEqual(await service.start("pending",pay(1000),NOW,provider),{status:"rejected",reason:"not_eligible"});
  assert.deepEqual(await service.start("ok",{...pay(1000),termsAccepted:false},NOW,provider),{status:"rejected",reason:"terms_required"});
  assert.deepEqual(await service.start("ok",{...pay(1000),termsVersion:"old"},NOW,provider),{status:"rejected",reason:"terms_version_stale"});
  assert.deepEqual(await service.start("ok",pay(999),NOW,provider),{status:"rejected",reason:"amount_below_minimum"});
  assert.deepEqual(await service.start("ok",pay(1000),NOW,{...provider,mode:"live"}),{status:"rejected",reason:"provider_unavailable"});
  const started=await service.start("ok",pay(1500),NOW,provider);
  assert.equal(started.status,"created");
});

test("an open checkout is resumed, and three unpaid attempts a day is the limit", async () => {
  const {sql,person,service,provider}=setup();
  person("p");
  const first=await service.start("p",pay(1000),NOW,provider);
  const again=await service.start("p",pay(5000),NOW+1,provider);
  if(first.status==="rejected"||again.status==="rejected")throw new Error("start");
  assert.equal(again.status,"resumed");
  assert.equal(first.orderId,again.orderId);
  sql.prepare("UPDATE payment_orders SET provider_closed_at=? ").run(NOW+2);
  assert.equal((await service.start("p",pay(1000),NOW+3,provider)).status,"created");
  sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE provider_closed_at IS NULL").run(NOW+4);
  assert.equal((await service.start("p",pay(1000),NOW+5,provider)).status,"created");
  sql.prepare("UPDATE payment_orders SET provider_closed_at=? WHERE provider_closed_at IS NULL").run(NOW+6);
  assert.deepEqual(await service.start("p",pay(1000),NOW+7,provider),{status:"rejected",reason:"too_many_attempts"});
  assert.equal(sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='person_payment.checkout_started'").get()?.n,3);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM person_payment_terms_acceptances").get()?.n,3);
});

test("confirmed money puts the person on the People board; a full refund takes them off", async () => {
  const {db,person,service,provider}=setup();
  person("a");person("b");
  const a=await service.start("a",pay(2000),NOW,provider);
  const b=await service.start("b",pay(1000),NOW,provider);
  if(a.status==="rejected"||b.status==="rejected")throw new Error("start");
  const reconciler=new PaymentReconciler(db,()=>crypto.randomUUID());
  const state=new Map<string,ProviderPayment>();
  const paid=(orderId:string,amount:number,refunded=0):ProviderPayment=>({orderId,checkoutId:`cs_test_${orderId}`,currency:"EUR",companyId:null,
    receivedMinor:amount,refundedMinor:refunded,disputes:[],paidAt:NOW+10,closed:true});
  state.set(a.orderId,paid(a.orderId,2000));state.set(b.orderId,paid(b.orderId,1000));
  for(const id of [a.orderId,b.orderId])
    assert.equal(await reconciler.reconcile({providerEventId:`evt-${id}`,orderId:id,mode:"test",observedAt:NOW+10,now:NOW+10},async o=>state.get(o.id)!),"applied");
  assert.deepEqual((await personBoard(db,"test")).map(r=>[r.rank,r.displayName]),[[1,"Name a"],[2,"Name b"]]);
  assert.deepEqual(await personBoard(db,"live"),[],"test money never reaches the live board");
  state.set(a.orderId,paid(a.orderId,2000,2000));
  await reconciler.reconcile({providerEventId:`evt-refund`,orderId:a.orderId,mode:"test",observedAt:NOW+20,now:NOW+20},async o=>state.get(o.id)!);
  assert.deepEqual((await personBoard(db,"test")).map(r=>r.displayName),["Name b"]);
  assert.ok(personParticipantId("a").startsWith("person-"));
});

test("review of #184: live money confirmed after an entry was withdrawn never ranks and shows as a refund owed to operators", async () => {
  const {sql,db,person}=setup();
  person("p");
  const live=new PersonCheckoutService(db,()=>crypto.randomUUID(),"live");
  const provider:PersonCheckoutProvider={mode:"live",async create(order){return {id:`cs_live_${order.id}`,url:"https://checkout.stripe.test/x"};}};
  const started=await live.start("p",pay(3000),NOW,provider);
  if(started.status==="rejected")throw new Error("start");
  sql.prepare("UPDATE person_profiles SET state='rejected',approved_day=NULL WHERE account_id='p'").run();
  const reconciler=new PaymentReconciler(db,()=>crypto.randomUUID());
  assert.equal(await reconciler.reconcile({providerEventId:"evt-late",orderId:started.orderId,mode:"live",observedAt:NOW+5,now:NOW+5},
    async o=>({orderId:o.id,checkoutId:`cs_live_${o.id}`,currency:"EUR",companyId:null,receivedMinor:3000,refundedMinor:0,disputes:[],paidAt:NOW+5,closed:true})),"applied");
  assert.deepEqual(await personBoard(db,"live"),[]);
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,email_verified_at,work_email_verified_at,created_at) VALUES ('op','password','op','op@p.test',1,1,1)").run();
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('op','reviewer',1),('op','operator',1)").run();
  const { OverviewService }=await import("../lib/admin/overview.ts");
  const overview=await new OverviewService(db).read("op",NOW+10);
  assert.deepEqual(overview.operations?.personMoney.map(r=>[r.displayName,r.receivedMinor,r.listed,r.refundOwed]),[["Name p",3000,false,true]]);
});

import { locales } from "../lib/i18n/locales.ts";
import { installDatabaseClock } from "./helpers/database-clock.ts";
import { mailDatabase } from "./helpers/mail-requests.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { MINIMUM_ITERATIONS, hashPassword } from "../lib/auth/password.ts";
import { handleCsrfToken, handleSignIn } from "../lib/auth/endpoints.ts";
import { generateTotpSecret, totpCode } from "../lib/auth/totp.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import { handleMilestoneSync } from "../lib/launch/endpoints.ts";
import {
  LaunchMilestoneService, PUBLIC_SITE_URL, type MilestoneReport,
} from "../lib/launch/milestone-service.ts";
import {
  COMPANY_MILESTONE_COUNTS, POST_CHANNELS, POST_LANGUAGES, WAITLIST_MILESTONE_COUNTS, X_POST_LIMIT, formatEuro,
  milestoneDefinitions, milestonePosts, milestoneTitle, postSiteUrl, reachedMilestones, xLength,
  type MilestoneDefinition,
} from "../lib/launch/milestones.ts";
import { launchPricing, type Pricing } from "../lib/preseason/rules.ts";
import { launchAdminCopy } from "../lib/i18n/launch-admin.ts";

/**
 * Launch milestones: what a real count has reached, the honest texts that go
 * with it, the idempotent record of when, and who may see and record it.
 */

const ids=(counts:{confirmedCompanies:number;confirmedWaitlist:number},pricing:Pricing=launchPricing)=>
  reachedMilestones(counts,pricing).map(definition=>definition.id);
const none={confirmedCompanies:0,confirmedWaitlist:0};

test("the milestones are exactly these, in announcement order",()=>{
  assert.deepEqual(milestoneDefinitions(launchPricing).map(definition=>[definition.id,definition.kind,definition.threshold]),[
    ["founding-ten-full","founding_ten_full",10],
    ["companies-50","companies",50],["companies-100","companies",100],
    ["price-change-10","price_change",10],["price-change-100","price_change",100],
    ["waitlist-100","waitlist",100],["waitlist-500","waitlist",500],["waitlist-1000","waitlist",1000],
  ]);
  assert.deepEqual([...COMPANY_MILESTONE_COUNTS],[50,100]);
  assert.deepEqual([...WAITLIST_MILESTONE_COUNTS],[100,500,1000]);
});

test("nothing is reached by zero, and the boundary is inclusive: exactly N reaches N",()=>{
  assert.deepEqual(ids(none),[]);
  // Founding Ten full, and the price change after it, at exactly 10 confirmed companies.
  assert.deepEqual(ids({...none,confirmedCompanies:9}),[]);
  assert.deepEqual(ids({...none,confirmedCompanies:10}),["founding-ten-full","price-change-10"]);
  assert.deepEqual(ids({...none,confirmedCompanies:11}),["founding-ten-full","price-change-10"]);
  assert.deepEqual(ids({...none,confirmedCompanies:49}),["founding-ten-full","price-change-10"]);
  assert.deepEqual(ids({...none,confirmedCompanies:50}),["founding-ten-full","companies-50","price-change-10"]);
  assert.deepEqual(ids({...none,confirmedCompanies:99}),["founding-ten-full","companies-50","price-change-10"]);
  assert.deepEqual(ids({...none,confirmedCompanies:100}),
    ["founding-ten-full","companies-50","companies-100","price-change-10","price-change-100"]);
  assert.equal(ids({...none,confirmedCompanies:5000}).length,5);
  // The waitlist is its own count and never moves a company milestone.
  assert.deepEqual(ids({...none,confirmedWaitlist:99}),[]);
  assert.deepEqual(ids({...none,confirmedWaitlist:100}),["waitlist-100"]);
  assert.deepEqual(ids({...none,confirmedWaitlist:499}),["waitlist-100"]);
  assert.deepEqual(ids({...none,confirmedWaitlist:500}),["waitlist-100","waitlist-500"]);
  assert.deepEqual(ids({...none,confirmedWaitlist:999}),["waitlist-100","waitlist-500"]);
  assert.deepEqual(ids({...none,confirmedWaitlist:1000}),["waitlist-100","waitlist-500","waitlist-1000"]);
  assert.deepEqual(ids({confirmedCompanies:0,confirmedWaitlist:100000}),["waitlist-100","waitlist-500","waitlist-1000"]);
});

test("a count that is not a whole non-negative number reaches nothing and throws",()=>{
  for(const bad of [-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])
    for(const key of ["confirmedCompanies","confirmedWaitlist"] as const)
      assert.throws(()=>reachedMilestones({...none,[key]:bad},launchPricing),/Invalid milestone count/,`${key}=${bad}`);
});

test("the price-change milestones follow the pricing configuration, not a number written here",()=>{
  const price=(milestone:MilestoneDefinition)=>[milestone.threshold,milestone.previousMinimumMinor,milestone.nextMinimumMinor];
  assert.deepEqual(milestoneDefinitions(launchPricing).filter(milestone=>milestone.kind==="price_change").map(price),
    [[10,2500,5000],[100,5000,10000]]);
  const custom:Pricing={...launchPricing,foundingBadgeLimit:5,tiers:[
    {id:"a",throughOrdinal:5,minimumMinor:2000},{id:"b",throughOrdinal:20,minimumMinor:3000},{id:"c",throughOrdinal:null,minimumMinor:4000}]};
  const definitions=milestoneDefinitions(custom);
  assert.deepEqual(definitions.filter(milestone=>milestone.kind==="price_change").map(price),[[5,2000,3000],[20,3000,4000]]);
  assert.equal(definitions.find(milestone=>milestone.kind==="founding_ten_full")!.threshold,5);
  assert.equal(definitions.find(milestone=>milestone.kind==="founding_ten_full")!.nextMinimumMinor,3000);
  assert.deepEqual(ids({...none,confirmedCompanies:5},custom),["founding-ten-full","price-change-5"]);
  // No Founding Ten milestone when the pricing has no badge limit.
  assert.ok(!milestoneDefinitions({...launchPricing,foundingBadgeLimit:0}).some(milestone=>milestone.kind==="founding_ten_full"));
});

const BANNED_EN=/\b(winner|winners|win|won|best|top|number one|champion|champions|leading|leader|first place|space|galaxy|orbit|rocket|stars?|cosmic|universe)\b/i;
const BANNED_CS=/(vítěz|nejlepší|špička|jednička|první místo|šampion|vesmír|galaxi|orbit|raket|hvězd|kosmick)/i;
const reachedAll=milestoneDefinitions(launchPricing);

test("every reached milestone has six posts: Czech and English for LinkedIn, X and Instagram",()=>{
  for(const definition of reachedAll) {
    const posts=milestonePosts(definition,PUBLIC_SITE_URL);
    assert.equal(posts.length,POST_LANGUAGES.length*POST_CHANNELS.length,definition.id);
    for(const language of POST_LANGUAGES)for(const channel of POST_CHANNELS)
      assert.equal(posts.filter(post=>post.language===language&&post.channel===channel).length,1,`${definition.id} ${language} ${channel}`);
    const title=milestoneTitle(definition);
    assert.ok(title.en.length>5&&title.cs.length>5);
    for(const post of posts) {
      assert.ok(post.text.length>40,`${definition.id}`);
      assert.ok(!post.text.includes("undefined")&&!post.text.includes("NaN")&&!post.text.includes("{"),post.text);
    }
  }
});

test("posts say only what is true: real numbers, paid visibility, no verdicts, no theme language",()=>{
  for(const definition of reachedAll)
    for(const post of milestonePosts(definition,PUBLIC_SITE_URL)) {
      const where=`${definition.id} ${post.language} ${post.channel}`;
      assert.doesNotMatch(post.text,post.language==="en"?BANNED_EN:BANNED_CS,where);
      assert.doesNotMatch(post.text,/!/,`${where}: no exclamation marks`);
      // Never presented as a superlative or a quality claim in either language.
      // ("not guaranteed" is the honest sentence; only an unqualified promise is refused.)
      assert.doesNotMatch(post.text,/(?<!not )guarantee/i,where);
      assert.doesNotMatch(post.text,/(?<!ne)zaručuj|(?<!ne)zaručen/i,where);
      if(definition.kind!=="waitlist") {
        // Anything about the board carries the paid-visibility statement.
        assert.match(post.text,post.language==="en"?/paid visibility/:/placen[áé] viditelnost/,where);
        assert.match(post.text,post.language==="en"?/not a quality ranking/:/ne(?:ní)? hodnocení(?:m)? kvality|Není hodnocením kvality/,where);
      }
      if(post.channel!=="instagram")assert.ok(post.text.includes("https://origintrophy.com"),where);
    }
});

test("the numbers in a post are the milestone's own, with 'at least' wherever a count could have passed it",()=>{
  const text=(id:string,language:"cs"|"en",channel:"linkedin"|"x"|"instagram"="linkedin")=>
    milestonePosts(reachedAll.find(definition=>definition.id===id)!,PUBLIC_SITE_URL)
      .find(post=>post.language===language&&post.channel===channel)!.text;
  assert.match(text("companies-50","en"),/^At least 50 companies have confirmed their entry/);
  assert.match(text("companies-100","cs"),/^Nejméně 100 firem potvrdilo vstup/);
  assert.match(text("waitlist-100","en"),/^At least 100 people have confirmed/);
  assert.match(text("waitlist-500","cs"),/^Nejméně 500 lidí potvrdilo/);
  assert.match(text("waitlist-1000","en"),/^At least 1,000 people/);
  assert.match(text("waitlist-1000","cs"),/^Nejméně 1\s000 lidí/);
  // Founding Ten is capped at its limit, so it is stated exactly.
  assert.match(text("founding-ten-full","en"),/^Founding Ten is full\. 10 companies have confirmed their entry/);
  assert.match(text("founding-ten-full","cs"),/^Founding Ten je obsazeno\. 10 firem potvrdilo vstup/);
  // Prices come from the tiers, in each language's own money format, and are minimums.
  const change10=text("price-change-10","en");
  assert.match(change10,/up to company 10: ?|was EUR 25 up to company 10\. From company 11 it is EUR 50\./);
  assert.match(change10,/Minimum entry prices are not guaranteed positions\./);
  assert.match(text("price-change-10","cs"),/Minimální vstup byl do 10\. firmy 25 EUR\. Od 11\. firmy je 50 EUR\./);
  assert.match(text("price-change-100","en"),/was EUR 50 up to company 100\. From company 101 it is EUR 100\./);
  assert.match(text("price-change-100","cs"),/Od 101\. firmy je 100 EUR\./);
  assert.match(text("founding-ten-full","en"),/From company 11, the minimum entry is EUR 50\./);
  assert.match(text("price-change-100","en","instagram"),/Up to company 100: EUR 50\. From company 101: EUR 100\./);
  // The waitlist posts do not promise a place, a price or a date.
  for(const language of ["en","cs"] as const) {
    const waitlist=text("waitlist-100",language);
    assert.doesNotMatch(waitlist,/EUR|\bdate\b|\bdatum\b|\bplace\b|\bmísto\b/);
    assert.match(waitlist,language==="en"?/after the announcement/:/po oznámení/);
  }
  assert.equal(formatEuro("en",5000),"EUR 50");
  assert.equal(formatEuro("cs",5000),"50 EUR");
  assert.equal(formatEuro("en",2550),"EUR 25.50");
  assert.throws(()=>formatEuro("en",-1));
});

test("every X post fits X's limit, counting a link the way X does",()=>{
  for(const definition of reachedAll)
    for(const post of milestonePosts(definition,PUBLIC_SITE_URL).filter(post=>post.channel==="x"))
      assert.ok(xLength(post.text)<=X_POST_LIMIT,`${definition.id} ${post.language}: ${xLength(post.text)}`);
  assert.equal(xLength("a https://origintrophy.com/join b"),1+1+23+1+1);
  assert.equal(xLength("čšž"),3);
});

test("posts link only to the public https origin",()=>{
  assert.equal(postSiteUrl("https://origintrophy.com"),"https://origintrophy.com");
  assert.equal(postSiteUrl("https://origintrophy.com/"),"https://origintrophy.com");
  for(const bad of ["http://origintrophy.com","https://u:p@origintrophy.com","https://origintrophy.com/x","https://origintrophy.com/?q=1","nope"])
    assert.throws(()=>postSiteUrl(bad),bad);
  assert.equal(PUBLIC_SITE_URL,"https://origintrophy.com");
});

// ---------------------------------------------------------------------------
// The service, against a real migrated database.

function migrated() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}
const PASSWORD="correct horse battery staple";
async function seedAccount(sql:DatabaseSync,id:string,role:string,totpSecret?:string) {
  const email=`${id}@example.test`;
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,created_at,email_verified_at,platform_role,username)
    VALUES(?,'password',?,?,1,1,?,?)`).run(id,email,email,role,role==="user"?null:id);
  const credential=await hashPassword(PASSWORD,MINIMUM_ITERATIONS);
  sql.prepare(`INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at)
    VALUES(?,?,?,?,?,1)`).run(id,credential.algorithm,credential.iterations,credential.salt,credential.hash);
  if(totpSecret) {
    const sealed=await PROTECTOR.seal(totpSecret,`totp:${id}`);
    sql.prepare("UPDATE accounts SET totp_secret=?,totp_enrolled_at=1 WHERE id=?").run(JSON.stringify(sealed),id);
  }
}
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("milestone-test",new Uint8Array(32).fill(7));
function seedCompanies(sql:DatabaseSync,count:number) {
  // Entries are written by the payment flow; here they are seeded directly, in order.
  sql.exec("PRAGMA foreign_keys=OFF");
  for(let ordinal=1;ordinal<=count;ordinal++)
    sql.prepare("INSERT INTO founding_entries(company_id,campaign_id,mode,ordinal,confirmed_at,order_id,founding_ten) VALUES (?,?,?,?,?,?,?)")
      .run(`c${ordinal}`,"preseason","live",ordinal,10_000+ordinal*100,`o${ordinal}`,ordinal<=10?1:0);
  sql.exec("PRAGMA foreign_keys=ON");
}
function seedWaitlist(sql:DatabaseSync,count:number,start=0) {
  for(let i=0;i<count;i++)
    sql.prepare(`INSERT INTO waitlist_signups(id,email_normalized,email,kind,locale,consent_text_version,consented_at,status,
      confirm_requested_at,confirmed_at,unsubscribe_token,created_at,updated_at)
      VALUES (?,?,?,'company','en','waitlist-consent.v1',1,'confirmed',1,?,?,1,1)`)
      .run(`w${start+i}`,`p${start+i}@example.test`,`p${start+i}@example.test`,50_000+(start+i)*10,`t${start+i}`.padEnd(40,"x"));
}
const stored=(sql:DatabaseSync)=>sql.prepare("SELECT * FROM launch_milestones ORDER BY id").all() as Record<string,unknown>[];

test("syncing records each reached milestone once, at the real moment it was reached, and audits it",async()=>{
  const sql=migrated();
  try {
    await seedAccount(sql,"admin-1","admin");
    seedCompanies(sql,12);
    seedWaitlist(sql,100);
    const service=new LaunchMilestoneService(mailDatabase(sql));
    const report=await service.sync("admin-1",90_000);
    assert.deepEqual(report.counts,{confirmedCompanies:12,confirmedWaitlist:100});
    assert.deepEqual(report.reached.map(milestone=>milestone.id).sort(),
      ["founding-ten-full","price-change-10","waitlist-100"]);
    const rows=stored(sql);
    assert.equal(rows.length,3);
    const byId=Object.fromEntries(rows.map(row=>[row.id as string,row]));
    // reached_at is the confirmation time of the Nth company and the Nth sign-up, not "now".
    assert.equal(byId["founding-ten-full"].reached_at,10_000+10*100);
    assert.equal(byId["price-change-10"].reached_at,10_000+10*100);
    assert.equal(byId["waitlist-100"].reached_at,50_000+99*10);
    // The count seen when it was first recorded, which may be past the threshold.
    assert.equal(byId["founding-ten-full"].reached_count,12);
    assert.equal(byId["waitlist-100"].reached_count,100);
    assert.equal(byId["waitlist-100"].recorded_at,90_000);
    assert.equal(byId["waitlist-100"].recorded_by,"admin-1");
    const audit=sql.prepare("SELECT id,actor_id AS actor,action,target_id AS target,details_json AS details FROM audit_events WHERE action='launch.milestone_recorded' ORDER BY id").all() as
      {id:string;actor:string;action:string;target:string;details:string}[];
    assert.deepEqual(audit.map(row=>row.id),["launch-milestone:founding-ten-full","launch-milestone:price-change-10","launch-milestone:waitlist-100"]);
    assert.ok(audit.every(row=>row.actor==="admin-1"));
    assert.deepEqual(JSON.parse(audit[2].details),{kind:"waitlist",threshold:100,reachedAt:50_990,reachedCount:100});
    // The view carries the stored record and six posts per milestone.
    for(const milestone of report.reached) {
      assert.equal(milestone.posts.length,6);
      assert.notEqual(milestone.recordedAt,null);
    }
    // Most recently reached first.
    assert.equal(report.reached[0].id,"waitlist-100");
    assert.deepEqual(report.upcoming.map(milestone=>milestone.id),
      ["companies-50","companies-100","price-change-100","waitlist-500","waitlist-1000"]);
    assert.equal(report.upcoming.find(milestone=>milestone.id==="companies-50")!.currentCount,12);
  } finally { sql.close(); }
});

test("syncing again, by anyone, later, changes nothing already recorded and adds no second audit",async()=>{
  const sql=migrated();
  try {
    await seedAccount(sql,"admin-1","admin");
    await seedAccount(sql,"admin-2","admin");
    seedCompanies(sql,10);
    const service=new LaunchMilestoneService(mailDatabase(sql));
    await service.sync("admin-1",90_000);
    const first=stored(sql);
    // More companies, a later sync by a different administrator.
    seedWaitlist(sql,100);
    sql.exec("PRAGMA foreign_keys=OFF");
    for(let ordinal=11;ordinal<=50;ordinal++)
      sql.prepare("INSERT INTO founding_entries(company_id,campaign_id,mode,ordinal,confirmed_at,order_id,founding_ten) VALUES (?,?,?,?,?,?,0)")
        .run(`c${ordinal}`,"preseason","live",ordinal,10_000+ordinal*100,`o${ordinal}`);
    sql.exec("PRAGMA foreign_keys=ON");
    await service.sync("admin-2",95_000);
    await service.sync("admin-2",96_000);
    const after=stored(sql);
    assert.equal(after.length,4);
    for(const row of first)assert.deepEqual({...after.find(candidate=>candidate.id===row.id)},{...row});
    assert.equal(after.find(row=>row.id==="companies-50")!.recorded_by,"admin-2");
    assert.equal(after.find(row=>row.id==="companies-50")!.reached_at,10_000+50*100);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='launch.milestone_recorded'").get() as {n:number}).n,4);
    // The read-only report writes nothing.
    const before=stored(sql);
    await service.read();
    assert.deepEqual(stored(sql),before);
  } finally { sql.close(); }
});

test("a recorded milestone whose live count fell below its threshold is reported as no longer reached, with no posts",async()=>{
  const sql=migrated();
  try {
    await seedAccount(sql,"admin-1","admin");
    seedCompanies(sql,12);
    const service=new LaunchMilestoneService(mailDatabase(sql));
    const first=await service.sync("admin-1",90_000);
    assert.deepEqual(first.noLongerReached,[]);
    assert.ok(first.reached.some(milestone=>milestone.id==="founding-ten-full"));
    // Refunds take entries out of the live count, leaving 9: below the threshold of 10.
    sql.prepare("DELETE FROM founding_entries WHERE ordinal>=10").run();
    const report=await service.sync("admin-1",95_000);
    assert.equal(report.counts.confirmedCompanies,9);
    assert.deepEqual(report.reached,[]);
    assert.deepEqual(report.noLongerReached.map(milestone=>milestone.id).sort(),["founding-ten-full","price-change-10"]);
    const lost=report.noLongerReached.find(milestone=>milestone.id==="founding-ten-full")!;
    assert.equal(lost.currentCount,9);
    assert.equal(lost.threshold,10);
    assert.equal(lost.recordedAt,90_000);
    // It is history, not "upcoming", and the stored record is untouched.
    assert.ok(!report.upcoming.some(milestone=>milestone.id==="founding-ten-full"));
    assert.equal(stored(sql).length,2);
    // When the count recovers it is reached again, with the original record.
    sql.exec("PRAGMA foreign_keys=OFF");
    sql.prepare("INSERT INTO founding_entries(company_id,campaign_id,mode,ordinal,confirmed_at,order_id,founding_ten) VALUES ('cx','preseason','live',10,99999,'ox',1)").run();
    sql.exec("PRAGMA foreign_keys=ON");
    const back=await service.read();
    assert.deepEqual(back.noLongerReached,[]);
    assert.ok(back.reached.some(milestone=>milestone.id==="founding-ten-full"));
    const cs=launchAdminCopy("cs"),en=launchAdminCopy("en");
    assert.match(en.noLongerReachedNote,/Do not repost/);
    assert.match(cs.noLongerReachedNote,/Nezveřejňuj/);
  } finally { sql.close(); }
});

test("only live, confirmed numbers count: test-mode entries, pending and unconfirmed sign-ups reach nothing",async()=>{
  const sql=migrated();
  try {
    await seedAccount(sql,"admin-1","admin");
    sql.exec("PRAGMA foreign_keys=OFF");
    for(let ordinal=1;ordinal<=60;ordinal++)
      sql.prepare("INSERT INTO founding_entries(company_id,campaign_id,mode,ordinal,confirmed_at,order_id,founding_ten) VALUES (?,?,?,?,?,?,0)")
        .run(`t${ordinal}`,"preseason","test",ordinal,1,`o${ordinal}`);
    sql.exec("PRAGMA foreign_keys=ON");
    for(let i=0;i<150;i++)
      sql.prepare(`INSERT INTO waitlist_signups(id,email_normalized,email,kind,locale,consent_text_version,consented_at,status,
        confirm_requested_at,unsubscribe_token,created_at,updated_at) VALUES (?,?,?,'company','en','v',1,'pending',1,?,1,1)`)
        .run(`p${i}`,`p${i}@example.test`,`p${i}@example.test`,`u${i}`.padEnd(40,"x"));
    const report=await new LaunchMilestoneService(mailDatabase(sql)).sync("admin-1",1_000);
    assert.deepEqual(report.counts,{confirmedCompanies:0,confirmedWaitlist:0});
    assert.deepEqual(report.reached,[]);
    assert.equal(stored(sql).length,0);
    assert.equal(report.upcoming.length,8);
  } finally { sql.close(); }
});

test("the record itself re-checks the actor in SQL: an account that is not an enabled administrator records nothing",async()=>{
  const sql=migrated();
  try {
    await seedAccount(sql,"user-1","user");
    await seedAccount(sql,"admin-1","admin");
    seedCompanies(sql,10);
    const service=new LaunchMilestoneService(mailDatabase(sql));
    await service.sync("user-1",1_000);
    assert.equal(stored(sql).length,0);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='launch.milestone_recorded'").get() as {n:number}).n,0);
    sql.prepare("UPDATE accounts SET disabled_at=5,lifecycle_state='self_deactivated' WHERE id='admin-1'").run();
    await service.sync("admin-1",2_000);
    assert.equal(stored(sql).length,0);
  } finally { sql.close(); }
});

test("pricing stored in the database moves the milestones with it",async()=>{
  const sql=migrated();
  try {
    await seedAccount(sql,"admin-1","admin");
    const custom:Pricing={...launchPricing,id:"preseason-eur-v2",foundingBadgeLimit:3,tiers:[
      {id:"founding-ten",throughOrdinal:3,minimumMinor:2500},{id:"early-founders",throughOrdinal:100,minimumMinor:5000},
      {id:"standard",throughOrdinal:null,minimumMinor:10000}]};
    sql.prepare("INSERT INTO pricing_versions(id,campaign_id,active,config_json,created_at) VALUES (?,?,1,?,1)")
      .run(custom.id,"preseason",JSON.stringify(custom));
    seedCompanies(sql,3);
    const report=await new LaunchMilestoneService(mailDatabase(sql)).sync("admin-1",1_000);
    assert.deepEqual(report.reached.map(milestone=>milestone.id).sort(),["founding-ten-full","price-change-3"]);
  } finally { sql.close(); }
});

// ---------------------------------------------------------------------------
// Authorization of the admin endpoint, through the real handler.

const ORIGIN="https://origintrophy.com";
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));
function setupHttp() {
  const sql=migrated();
  const db=mailDatabase(sql);
  const clock={value:100_000};
  const context:AuthContext={db,csrf:CSRF,limiter:new PersistentRateLimiter(db),appOrigin:ORIGIN,secureCookies:true,checkoutMode:"test" as const,
    iterations:MINIMUM_ITERATIONS,now:()=>clock.value,protector:PROTECTOR};
  installDatabaseClock(sql,context.now);
  return {sql,context,clock};
}
function setCookies(response:Response):Record<string,string> {
  const jar:Record<string,string>={};
  for(const value of response.headers.getSetCookie()) {
    const [pair]=value.split(";");const i=pair.indexOf("=");jar[pair.slice(0,i)]=pair.slice(i+1);
  }
  return jar;
}
function post(path:string,options:{body?:unknown;cookies?:Record<string,string>;csrf?:boolean;method?:string;origin?:string}={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json",origin:options.origin??ORIGIN});
  const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
  if(cookieHeader)headers.set("cookie",cookieHeader);
  if(options.csrf!==false)headers.set(CSRF_HEADER_NAME,cookies[CSRF_COOKIE_NAME]??"");
  const method=options.method??"POST";
  return new Request(`${ORIGIN}${path}`,{method,headers,...(method==="GET"?{}:{body:JSON.stringify(options.body??{})})});
}
async function anonymous(context:AuthContext) {
  return setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
}
async function signedIn(context:AuthContext,sql:DatabaseSync,id:string) {
  const jar=await anonymous(context);
  const row=sql.prepare("SELECT totp_secret AS sealed FROM accounts WHERE id=?").get(id) as {sealed:string|null};
  const secret=row.sealed?await PROTECTOR.open(JSON.parse(row.sealed),`totp:${id}`):null;
  const response=await handleSignIn(post("/api/auth/sign-in",{cookies:jar,
    body:{email:`${id}@example.test`,password:PASSWORD,totpCode:secret?await totpCode(secret,context.now()):undefined}}),context);
  assert.equal(response.status,200,`${id} signs in`);
  return {...jar,...setCookies(response)};
}

test("the milestone endpoint is for administrators only, and refuses everyone else before any work",async()=>{
  const {sql,context}=setupHttp();
  try {
    await seedAccount(sql,"admin-1","admin",generateTotpSecret());
    await seedAccount(sql,"user-1","user");
    await seedAccount(sql,"guest-1","guest");
    seedCompanies(sql,10);
    const admin=await signedIn(context,sql,"admin-1");
    const user=await signedIn(context,sql,"user-1");
    const guest=await signedIn(context,sql,"guest-1");
    const visitor=await anonymous(context);

    const asVisitor=await handleMilestoneSync(post("/api/admin/milestones",{cookies:visitor}),context);
    assert.equal(asVisitor.status,401);
    const asUser=await handleMilestoneSync(post("/api/admin/milestones",{cookies:user}),context);
    assert.equal(asUser.status,403);
    assert.deepEqual(await asUser.json(),{error:"unauthorized"});
    const asGuest=await handleMilestoneSync(post("/api/admin/milestones",{cookies:guest}),context);
    assert.equal(asGuest.status,403);
    assert.deepEqual(await asGuest.json(),{error:"read_only_role"});
    // Refused callers wrote nothing, and read nothing.
    assert.equal(stored(sql).length,0);

    const asAdmin=await handleMilestoneSync(post("/api/admin/milestones",{cookies:admin}),context);
    assert.equal(asAdmin.status,200);
    assert.equal(asAdmin.headers.get("cache-control"),"no-store, private");
    const report=await asAdmin.json() as MilestoneReport;
    assert.deepEqual(report.reached.map(milestone=>milestone.id).sort(),["founding-ten-full","price-change-10"]);
    assert.equal(stored(sql).length,2);
    assert.equal((sql.prepare("SELECT recorded_by AS by FROM launch_milestones LIMIT 1").get() as {by:string}).by,"admin-1");
  } finally { sql.close(); }
});

test("the milestone endpoint needs the CSRF token and a POST from this origin, and is rate limited",async()=>{
  const {sql,context}=setupHttp();
  try {
    await seedAccount(sql,"admin-1","admin",generateTotpSecret());
    const admin=await signedIn(context,sql,"admin-1");
    const noToken=await handleMilestoneSync(post("/api/admin/milestones",{cookies:admin,csrf:false}),context);
    assert.equal(noToken.status,403);
    assert.deepEqual(await noToken.json(),{error:"csrf_failed"});
    const foreign=await handleMilestoneSync(post("/api/admin/milestones",{cookies:admin,origin:"https://evil.example"}),context);
    assert.equal(foreign.status,403);
    const get=await handleMilestoneSync(post("/api/admin/milestones",{cookies:admin,method:"GET"}),context);
    assert.equal(get.status,405);
    let last=200;
    for(let i=0;i<61&&last===200;i++)
      last=(await handleMilestoneSync(post("/api/admin/milestones",{cookies:admin}),context)).status;
    assert.equal(last,429);
  } finally { sql.close(); }
});

test("a session that has lost admin standing is refused even though the page once rendered",async()=>{
  const {sql,context}=setupHttp();
  try {
    await seedAccount(sql,"admin-1","admin",generateTotpSecret());
    const admin=await signedIn(context,sql,"admin-1");
    sql.prepare("UPDATE accounts SET platform_role='user' WHERE id='admin-1'").run();
    const response=await handleMilestoneSync(post("/api/admin/milestones",{cookies:admin}),context);
    assert.equal(response.status,403);
    assert.equal(stored(sql).length,0);
  } finally { sql.close(); }
});

test("operator copy exists in every site language with every key",()=>{
  const cs=launchAdminCopy("cs"),en=launchAdminCopy("en");
  assert.deepEqual(Object.keys(cs).sort(),Object.keys(en).sort());
  for(const key of Object.keys(en) as (keyof typeof en)[]) {
    assert.ok(en[key].trim().length>0&&cs[key].trim().length>0,key);
    if(!["linkedin","x","instagram"].includes(key))assert.notEqual(cs[key],en[key],key);
  }
  for(const [locale] of locales) {
    const copy=launchAdminCopy(locale);
    assert.deepEqual(Object.keys(copy).sort(),Object.keys(en).sort(),locale);
    if(locale!=="en")assert.notEqual(copy.title,en.title,locale);
  }
  assert.match(en.check,/paid visibility/);
  assert.match(cs.check,/placená viditelnost/);
});

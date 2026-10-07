import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService, type AuthMailSender } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import {
  NOTIFICATION_CATEGORIES, NOTIFICATION_CATEGORY_LIST, NotificationPreferenceService,
  defaultNotificationPreferences, isNotificationCategory, isOptionalCategory,
} from "../lib/auth/notifications.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");
  // Historical fixture epochs use an explicit SQL clock. Native-clock handoff tests do not.
  installDatabaseClock(sql,()=>1000);sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}

function adapter(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {
      bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; },
    };
  }
  return {prepare,async batch<T>(statements:Statement[]) {
    sql.exec("BEGIN");
    try {const results=[];for(const s of statements)results.push(await s.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}

const ITERATIONS=MINIMUM_ITERATIONS;
const EMAIL="founder@example.test";
const PASSWORD="correct horse battery staple";
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD},1_000,"account-1");
  return {sql,db,accounts,preferences:new NotificationPreferenceService(db)};
}

/** Rows come back null-prototype from node:sqlite, so they are copied to plain objects. */
const storedRows=(sql:DatabaseSync)=>(sql.prepare(
  "SELECT account_id AS accountId,category,state,updated_at AS updatedAt FROM account_notification_preferences ORDER BY category")
  .all() as {accountId:string;category:string;state:string;updatedAt:number}[])
  .map(row=>({accountId:row.accountId,category:row.category,state:row.state,updatedAt:row.updatedAt}));

const auditActions=(sql:DatabaseSync)=>(sql.prepare(
  "SELECT action FROM audit_events WHERE action LIKE 'account.notification%' ORDER BY created_at")
  .all() as {action:string}[]).map(row=>row.action);

// 1
test("the registry marks security, account and payment mail as never optional",()=>{
  assert.deepEqual(NOTIFICATION_CATEGORY_LIST,
    ["security","account","payment","ranking","support","payout_reminders"]);
  for(const category of ["security","account","payment"] as const)
    assert.equal(NOTIFICATION_CATEGORIES[category].optional,false,`${category} must stay mandatory`);
  for(const category of ["ranking","support","payout_reminders"] as const)
    assert.equal(NOTIFICATION_CATEGORIES[category].optional,true);
  // Critical money-state notices and payout nudges are deliberately different
  // categories: "your payout failed" is not something a preference may silence,
  // "finish your payout onboarding" is.
  assert.match(NOTIFICATION_CATEGORIES.payment.covers,/payout sent, failed or reversed/);
  assert.match(NOTIFICATION_CATEGORIES.payout_reminders.covers,/reminder/);
  // Marketing is not a category here at all: it is a separate consent fact, and
  // keeping it out of this model is what stops an unsubscribe reaching service mail.
  assert.equal(isNotificationCategory("marketing"),false);
  assert.equal(isNotificationCategory("__proto__"),false);
  assert.equal(isNotificationCategory("toString"),false);
});

// 2
test("an account with no stored rows resolves to every category enabled",async()=>{
  const {sql,preferences}=await setup();
  try {
    assert.deepEqual(await preferences.resolve("account-1"),defaultNotificationPreferences());
    assert.deepEqual(await preferences.resolve("account-1"),
      {security:"enabled",account:"enabled",payment:"enabled",ranking:"enabled",support:"enabled",
        payout_reminders:"enabled"});
    assert.equal(storedRows(sql).length,0,"reading must not write a backfill row");
    for(const category of NOTIFICATION_CATEGORY_LIST)
      assert.equal(await preferences.isEnabled("account-1",category),true);
  } finally {sql.close();}
});

// 3
test("an optional category can be switched off and back on, and is audited each time",async()=>{
  const {sql,preferences}=await setup();
  try {
    const off=await preferences.update("account-1",{ranking:false},2_000);
    assert.equal(off.status,"updated");
    assert.equal(off.status==="updated"&&off.preferences.ranking,"disabled");
    assert.equal(await preferences.isEnabled("account-1","ranking"),false);
    assert.equal(await preferences.isEnabled("account-1","support"),true);
    assert.deepEqual(storedRows(sql),[{accountId:"account-1",category:"ranking",state:"disabled",updatedAt:2_000}]);

    const on=await preferences.update("account-1",{ranking:true},3_000);
    assert.equal(on.status,"updated");
    assert.equal(await preferences.isEnabled("account-1","ranking"),true);
    // The row is updated in place rather than duplicated.
    assert.deepEqual(storedRows(sql),
      [{accountId:"account-1",category:"ranking",state:"enabled",updatedAt:3_000}]);
    assert.deepEqual(auditActions(sql),
      ["account.notification_preferences_updated","account.notification_preferences_updated"]);
  } finally {sql.close();}
});

// 4
test("every optional category can be changed in one call, or none of them",async()=>{
  const {sql,preferences}=await setup();
  try {
    const result=await preferences.update("account-1",
      {ranking:false,support:false,payout_reminders:false},2_000);
    assert.equal(result.status,"updated");
    assert.deepEqual(result.status==="updated"?result.preferences:null,
      {security:"enabled",account:"enabled",payment:"enabled",ranking:"disabled",support:"disabled",
        payout_reminders:"disabled"});
    assert.equal(storedRows(sql).length,3);
    // One call, one audit event, carrying what actually changed.
    const details=sql.prepare(`SELECT details_json AS detailsJson FROM audit_events
      WHERE action='account.notification_preferences_updated'`).all() as {detailsJson:string}[];
    assert.equal(details.length,1);
    assert.deepEqual(JSON.parse(details[0].detailsJson),
      {changes:{ranking:"disabled",support:"disabled",payout_reminders:"disabled"}});
  } finally {sql.close();}
});

// 5
test("a mandatory category cannot be switched off, in either direction, and writes nothing",async()=>{
  const {sql,preferences}=await setup();
  try {
    for(const category of ["security","account","payment"] as const) {
      assert.deepEqual(await preferences.update("account-1",{[category]:false},2_000),
        {status:"rejected",reason:"category_mandatory"});
      // Setting it explicitly to true is refused too: a mandatory category is
      // not a switch that happens to be stuck on, it is not a switch.
      assert.deepEqual(await preferences.update("account-1",{[category]:true},2_000),
        {status:"rejected",reason:"category_mandatory"});
      assert.equal(await preferences.isEnabled("account-1",category),true);
    }
    // A mixed call is refused as a whole: the optional half must not apply.
    assert.deepEqual(await preferences.update("account-1",{ranking:false,security:false},2_000),
      {status:"rejected",reason:"category_mandatory"});
    assert.equal(storedRows(sql).length,0);
    assert.deepEqual(auditActions(sql),[]);
    assert.deepEqual(await preferences.resolve("account-1"),defaultNotificationPreferences());
  } finally {sql.close();}
});

// 6
test("the database refuses a row that would suppress mandatory mail, whatever wrote it",async()=>{
  const {sql}=await setup();
  try {
    const insert=(category:string,state:string)=>sql.prepare(
      "INSERT INTO account_notification_preferences(account_id,category,state,updated_at) VALUES (?,?,?,1)")
      .run("account-1",category,state);
    for(const category of ["security","account","payment"])
      assert.throws(()=>insert(category,"disabled"),/account_notification_mandatory/,
        `${category} must not be storable as disabled`);
    assert.throws(()=>insert("marketing","enabled"),/account_notification_category/);
    assert.throws(()=>insert("ranking","sideways"),/account_notification_state/);
    // The payout split is enforced by the database, not only by the registry.
    insert("payout_reminders","disabled");
    assert.throws(()=>sql.prepare(
      "INSERT INTO account_notification_preferences(account_id,category,state,updated_at) VALUES ('nobody','ranking','disabled',1)")
      .run(),/FOREIGN KEY|constraint/i);
    insert("ranking","disabled");
    assert.throws(()=>insert("ranking","enabled"),/UNIQUE|constraint/i,"one row per account and category");
  } finally {sql.close();}
});

// 7
test("a stored row can never re-enable itself into suppressing mandatory mail",async()=>{
  // The CHECK above means such a row cannot exist today. This proves the service
  // would still ignore one if the taxonomy were ever widened and a mandatory row
  // became storable: the read path does not trust the table for that answer.
  const hostile:Database={
    prepare(){
      const statement:Statement={
        bind(){return statement;},
        async first<T>(){return {state:"disabled"} as T;},
        async all<T>(){return {results:[
          {category:"security",state:"disabled"},{category:"account",state:"disabled"},
          {category:"payment",state:"disabled"},{category:"ranking",state:"disabled"},
        ] as T[]};},
      };
      return statement;
    },
    async batch<T>(){return [] as Array<{results:T[]}>;},
  };
  const preferences=new NotificationPreferenceService(hostile);
  const resolved=await preferences.resolve("account-1");
  assert.equal(resolved.security,"enabled");
  assert.equal(resolved.account,"enabled");
  assert.equal(resolved.payment,"enabled");
  // The optional one is honoured, so the stub is genuinely being read.
  assert.equal(resolved.ranking,"disabled");
  for(const category of ["security","account","payment"] as const)
    assert.equal(await preferences.isEnabled("account-1",category),true);
  assert.equal(await preferences.isEnabled("account-1","ranking"),false);
});

// 8
test("malformed preference payloads are refused without writing anything",async()=>{
  const {sql,preferences}=await setup();
  try {
    for(const payload of [null,undefined,"ranking",42,[],[{ranking:false}],{}] as unknown[])
      assert.equal((await preferences.update("account-1",payload,2_000)).status,"rejected",
        `${JSON.stringify(payload)??"undefined"} must be refused`);
    assert.deepEqual(await preferences.update("account-1",{ranking:"false"},2_000),
      {status:"rejected",reason:"invalid_request"});
    assert.deepEqual(await preferences.update("account-1",{invented:false},2_000),
      {status:"rejected",reason:"unknown_category"});
    // An object literal would only set the prototype; JSON.parse creates a real
    // own property, which is what a request body actually produces.
    assert.deepEqual(await preferences.update("account-1",JSON.parse(`{"__proto__":false}`),2_000),
      {status:"rejected",reason:"unknown_category"});
    assert.deepEqual(await preferences.update("account-1",JSON.parse(`{"constructor":false}`),2_000),
      {status:"rejected",reason:"unknown_category"});
    assert.deepEqual(await preferences.update("account-1",{__proto__:false},2_000),
      {status:"rejected",reason:"invalid_request"});
    assert.equal(storedRows(sql).length,0);
    assert.deepEqual(auditActions(sql),[]);
  } finally {sql.close();}
});

// 9
test("a disabled account cannot have its preferences rewritten",async()=>{
  const {sql,preferences}=await setup();
  try {
    sql.prepare("UPDATE accounts SET lifecycle_state='self_deactivated',disabled_at=2500 WHERE id='account-1'").run();
    assert.deepEqual(await preferences.update("account-1",{ranking:false},2_600),
      {status:"rejected",reason:"account_unavailable"});
    assert.equal(storedRows(sql).length,0);
    assert.deepEqual(auditActions(sql),[]);
  } finally {sql.close();}
});

// 10
test("switching every optional category off still delivers security mail",async()=>{
  const {sql,accounts,preferences}=await setup();
  try {
    assert.equal((await preferences.update("account-1",
      {ranking:false,support:false,payout_reminders:false},1_500)).status,"updated");
    for(const category of NOTIFICATION_CATEGORY_LIST)
      assert.equal(await preferences.isEnabled("account-1",category),!isOptionalCategory(category));

    await accounts.prepareEmailVerificationFulfilment(
      {kind:"email_verification_request",requestId:"queue-verify-notif01",accountId:"account-1",requestedAt:2_000},
      2_000,PROTECTOR);
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:"queue-reset-notif001",email:EMAIL,requestedAt:2_000},2_000,PROTECTOR);

    const sent:string[]=[];
    const sender:AuthMailSender={async send(message){sent.push(message.purpose);return {providerMessageId:`msg-${sent.length}`};}};
    // The drain never consults preferences at all, which is the point: there is
    // no code path by which a preference could reach auth mail.
    assert.deepEqual(await accounts.deliverPendingAuthMail(2_100,PROTECTOR,sender),
      {delivered:2,failed:0,expired:0,cancelled:0});
    assert.deepEqual([...sent].sort(),["email_verification","password_reset"]);
  } finally {sql.close();}
});

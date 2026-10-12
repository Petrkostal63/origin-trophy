import { installDatabaseClock } from "./helpers/database-clock.ts";
import { mailDatabase, testRequestStore } from "./helpers/mail-requests.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { AccountService } from "../lib/auth/accounts.ts";
import { BusinessOnboardingService } from "../lib/business/onboarding.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import {
  WAITLIST_RESEND_INTERVAL_MS, WaitlistService, validateWaitlistSignup,
} from "../lib/waitlist/service.ts";
import {
  createWaitlistMailSender, deliverPendingWaitlistMail, projectWaitlistConfirmations, waitlistConfirmLink,
} from "../lib/waitlist/mail.ts";
import { drainWaitlistMail, handleMailBatch, type MailServices } from "../lib/email/mail-consumer.ts";
import { createApplicationMailSender } from "../lib/email/application-mail.ts";
import { createAuthMailSender } from "../lib/email/auth-mail-sender.ts";
import { recordDeliveryEvent } from "../lib/email/delivery-events.ts";
import { renderMail } from "../lib/email/templates.ts";

/**
 * The double opt-in mail: projected from committed sign-ups, sealed, sent
 * through the same provider boundary as the other mail, and never sent to
 * anyone who unsubscribed, bounced or already confirmed.
 */

const PROTECTOR=await AesGcmSecretProtector.fromRawKey("waitlist-test",new Uint8Array(32).fill(9));
const preview={APP_ENV:"production",APP_BASE_URL:"https://origintrophy.com",COMPANY_EMAIL_READY:"true",
  MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-key"};

// The virtual database clock; 0 keeps the caller's `now` authoritative unless a test moves it.
let databaseNow=0;
function migrated() {
  databaseNow=0;
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  installDatabaseClock(sql,()=>databaseNow);
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}
function signup(email="ada@example.test",locale="cs") {
  const checked=validateWaitlistSignup({email,kind:"company",consent:true,locale});
  if(!checked.ok)throw new Error("unreachable");
  return checked.value;
}
function resend(statuses:number[]=[]) {
  const requests:{key:string;body:string}[]=[];
  const transport=(async(_url:string|URL|Request,init?:RequestInit)=>{
    requests.push({key:new Headers(init?.headers).get("Idempotency-Key")??"",body:String(init?.body)});
    const status=statuses.shift()??200;
    return status===200?Response.json({id:`re_wl_${requests.length}`}):new Response("no",{status});
  }) as typeof fetch;
  return {requests,transport};
}
const outbox=(sql:DatabaseSync)=>sql.prepare("SELECT * FROM waitlist_mail_outbox ORDER BY created_at,id").all() as Record<string,unknown>[];
const signups=(sql:DatabaseSync)=>sql.prepare("SELECT * FROM waitlist_signups ORDER BY created_at,id").all() as Record<string,unknown>[];

async function pending(email="ada@example.test",locale="cs") {
  const sql=migrated();
  const db=mailDatabase(sql);
  await new WaitlistService(db).signup(signup(email,locale),1_000);
  return {sql,db};
}

test("projecting mints a hashed secret and a sealed link, once per request, and stores no plaintext token",async()=>{
  const {sql,db}=await pending();
  try {
    assert.deepEqual(await projectWaitlistConfirmations(db,PROTECTOR,2_000),{projected:1});
    assert.deepEqual(await projectWaitlistConfirmations(db,PROTECTOR,2_100),{projected:0});
    const [row]=outbox(sql);
    assert.equal(outbox(sql).length,1);
    assert.equal(row.purpose,"newsletter_confirmation");
    assert.equal(row.recipient_email,"ada@example.test");
    assert.equal(row.locale,"cs");
    assert.equal(row.state,"pending");
    assert.match(String(row.delivery_key),/^waitlist_confirm:[A-Za-z0-9_-]+:1000$/);
    assert.ok(String(row.delivery_key).length<=128);
    const envelope={version:String(row.envelope_version),keyId:String(row.envelope_key_id),
      nonce:String(row.envelope_nonce),ciphertext:String(row.envelope_ciphertext)};
    const opened=JSON.parse((await PROTECTOR.open(envelope,String(row.id)))!) as {token:string;expiresAt:number};
    const [signupRow]=signups(sql);
    assert.equal(opened.token.split(".")[0],signupRow.id);
    assert.equal(signupRow.confirm_projected_at,1_000);
    assert.equal(signupRow.confirm_expires_at,opened.expiresAt);
    // Only a hash is stored on the sign-up, and the raw secret appears nowhere in the database.
    const secret=opened.token.split(".")[1];
    assert.notEqual(signupRow.confirm_token_hash,secret);
    for(const table of ["waitlist_signups","waitlist_mail_outbox","audit_events","mail_provider_requests"])
      assert.ok(!JSON.stringify(sql.prepare(`SELECT * FROM ${table}`).all()).includes(secret),table);
  } finally { sql.close(); }
});

test("a new request generation (a day later) gets its own mail and kills the earlier link",async()=>{
  const {sql,db}=await pending();
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    const [first]=outbox(sql);
    const firstToken=JSON.parse((await PROTECTOR.open({version:String(first.envelope_version),keyId:String(first.envelope_key_id),
      nonce:String(first.envelope_nonce),ciphertext:String(first.envelope_ciphertext)},String(first.id)))!).token as string;
    const later=1_000+WAITLIST_RESEND_INTERVAL_MS;
    await new WaitlistService(db).signup(signup(),later);
    assert.deepEqual(await projectWaitlistConfirmations(db,PROTECTOR,later+10),{projected:1});
    assert.equal(outbox(sql).length,2);
    assert.notEqual(outbox(sql)[0].delivery_key,outbox(sql)[1].delivery_key);
    assert.deepEqual(await new WaitlistService(db).confirm(firstToken,later+20),{status:"invalid"});
  } finally { sql.close(); }
});

test("requests that are too old, or no longer pending, are not projected",async()=>{
  const {sql,db}=await pending();
  try {
    assert.deepEqual(await projectWaitlistConfirmations(db,PROTECTOR,1_000+8*24*3600e3),{projected:0});
    sql.prepare("UPDATE waitlist_signups SET status='unsubscribed',unsubscribed_at=2").run();
    assert.deepEqual(await projectWaitlistConfirmations(db,PROTECTOR,2_000),{projected:0});
    assert.equal(outbox(sql).length,0);
  } finally { sql.close(); }
});

test("delivery sends the catalogue's confirmation template, in the sign-up's language, and the mailed link confirms",async()=>{
  const {sql,db}=await pending("ada@example.test","cs");
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    const mail=resend();
    const sender=createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport});
    assert.deepEqual(await deliverPendingWaitlistMail(db,PROTECTOR,3_000,sender),
      {delivered:1,failed:0,expired:0,cancelled:0,parked:0});
    const [row]=outbox(sql);
    assert.equal(row.state,"delivered");
    assert.equal(row.provider_message_id,"re_wl_1");
    assert.equal(row.template_version,"newsletter_confirmation.v4");
    assert.deepEqual(mail.requests.map(request=>request.key),[row.delivery_key]);
    const sent=JSON.parse(mail.requests[0].body) as {to:string[];subject:string;text:string};
    assert.deepEqual(sent.to,["ada@example.test"]);
    assert.equal(sent.subject,renderMail("newsletter_confirmation","cs",{link:"https://origintrophy.com/",expiresAt:1}).subject);
    assert.match(sent.subject,/Potvrď/);
    const link=sent.text.match(/https:\/\/origintrophy\.com\/waitlist\/confirm\?token=[A-Za-z0-9_.%-]+/)?.[0];
    assert.ok(link,"the mail carries the confirmation link");
    // Double opt-in, end to end: following the mailed link is what confirms.
    const token=decodeURIComponent(new URL(link!).searchParams.get("token")!);
    assert.equal((await new WaitlistService(db).confirm(token,4_000)).status,"confirmed");
    assert.equal(signups(sql)[0].status,"confirmed");
    // Nothing else is sent afterwards.
    assert.deepEqual(await deliverPendingWaitlistMail(db,PROTECTOR,5_000,sender),
      {delivered:0,failed:0,expired:0,cancelled:0,parked:0});
    assert.equal(mail.requests.length,1);
  } finally { sql.close(); }
});

test("a transient failure is retried under the same key with the same bytes, then parked at the cap",async()=>{
  const {sql,db}=await pending("ada@example.test","en");
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    const mail=resend([500]);
    const sender=createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport});
    const retryDelaysMs=[1_000];
    assert.deepEqual(await deliverPendingWaitlistMail(db,PROTECTOR,3_000,sender,{retryDelaysMs}),
      {delivered:0,failed:1,expired:0,cancelled:0,parked:0});
    // Not yet due.
    assert.deepEqual(await deliverPendingWaitlistMail(db,PROTECTOR,3_500,sender,{retryDelaysMs}),
      {delivered:0,failed:0,expired:0,cancelled:0,parked:0});
    assert.deepEqual(await deliverPendingWaitlistMail(db,PROTECTOR,4_100,sender,{retryDelaysMs}),
      {delivered:1,failed:0,expired:0,cancelled:0,parked:0});
    assert.equal(mail.requests.length,2);
    assert.equal(mail.requests[0].key,mail.requests[1].key);
    assert.equal(mail.requests[0].body,mail.requests[1].body);

    // The cap: a row that has used its attempts is parked, never retried for ever.
    sql.prepare("UPDATE waitlist_mail_outbox SET state='pending',attempts=8,delivered_at=NULL").run();
    assert.deepEqual(await deliverPendingWaitlistMail(db,PROTECTOR,9_000,sender,{maxAttempts:8}),
      {delivered:0,failed:0,expired:0,cancelled:0,parked:1});
    assert.equal(outbox(sql)[0].state,"failed");
  } finally { sql.close(); }
});

test("nothing is sent to someone who unsubscribed, already confirmed, bounced, or whose link expired",async()=>{
  for(const scenario of ["unsubscribed","confirmed","suppressed","expired"] as const) {
    const {sql,db}=await pending();
    try {
      await projectWaitlistConfirmations(db,PROTECTOR,2_000);
      const mail=resend();
      const sender=createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport});
      if(scenario==="unsubscribed")
        await new WaitlistService(db).unsubscribe(signups(sql)[0].unsubscribe_token,2_500);
      if(scenario==="confirmed")
        sql.prepare("UPDATE waitlist_signups SET status='confirmed',confirmed_at=2500").run();
      if(scenario==="suppressed")
        sql.prepare("INSERT INTO mail_suppressions(email,reason,source_event_id,created_at) VALUES ('ada@example.test','bounced','e',1)").run();
      const now=scenario==="expired"?2_000+8*24*3600e3:3_000;
      const result=await deliverPendingWaitlistMail(db,PROTECTOR,now,sender);
      assert.equal(result.delivered,0,scenario);
      assert.equal(mail.requests.length,0,scenario);
      assert.equal(outbox(sql)[0].state,scenario==="expired"?"expired":"cancelled",scenario);
    } finally { sql.close(); }
  }
});

test("with sending switched off nothing leaves, nothing is lost, and the row waits",async()=>{
  const {sql,db}=await pending();
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    const mail=resend();
    const off={...preview,MAIL_ENABLED:"false",MAIL_PROVIDER:"disabled"};
    const sender=createWaitlistMailSender(off,{requests:testRequestStore(),transport:mail.transport});
    const result=await deliverPendingWaitlistMail(db,PROTECTOR,3_000,sender);
    assert.equal(result.delivered,0);
    assert.equal(mail.requests.length,0);
    assert.equal(outbox(sql)[0].state,"pending");
  } finally { sql.close(); }
});

test("a tampered or unreadable envelope is parked, not retried and not replaced",async()=>{
  const {sql,db}=await pending();
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    sql.prepare("UPDATE waitlist_mail_outbox SET envelope_ciphertext='AAAA'").run();
    const mail=resend();
    const sender=createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport});
    assert.deepEqual(await deliverPendingWaitlistMail(db,PROTECTOR,3_000,sender),
      {delivered:0,failed:1,expired:0,cancelled:0,parked:0});
    assert.equal(outbox(sql)[0].state,"failed");
    assert.equal(mail.requests.length,0);
  } finally { sql.close(); }
});

test("the confirmation link is built from the trusted origin and refuses anything that is not a token",()=>{
  assert.equal(waitlistConfirmLink(preview,"abc.def"),"https://origintrophy.com/waitlist/confirm?token=abc.def");
  for(const bad of ["","nodot","a.b\r\nc","a b.c","../x.y"])
    assert.throws(()=>waitlistConfirmLink(preview,bad),/rejected/);
});

test("the mail consumer drains waitlist mail only when a waitlist sender is wired",async()=>{
  const {sql,db}=await pending("ada@example.test","en");
  try {
    const mail=resend();
    const base:MailServices={db,accounts:new AccountService(db,MINIMUM_ITERATIONS),
      onboarding:new BusinessOnboardingService(db),protector:PROTECTOR,
      sender:createAuthMailSender(preview,{requests:testRequestStore(),transport:mail.transport}),
      applicationSender:createApplicationMailSender(preview,{requests:testRequestStore(),transport:mail.transport})};
    assert.equal(await drainWaitlistMail(5_000,base),null);
    const without=await handleMailBatch([],5_000,base);
    assert.ok(!("waitlistDrain" in without));
    assert.equal(outbox(sql).length,0);

    const wired={...base,waitlistSender:createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport})};
    const result=await handleMailBatch([],5_000,wired);
    assert.deepEqual(result.waitlistDrain,{projected:1,delivered:1,failed:0,expired:0,cancelled:0,parked:0});
    assert.equal(mail.requests.length,1);
    // A second pass finds nothing left to do.
    assert.deepEqual((await handleMailBatch([],6_000,wired)).waitlistDrain,
      {projected:0,delivered:0,failed:0,expired:0,cancelled:0,parked:0});
  } finally { sql.close(); }
});

test("provider delivery events are matched to waitlist mail, and a permanent bounce suppresses the address",async()=>{
  const {sql,db}=await pending();
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    const mail=resend();
    await deliverPendingWaitlistMail(db,PROTECTOR,3_000,
      createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport}));
    const outcome=await recordDeliveryEvent(db,"evt_1",{type:"email.bounced",occurredAt:3_500,
      providerMessageId:"re_wl_1",bounce:{type:"Permanent",subType:"General"}},4_000);
    assert.deepEqual(outcome,{status:"recorded",matched:true});
    assert.equal(outbox(sql)[0].delivery_status,"bounced");
    assert.equal((sql.prepare("SELECT reason FROM mail_suppressions WHERE email='ada@example.test'").get() as {reason:string}).reason,"bounced");
  } finally { sql.close(); }
});

/** A protector whose `open` runs a hook after decrypting: the window between selection and handoff. */
function hooked(afterOpen:()=>void|Promise<void>) {
  return {
    seal:PROTECTOR.seal.bind(PROTECTOR),
    open:async(...args:Parameters<typeof PROTECTOR.open>)=>{const opened=await PROTECTOR.open(...args);await afterOpen();return opened;},
  } as unknown as typeof PROTECTOR;
}

test("handoff: an unsubscribe between selection and send means no send and a cancelled row",async()=>{
  const {sql,db}=await pending();
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    const mail=resend();
    const sender=createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport});
    const protector=hooked(async()=>{await new WaitlistService(db).unsubscribe(signups(sql)[0].unsubscribe_token,2_500);});
    const result=await deliverPendingWaitlistMail(db,protector,3_000,sender);
    assert.equal(result.delivered,0);
    assert.equal(mail.requests.length,0);
    assert.equal(outbox(sql)[0].state,"cancelled");
  } finally { sql.close(); }
});

test("handoff: a signup that is no longer pending cancels the row even when the outbox row still looks pending",async()=>{
  const {sql,db}=await pending();
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    const mail=resend();
    const sender=createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport});
    const protector=hooked(()=>{sql.prepare("UPDATE waitlist_signups SET status='unsubscribed',unsubscribed_at=2500").run();});
    const result=await deliverPendingWaitlistMail(db,protector,3_000,sender);
    assert.equal(result.cancelled,1);
    assert.equal(result.delivered,0);
    assert.equal(mail.requests.length,0);
    assert.equal(outbox(sql)[0].state,"cancelled");
  } finally { sql.close(); }
});

test("handoff: a newer projection that supersedes the row means no send for the old row",async()=>{
  const {sql,db}=await pending();
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    const mail=resend();
    const sender=createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport});
    const later=1_000+WAITLIST_RESEND_INTERVAL_MS;
    let first=true;
    const protector=hooked(async()=>{
      if(!first)return;
      first=false;
      await new WaitlistService(db).signup(signup(),later);
      await projectWaitlistConfirmations(db,PROTECTOR,later+10);
    });
    const result=await deliverPendingWaitlistMail(db,protector,later+20,sender,{limit:1});
    assert.equal(result.delivered,0);
    assert.equal(mail.requests.length,0);
    const rows=outbox(sql);
    assert.equal(rows.length,2);
    assert.equal(rows[0].state,"cancelled");
    assert.equal(rows[1].state,"pending");
    // The newer row is the one that goes out, under its own key.
    assert.equal((await deliverPendingWaitlistMail(db,PROTECTOR,later+30,sender)).delivered,1);
    assert.deepEqual(mail.requests.map(request=>request.key),[rows[1].delivery_key]);
  } finally { sql.close(); }
});

test("handoff: expiry during decryption means no send and an expired row, judged by the database clock",async()=>{
  const {sql,db}=await pending();
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    const mail=resend();
    const sender=createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport});
    // The caller's `now` is still inside the lifetime; the database clock moved past it while decrypting.
    const protector=hooked(()=>{databaseNow=2_000+8*24*3600e3;});
    const result=await deliverPendingWaitlistMail(db,protector,3_000,sender);
    assert.deepEqual(result,{delivered:0,failed:0,expired:1,cancelled:0,parked:0});
    assert.equal(mail.requests.length,0);
    assert.equal(outbox(sql)[0].state,"expired");
    assert.equal(outbox(sql)[0].updated_at,databaseNow);
  } finally { sql.close(); }
});

test("handoff: the normal path sends exactly once, stamped with the database clock, and a retry keeps the key",async()=>{
  const {sql,db}=await pending("ada@example.test","en");
  try {
    await projectWaitlistConfirmations(db,PROTECTOR,2_000);
    const mail=resend([500]);
    const sender=createWaitlistMailSender(preview,{requests:testRequestStore(),transport:mail.transport});
    databaseNow=3_500;
    assert.equal((await deliverPendingWaitlistMail(db,PROTECTOR,3_000,sender)).failed,1);
    assert.equal(outbox(sql)[0].last_error_at,3_500);
    databaseNow=4_000;
    assert.equal((await deliverPendingWaitlistMail(db,PROTECTOR,3_900,sender)).delivered,1);
    assert.equal(outbox(sql)[0].delivered_at,4_000);
    assert.equal(mail.requests.length,2);
    assert.equal(mail.requests[0].key,mail.requests[1].key);
    assert.equal(mail.requests[0].key,outbox(sql)[0].delivery_key);
    assert.equal((await deliverPendingWaitlistMail(db,PROTECTOR,5_000,sender)).delivered,0);
    assert.equal(mail.requests.length,2);
  } finally { sql.close(); }
});

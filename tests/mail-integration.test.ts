import {installDatabaseClock} from './helpers/database-clock.ts';
import { testRequestStore } from "./helpers/mail-requests.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { BusinessOnboardingService, type WorkEmailVerificationRequestIntent } from "../lib/business/onboarding.ts";
import { BusinessSubmissionService } from "../lib/business/submission.ts";
import { BusinessReviewService } from "../lib/business/review.ts";
import { BUSINESS_PARTICIPATION_TERMS_VERSION } from "../lib/business/participation-terms.ts";
import { createApplicationMailSender } from "../lib/email/application-mail.ts";
import { createAuthMailSender } from "../lib/email/auth-mail-sender.ts";
import { recordDeliveryEvent } from "../lib/email/delivery-events.ts";
import {
  DELIVERY_RETRY_DELAYS_MS, MAX_DELIVERY_ATTEMPTS, drainApplicationMail, drainAuthMail, handleMailBatch,
  type MailServices, type QueueMessageLike,
} from "../lib/email/mail-consumer.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The whole mail path, wired (P0.4 integration): the queue, both outboxes, the
 * provider and the webhook's suppression list, on one migrated database.
 *
 * What is pinned here, and nowhere else, is the behaviour that only exists once
 * the parts are connected:
 *
 * - the drain cancels mail to a suppressed address BEFORE it sends, so a
 *   hard-bounced address is never written to again;
 * - a Business application transition becomes mail through the same drain,
 *   with no queue of its own;
 * - a redelivered queue message and a repeated drain still produce exactly one
 *   message per logical mail, under one idempotency key;
 * - one drain failing does not stop the other.
 */
function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  // Default synthetic fixture epoch; explicit race clocks override this, and native expiry tests install no override.
  installDatabaseClock(sql,()=>1_000);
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

const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));
const APPLICANT="founder@personal.test";
const PASSWORD="correct horse battery staple";
const DOMAIN="acme-works.test";
const NOW=Date.UTC(2026,8,25,9,0);
const NOTES="The registered name does not match the register entry you gave us.";
const ACCEPTED_TERMS={accepted:true,version:BUSINESS_PARTICIPATION_TERMS_VERSION};
const COMPLETE={legalName:"Acme Works s.r.o.",registrationNumber:"CZ-12345678",displayName:"Acme Works",
  domain:DOMAIN,workEmail:`petr@${DOMAIN}`,country:"CZ",sector:"Manufacturing",
  website:"https://acme-works.test",summary:"We make things."};
const preview={APP_ENV:"production",APP_BASE_URL:"https://origin-trophy.petrko63.workers.dev",
  COMPANY_EMAIL_READY:"true",MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-key"};

/** A Resend stand-in: one id per idempotency key, every request recorded. */
function resend(statuses:number[]=[]) {
  const requests:{key:string;body:string}[]=[];
  const ids=new Map<string,string>();
  const transport=(async(_url:string|URL|Request,init?:RequestInit)=>{
    const key=new Headers(init?.headers).get("Idempotency-Key")??"";
    requests.push({key,body:String(init?.body)});
    const status=statuses.shift()??200;
    if(status!==200)return new Response("no",{status});
    if(!ids.has(key))ids.set(key,`re_${ids.size+1}`);
    return Response.json({id:ids.get(key)});
  }) as typeof fetch;
  return {requests,transport};
}

function queued(body:unknown,attempts=1) {
  const seen={acked:0,retries:[] as (number|undefined)[]};
  const message:QueueMessageLike={body,attempts,
    ack() { seen.acked++; },
    retry(options) { seen.retries.push(options?.delaySeconds); }};
  return {message,seen};
}

function services(db:Database,transport:typeof fetch):MailServices {
  return {db,accounts:new AccountService(db,MINIMUM_ITERATIONS),onboarding:new BusinessOnboardingService(db),
    protector:PROTECTOR,sender:createAuthMailSender(preview,{requests:testRequestStore(),transport}),
    applicationSender:createApplicationMailSender(preview,{requests:testRequestStore(),transport})};
}

async function withAccount(run:(sql:DatabaseSync,db:Database,accounts:AccountService)=>Promise<void>) {
  const sql=migratedDatabase();
  try {
    const db=adapter(sql);
    const accounts=new AccountService(db,MINIMUM_ITERATIONS);
    await accounts.signUp({email:APPLICANT,password:PASSWORD},1_000,"applicant");
    await run(sql,db,accounts);
  } finally { sql.close(); }
}

const reset=(requestId:string,requestedAt=NOW-1_000)=>
  ({kind:"password_reset_request",requestId,email:APPLICANT,requestedAt});
const rowsOf=(sql:DatabaseSync,table:string)=>sql.prepare(`SELECT state,delivery_status AS status,attempts
  FROM ${table} ORDER BY created_at`).all().map(row=>({...row as Record<string,unknown>}));

test("the drain cancels mail to a suppressed address before it sends, not after",()=>withAccount(
  async(sql,db)=>{
    // One reset is sent and the provider reports a hard bounce for it.
    const mail=resend();
    await handleMailBatch([queued(reset("reset-request-000001")).message],NOW,services(db,mail.transport));
    assert.equal(mail.requests.length,1);
    await recordDeliveryEvent(db,"msg_bounce",{type:"email.bounced",occurredAt:NOW+1_000,
      providerMessageId:"re_1",bounce:{type:"Permanent",subType:"General"}},NOW+1_100);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM mail_suppressions").get() as {n:number}).n,1);

    // The person asks again. The queue prepares it, because preparation knows
    // nothing about deliverability - and the drain then cancels it unsent.
    const second=queued(reset("reset-request-000002",NOW+2_000));
    const result=await handleMailBatch([second.message],NOW+2_100,services(db,mail.transport));
    assert.equal(result.prepared,1);
    assert.deepEqual(second.seen,{acked:1,retries:[]});
    assert.deepEqual(result.drain,{delivered:0,failed:0,expired:0,cancelled:1,parked:0});
    assert.equal(mail.requests.length,1,"nothing further was sent to the bounced address");
    assert.deepEqual(rowsOf(sql,"auth_mail_outbox"),[
      {state:"delivered",status:"bounced",attempts:0},
      {state:"cancelled",status:"suppressed",attempts:0},
    ]);
  }));

test("an application transition becomes mail through the same drain, exactly once",async()=>{
  const sql=migratedDatabase();
  try {
    const db=adapter(sql);
    const accounts=new AccountService(db,MINIMUM_ITERATIONS);
    await accounts.signUp({email:APPLICANT,password:PASSWORD},1_000,"applicant");
    await accounts.signUp({email:"reviewer@operator.test",password:PASSWORD},1_000,"reviewer");
    sql.prepare("UPDATE accounts SET work_email_verified_at=1 WHERE id='reviewer'").run();
    sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();
    const onboarding=new BusinessOnboardingService(db);
    const submission=new BusinessSubmissionService(db);
    const review=new BusinessReviewService(db);

    // A real application, submitted and sent back for changes.
    await onboarding.save("applicant",{...COMPLETE,attested:true},null,NOW-60_000);
    const scheduled:WorkEmailVerificationRequestIntent[]=[];
    await onboarding.requestWorkEmailVerification("applicant",NOW-50_000,
      {schedule:async intent=>{scheduled.push(intent);}});
    await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],NOW-50_000,PROTECTOR);
    const envelope=sql.prepare(`SELECT envelope_version AS version,envelope_key_id AS keyId,envelope_nonce AS nonce,
      envelope_ciphertext AS ciphertext,request_id AS requestId FROM auth_mail_outbox
      WHERE purpose='work_email_verification'`).get() as
      {version:string;keyId:string;nonce:string;ciphertext:string;requestId:string};
    const claim=BusinessOnboardingService.readSealedClaim((await PROTECTOR.open(envelope,envelope.requestId))!);
    await onboarding.verifyWorkEmail(claim!.token,NOW-49_000);
    const submitted=await submission.submit("applicant",(await onboarding.read("applicant"))!.revision,
      ACCEPTED_TERMS,NOW-40_000);
    assert.equal(submitted.status,"submitted");
    if(submitted.status!=="submitted")throw new Error("unreachable");
    await review.startReview("reviewer",submitted.companyId,2,"Picking this up",NOW-30_000);
    await review.requestChanges("reviewer",submitted.companyId,3,NOTES,NOW-20_000);

    // The queue carries no application intent; the drain projects and sends.
    const mail=resend();
    const batch=await handleMailBatch([],NOW,services(db,mail.transport));
    assert.deepEqual(batch.applicationDrain,{projected:2,delivered:2,failed:0,cancelled:0,parked:0});
    // The work-email verification was already used, so the account drain on the
    // same pass cancels its row instead of mailing a dead link.
    assert.deepEqual(batch.drain,{delivered:0,failed:0,expired:0,cancelled:1,parked:0});
    const subjects=mail.requests.map(request=>(JSON.parse(request.body) as {subject:string}).subject);
    assert.deepEqual(subjects.sort(),
      ["We have your application: Acme Works","Your application needs changes: Acme Works"]);

    // Draining again projects nothing new and sends nothing again.
    const again=await drainApplicationMail(NOW+1_000,services(db,mail.transport));
    assert.deepEqual(again,{projected:0,delivered:0,failed:0,cancelled:0,parked:0});
    assert.equal(mail.requests.length,2);
    assert.deepEqual(new Set(mail.requests.map(request=>request.key)).size,2,"one key per logical mail");
  } finally { sql.close(); }
});

test("one drain failing does not stop the other, and the queue messages stay acknowledged",()=>withAccount(
  async(sql,db)=>{
    const mail=resend();
    const healthyServices=services(db,mail.transport);
    const real=healthyServices.accounts;
    const broken:MailServices={...healthyServices,accounts:{
      preparePasswordResetFulfilment:(...args)=>real.preparePasswordResetFulfilment(...args),
      prepareEmailVerificationFulfilment:(...args)=>real.prepareEmailVerificationFulfilment(...args),
      failExhaustedAuthMail:(...args)=>real.failExhaustedAuthMail(...args),
      cancelSuppressedAuthMail:(...args)=>real.cancelSuppressedAuthMail(...args),
      async deliverPendingAuthMail() { throw new Error("D1 unavailable"); },
    }};
    const entry=queued(reset("reset-request-000003"));
    const result=await handleMailBatch([entry.message],NOW,broken);
    assert.equal(result.prepared,1);
    assert.deepEqual(entry.seen,{acked:1,retries:[]});
    assert.equal(result.drain,null,"the account drain failed");
    assert.deepEqual(result.applicationDrain,{projected:0,delivered:0,failed:0,cancelled:0,parked:0});
    // The prepared row is untouched and goes out on the next healthy pass.
    assert.deepEqual(rowsOf(sql,"auth_mail_outbox"),[{state:"pending",status:null,attempts:0}]);
    const healthy=await drainAuthMail(NOW+1_000,services(db,mail.transport));
    assert.equal(healthy.delivered,1);
  }));

test("both outboxes share one attempt cap and one backoff",()=>withAccount(async(_sql,db)=>{
  // The constants the Worker passes to both drains are the consumer's, so the
  // two paths cannot drift apart.
  assert.equal(MAX_DELIVERY_ATTEMPTS,8);
  assert.deepEqual([...DELIVERY_RETRY_DELAYS_MS],[30_000,60_000,120_000,240_000,480_000,900_000]);
  const mail=resend([500]);
  await handleMailBatch([queued(reset("reset-request-000004")).message],NOW,services(db,mail.transport));
  // Failed once: the next drain inside the first delay does not try again.
  const early=await drainAuthMail(NOW+DELIVERY_RETRY_DELAYS_MS[0]-1,services(db,mail.transport));
  assert.deepEqual(early,{delivered:0,failed:0,expired:0,cancelled:0,parked:0});
  assert.equal(mail.requests.length,1);
  const due=await drainAuthMail(NOW+DELIVERY_RETRY_DELAYS_MS[0],services(db,mail.transport));
  assert.equal(due.delivered,1);
  assert.deepEqual(mail.requests[1],mail.requests[0],"the retry repeats the request byte for byte");
}));

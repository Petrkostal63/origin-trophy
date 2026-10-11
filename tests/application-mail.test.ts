import {installDatabaseClock} from './helpers/database-clock.ts';
import type { ApplicationMailSender } from "../lib/email/application-mail.ts";
import { SqlMailRequestStore } from "../lib/email/provider-requests.ts";
import { renderMail as renderLegacyMail } from "../lib/email/legacy-v1/templates.ts";
import { deliverTransactional } from "../lib/email/delivery.ts";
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
import { CompanyWorkflow } from "../lib/preseason/company-workflow.ts";
import {
  APPLICATION_MAIL_FOR, MAX_APPLICATION_MAIL_AGE_MS, createApplicationMailSender, deliverPendingApplicationMail,
  projectApplicationMail,
} from "../lib/email/application-mail.ts";
import { recordDeliveryEvent } from "../lib/email/delivery-events.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * Mail about a Business application (P0.4 slice 5), driven by the reviewed
 * services themselves. What is pinned: each committed transition that matters
 * to the applicant is mailed exactly once, however often the projector runs;
 * picking an application up sends nothing; a change request carries the
 * reviewer's words, and an acceptance or rejection does not carry the
 * reviewer's own notes; the mail goes to the applicant's account, with the
 * application page as its link; a retry is byte-identical under the same key;
 * disabled accounts and suppressed addresses get nothing; old transitions are
 * not mailed; and the webhook finds application mail too.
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

const PASSWORD="correct horse battery staple";
const DOMAIN="acme-works.test";
const APPLICANT="founder@personal.test";
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));
const NOTES="The registered name does not match the register entry you gave us.";
const ACCEPTED_TERMS={accepted:true,version:BUSINESS_PARTICIPATION_TERMS_VERSION};
const COMPLETE={legalName:"Acme Works s.r.o.",registrationNumber:"CZ-12345678",
  displayName:"Acme Works",domain:DOMAIN,workEmail:`petr@${DOMAIN}`,country:"CZ",
  sector:"Manufacturing",website:"https://acme-works.test",summary:"We make things."};
const preview={APP_ENV:"production",APP_BASE_URL:"https://origin-trophy.petrko63.workers.dev",
  COMPANY_EMAIL_READY:"true",MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-key"};

async function setup() {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const accounts=new AccountService(db,MINIMUM_ITERATIONS);
  await accounts.signUp({email:APPLICANT,password:PASSWORD},1_000,"applicant");
  await accounts.signUp({email:"reviewer@operator.test",password:PASSWORD},1_000,"reviewer");
  sql.prepare("UPDATE accounts SET work_email_verified_at=1 WHERE id='reviewer'").run();
  sql.prepare("INSERT INTO platform_roles VALUES ('reviewer','reviewer',1)").run();
  return {sql,db,onboarding:new BusinessOnboardingService(db),submission:new BusinessSubmissionService(db),
    review:new BusinessReviewService(db),workflow:new CompanyWorkflow(db)};
}

async function submitted(sql:DatabaseSync,onboarding:BusinessOnboardingService,submission:BusinessSubmissionService) {
  assert.equal((await onboarding.save("applicant",{...COMPLETE,attested:true},null,2_000)).status,"saved");
  const scheduled:WorkEmailVerificationRequestIntent[]=[];
  await onboarding.requestWorkEmailVerification("applicant",2_100,{schedule:async intent=>{scheduled.push(intent);}});
  await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],2_100,PROTECTOR);
  const envelope=sql.prepare(`SELECT envelope_version AS version,envelope_key_id AS keyId,envelope_nonce AS nonce,
    envelope_ciphertext AS ciphertext,request_id AS requestId FROM auth_mail_outbox
    WHERE purpose='work_email_verification'`).get() as
    {version:string;keyId:string;nonce:string;ciphertext:string;requestId:string};
  const claim=BusinessOnboardingService.readSealedClaim((await PROTECTOR.open(envelope,envelope.requestId))!);
  assert.equal((await onboarding.verifyWorkEmail(claim!.token,2_110)).status,"verified");
  const result=await submission.submit("applicant",(await onboarding.read("applicant"))!.revision,ACCEPTED_TERMS,3_000);
  assert.equal(result.status,"submitted");
  if(result.status!=="submitted")throw new Error("unreachable");
  return result.companyId;
}

const revisionOf=(sql:DatabaseSync,companyId:string)=>
  (sql.prepare("SELECT revision FROM applications WHERE company_id=?").get(companyId) as {revision:number}).revision;
const outbox=(sql:DatabaseSync)=>sql.prepare(`SELECT purpose,recipient_email AS email,company_name AS company,
  notes,state,delivery_key AS key FROM application_mail_outbox ORDER BY event_at,id`).all()
  .map(row=>({...row as Record<string,unknown>}));

/** A Resend stand-in answering with the given statuses in turn (then 200), recording every request. */
function resend(statuses:number[]=[]) {
  const requests:{key:string;body:string}[]=[];
  const transport=(async(_url:string|URL|Request,init?:RequestInit)=>{
    requests.push({key:new Headers(init?.headers).get("Idempotency-Key")??"",body:String(init?.body)});
    const status=statuses.shift()??200;
    return status===200?Response.json({id:`re_app_${requests.length}`}):new Response("no",{status});
  }) as typeof fetch;
  return {requests,transport,sender:createApplicationMailSender(preview,{requests:testRequestStore(),transport})};
}

test("a submission is mailed once as received, to the applicant, with the application page as its link",async()=>{
  const {sql,db,onboarding,submission}=await setup();
  try {
    await submitted(sql,onboarding,submission);
    assert.deepEqual(await projectApplicationMail(db,4_000),{projected:1,cancelled:0});
    assert.deepEqual(await projectApplicationMail(db,4_100),{projected:0,cancelled:0});
    const [row]=outbox(sql);
    assert.equal(row.purpose,"application_received");
    assert.equal(row.email,APPLICANT);
    assert.equal(row.company,"Acme Works");
    assert.equal(row.notes,null);
    // The first submission's audit id, `application-submitted:<application id>`,
    // is the key's own, and it stays inside what Resend accepts as a key.
    assert.match(String(row.key),/^application_mail:application-submitted:[A-Za-z0-9-]+$/);
    assert.ok(String(row.key).length<=128);

    const mail=resend();
    assert.deepEqual(await deliverPendingApplicationMail(db,4_200,mail.sender),
      {delivered:1,failed:0,cancelled:0,parked:0});
    assert.deepEqual(mail.requests.map(request=>request.key),[row.key]);
    const body=JSON.parse(mail.requests[0].body) as {to:string[];subject:string;text:string};
    assert.deepEqual(body.to,[APPLICANT]);
    assert.equal(body.subject,"We have your application: Acme Works");
    assert.ok(body.text.includes("https://origin-trophy.petrko63.workers.dev/join/business"));
    const sent=sql.prepare(`SELECT state,provider_message_id AS id,template_version AS version
      FROM application_mail_outbox`).get() as Record<string,unknown>;
    assert.deepEqual({...sent},{state:"delivered",id:"re_app_1",version:"application_received.v2"});
    // Nothing further to send, and projecting again adds nothing.
    assert.deepEqual(await deliverPendingApplicationMail(db,4_300,mail.sender),
      {delivered:0,failed:0,cancelled:0,parked:0});
    assert.deepEqual(await projectApplicationMail(db,4_400),{projected:0,cancelled:0});
  } finally { sql.close(); }
});

test("picking up sends nothing; a change request carries the reviewer's words; resubmission is received again",
  async()=>{
    const {sql,db,onboarding,submission,review}=await setup();
    try {
      const companyId=await submitted(sql,onboarding,submission);
      assert.equal((await review.startReview("reviewer",companyId,2,"Picking this up",3_100)).status,"reviewing");
      assert.equal((await review.requestChanges("reviewer",companyId,3,NOTES,3_200)).status,"changes_requested");
      await onboarding.save("applicant",{legalName:"Acme Works a.s.",attested:true},
        (await onboarding.read("applicant"))!.revision,3_300);
      await onboarding.save("applicant",{attested:true},(await onboarding.read("applicant"))!.revision,3_350);
      const resubmitted=await submission.submit("applicant",(await onboarding.read("applicant"))!.revision,
        ACCEPTED_TERMS,3_400);
      assert.equal(resubmitted.status,"resubmitted");

      assert.deepEqual(await projectApplicationMail(db,4_000),{projected:3,cancelled:0});
      assert.deepEqual(outbox(sql).map(row=>[row.purpose,row.notes]),[
        ["application_received",null],
        ["application_changes_requested",NOTES],
        ["application_received",null],
      ]);
      const mail=resend();
      await deliverPendingApplicationMail(db,4_100,mail.sender);
      const changes=mail.requests.map(request=>JSON.parse(request.body) as {subject:string;text:string;html:string})
        .find(body=>body.subject.startsWith("Your application needs changes"));
      assert.ok(changes);
      assert.ok(changes.text.includes(`> ${NOTES}`),"the reviewer's words, quoted as written");
      assert.ok(changes.html.includes("The registered name does not match"));
    } finally { sql.close(); }
  });

test("acceptance and rejection are mailed as approved and rejected, without the reviewer's own notes",async()=>{
  for(const [decision,purpose,subject] of [
    ["accepted","application_approved","Approved: Acme Works"],
    ["rejected","application_rejected","Decision on your application: Acme Works"],
  ] as const) {
    const {sql,db,onboarding,submission,workflow}=await setup();
    try {
      const companyId=await submitted(sql,onboarding,submission);
      await workflow.transition("reviewer",companyId,revisionOf(sql,companyId),"under_review",
        {notes:"Picking this up."},3_100);
      await workflow.transition("reviewer",companyId,revisionOf(sql,companyId),decision,
        {notes:"Internal: register checked by phone.",
          checks:decision==="accepted"?{legalEntity:true,domain:true,authority:true}:undefined},3_200);
      assert.deepEqual(await projectApplicationMail(db,4_000),{projected:2,cancelled:0});
      const decided=outbox(sql).at(-1)!;
      assert.equal(decided.purpose,purpose);
      assert.equal(decided.notes,null);
      const mail=resend();
      await deliverPendingApplicationMail(db,4_100,mail.sender);
      const body=JSON.parse(mail.requests.at(-1)!.body) as {subject:string;text:string};
      assert.equal(body.subject,subject);
      assert.ok(!body.text.includes("Internal"),"the reviewer's own notes stay out of the mail");
    } finally { sql.close(); }
  }
  // The mapping is exactly the four transitions that matter to the applicant.
  assert.deepEqual(Object.keys(APPLICATION_MAIL_FOR).sort(),["accepted","changes_requested","rejected","submitted"]);
});

test("a failed send waits, is retried byte for byte, and a refusal or the last attempt parks it",async()=>{
  const {sql,db,onboarding,submission}=await setup();
  try {
    await submitted(sql,onboarding,submission);
    await projectApplicationMail(db,4_000);
    const delays=[30_000,60_000];
    const throttled=resend([429]);
    assert.deepEqual(await deliverPendingApplicationMail(db,4_000,throttled.sender,{retryDelaysMs:delays}),
      {delivered:0,failed:1,cancelled:0,parked:0});
    assert.deepEqual(await deliverPendingApplicationMail(db,4_000+29_999,throttled.sender,{retryDelaysMs:delays}),
      {delivered:0,failed:0,cancelled:0,parked:0});
    assert.deepEqual(await deliverPendingApplicationMail(db,4_000+30_000,throttled.sender,{retryDelaysMs:delays}),
      {delivered:1,failed:0,cancelled:0,parked:0});
    assert.deepEqual(throttled.requests[1],throttled.requests[0]);

    // A refusal of the message itself is final at once.
    sql.prepare("UPDATE application_mail_outbox SET state='pending',attempts=0,last_error_at=NULL,delivered_at=NULL").run();
    const refused=resend([422]);
    await deliverPendingApplicationMail(db,5_000,refused.sender);
    assert.equal((sql.prepare("SELECT state FROM application_mail_outbox").get() as {state:string}).state,"failed");

    // A row that used its attempts is parked and never offered again.
    sql.prepare("UPDATE application_mail_outbox SET state='pending',attempts=8,last_error_at=NULL").run();
    const later=resend();
    assert.deepEqual(await deliverPendingApplicationMail(db,6_000,later.sender),
      {delivered:0,failed:0,cancelled:0,parked:1});
    assert.equal(later.requests.length,0);
  } finally { sql.close(); }
});

test("a disabled account or a suppressed address gets nothing, and old transitions are not mailed",async()=>{
  const {sql,db,onboarding,submission,review}=await setup();
  try {
    const companyId=await submitted(sql,onboarding,submission);
    // Older than a day at projection time: not news any more.
    assert.deepEqual(await projectApplicationMail(db,3_000+MAX_APPLICATION_MAIL_AGE_MS+1),{projected:0,cancelled:0});
    assert.deepEqual(await projectApplicationMail(db,3_000+MAX_APPLICATION_MAIL_AGE_MS),{projected:1,cancelled:0});

    // The provider reported the address as a hard bounce: the mail is cancelled.
    sql.prepare("INSERT INTO mail_suppressions VALUES (?,'bounced','msg_x',1)").run(APPLICANT);
    const mail=resend();
    assert.deepEqual(await deliverPendingApplicationMail(db,5_000,mail.sender),
      {delivered:0,failed:0,cancelled:1,parked:0});
    assert.equal(mail.requests.length,0);
    assert.deepEqual({...sql.prepare("SELECT state,delivery_status AS status FROM application_mail_outbox")
      .get() as object},{state:"cancelled",status:"suppressed"});

    // A disabled account: the next transition is recorded as cancelled at once.
    sql.prepare("DELETE FROM mail_suppressions").run();
    sql.prepare("UPDATE accounts SET disabled_at=5100 WHERE id='applicant'").run();
    assert.equal((await review.startReview("reviewer",companyId,2,"Picking this up",5_200)).status,"reviewing");
    assert.equal((await review.requestChanges("reviewer",companyId,3,NOTES,5_300)).status,"changes_requested");
    assert.deepEqual(await projectApplicationMail(db,6_000),{projected:0,cancelled:1});
    assert.equal(outbox(sql).at(-1)!.state,"cancelled");
  } finally { sql.close(); }
});

test("the webhook finds application mail too: delivery state and a hard bounce",async()=>{
  const {sql,db,onboarding,submission}=await setup();
  try {
    await submitted(sql,onboarding,submission);
    await projectApplicationMail(db,4_000);
    await deliverPendingApplicationMail(db,4_100,resend().sender);
    const bounced=await recordDeliveryEvent(db,"msg_app_bounce",{type:"email.bounced",occurredAt:4_500,
      providerMessageId:"re_app_1",bounce:{type:"Permanent",subType:"General"}},4_600);
    assert.deepEqual(bounced,{status:"recorded",matched:true});
    assert.deepEqual({...sql.prepare(`SELECT delivery_status AS status,delivery_status_at AS at
      FROM application_mail_outbox`).get() as object},{status:"bounced",at:4_500});
    assert.deepEqual({...sql.prepare("SELECT email,reason FROM mail_suppressions").get() as object},
      {email:APPLICANT,reason:"bounced"});
    const event=sql.prepare("SELECT outbox_id AS outbox FROM mail_webhook_events").get() as {outbox:string};
    assert.match(event.outbox,/^application-mail:/);
  } finally { sql.close(); }
});

test("application outbox retries the frozen v2 request across a worker/config change after lost acceptance",async()=>{
  const {sql,db,onboarding,submission}=await setup();
  try {
    await submitted(sql,onboarding,submission);
    sql.prepare("UPDATE accounts SET preferred_locale='cs' WHERE id='applicant'").run();
    await projectApplicationMail(db,4_000);
    const bodies:string[]=[],keys:string[]=[];
    let accepted:string|undefined;
    const transport=(async(_url:unknown,init?:RequestInit)=>{
      const body=String(init?.body);bodies.push(body);keys.push(new Headers(init?.headers).get("Idempotency-Key")??"");
      if(!accepted){accepted=body;throw new TypeError("lost provider response");}
      if(body!==accepted)return Response.json({name:"invalid_idempotent_request"},{status:409});
      return Response.json({id:"re_app_original"});
    }) as typeof fetch;
    const requests=new SqlMailRequestStore(db,PROTECTOR,()=>4200);
    assert.equal((await deliverPendingApplicationMail(db,4_100,
      createApplicationMailSender(preview,{requests,transport,locale:"cs"}))).failed,1);
    sql.prepare("UPDATE accounts SET preferred_locale='en' WHERE id='applicant'").run();
    const changed={...preview,MAIL_FROM_NAME:"Updated house",MAIL_REPLY_TO:"billing@origintrophy.com"};
    assert.equal((await deliverPendingApplicationMail(db,4_200,
      createApplicationMailSender(changed,{requests:new SqlMailRequestStore(db,PROTECTOR,()=>4200),transport,locale:"en"}))).delivered,1);
    assert.equal(keys.length,2);assert.equal(keys[0],keys[1]);
    assert.ok(bodies[0]===bodies[1],"the original complete body, including mark, must win");
    assert.equal(JSON.parse(bodies[1]).attachments.length,1);
    assert.match(JSON.parse(bodies[1]).html,/lang="cs"/);
    assert.equal(sql.prepare("SELECT locale FROM application_mail_outbox").get()!.locale,"cs");
    assert.equal(sql.prepare("SELECT template_version AS v FROM application_mail_outbox").get()!.v,"application_received.v2");
    assert.equal((await deliverPendingApplicationMail(db,4_300,
      createApplicationMailSender(preview,{requests,transport}))).delivered,0);
  } finally {sql.close();}
});

test("legacy application acceptance survives the v1 to v2 migration under the same key",async()=>{
  const {sql,db,onboarding,submission}=await setup();
  try {
    // Model the pre-migration database with an actual committed application/outbox.
    sql.exec("DROP TABLE mail_provider_requests");
    await submitted(sql,onboarding,submission);
    await projectApplicationMail(db,4_000);
    const bodies:string[]=[],keys:string[]=[];
    let accepted:string|undefined;
    const transport=(async(_url:unknown,init?:RequestInit)=>{
      const body=String(init?.body);bodies.push(body);keys.push(new Headers(init?.headers).get("Idempotency-Key")??"");
      if(!accepted){accepted=body;throw new TypeError("lost provider response");}
      if(body!==accepted)return Response.json({name:"invalid_idempotent_request"},{status:409});
      return Response.json({id:"re_app_original"});
    }) as typeof fetch;
    const legacy:ApplicationMailSender={async send({purpose,deliveryKey,email,companyName,notes}) {
      const data={companyName,notes:notes??"",link:preview.APP_BASE_URL+"/join/business"};
      const mail=renderLegacyMail(purpose,"en",data);
      const result=await deliverTransactional(preview,{to:email,subject:mail.subject,text:mail.text,html:mail.html,
        idempotencyKey:deliveryKey},transport);
      if(result.status!=="accepted")throw new Error("not accepted");
      return {providerMessageId:result.providerId,templateVersion:mail.templateVersion};
    }};
    assert.equal((await deliverPendingApplicationMail(db,4_100,legacy)).failed,1);
    sql.exec(readFileSync("drizzle/0027_mail_provider_requests.sql","utf8"));
    assert.equal(sql.prepare("SELECT renderer_version AS v FROM mail_provider_requests").get()!.v,"v1");
    assert.equal((await deliverPendingApplicationMail(db,4_200,
      createApplicationMailSender(preview,{requests:new SqlMailRequestStore(db,PROTECTOR,()=>4200),transport}))).delivered,1);
    assert.equal(keys.length,2);assert.equal(keys[0],keys[1]);
    assert.ok(bodies[0]===bodies[1],"legacy v1 provider bytes must be recovered");
    assert.equal(JSON.parse(bodies[1]).attachments,undefined);
    assert.equal(sql.prepare("SELECT template_version AS v FROM application_mail_outbox").get()!.v,"application_received.v1");
  } finally {sql.close();}
});

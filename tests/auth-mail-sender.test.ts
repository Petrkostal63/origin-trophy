import { testRequestStore } from "./helpers/mail-requests.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { AUTH_MAIL_PATHS, authMailLink, createAuthMailSender } from "../lib/email/auth-mail-sender.ts";
import { MailDeliveryError } from "../lib/email/delivery.ts";
import { PermanentMailRejection } from "../lib/auth/accounts.ts";

/**
 * The provider side of the reviewed auth outbox. What is pinned: each purpose
 * gets its own page and template; the outbox's delivery key is the provider
 * idempotency key, unchanged; a send is reported only when the provider
 * accepted it (or a test capture took it), with the template version it was
 * rendered from; a retry repeats the first request byte for byte; a refusal of
 * the message itself is permanent and typed as such, while throttling, an
 * in-flight duplicate and our own configuration faults stay retryable; and a
 * malformed token or a mail switch that is off never reaches the network and
 * never reports success.
 */
const preview={APP_ENV:"production",APP_BASE_URL:"https://origin-trophy.petrko63.workers.dev",
  COMPANY_EMAIL_READY:"true",MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-key"};
const TOKEN="abc_DEF-123.xyz_789";
const NOW=Date.UTC(2026,8,24,8,0);

type Captured={url:string;headers:Headers;raw:string;
  body:{to:string[];subject:string;text:string;html:string;from:string;reply_to:string}};
function recorder(id="re_123") {
  const calls:Captured[]=[];
  const transport=(async(url:string|URL|Request,init?:RequestInit)=>{
    const raw=String(init?.body);
    calls.push({url:String(url),headers:new Headers(init?.headers),raw,body:JSON.parse(raw)});
    return Response.json({id});
  }) as typeof fetch;
  return {calls,transport};
}

test("each purpose lands on its own page with the token, on the configured origin",()=>{
  assert.deepEqual(AUTH_MAIL_PATHS,{email_verification:"/verify-email",password_reset:"/reset-password",
    work_email_verification:"/join/business/verify"});
  assert.equal(authMailLink(preview,"email_verification",TOKEN),
    `https://origin-trophy.petrko63.workers.dev/verify-email?token=${TOKEN}`);
  assert.equal(authMailLink({...preview,APP_BASE_URL:"https://origintrophy.com"},"password_reset",TOKEN),
    `https://origintrophy.com/reset-password?token=${TOKEN}`);
  for(const bad of ["","abc","abc.def.ghi","abc.def&next=https://evil.test","<x>.y"])
    assert.throws(()=>authMailLink(preview,"email_verification",bad),
      (error:unknown)=>error instanceof MailDeliveryError&&error.code==="rejected",bad);
});

test("the outbox delivery key is the provider idempotency key, and acceptance is the only success",async()=>{
  for(const purpose of ["email_verification","password_reset","work_email_verification"] as const) {
    const {calls,transport}=recorder("re_"+purpose);
    const sender=createAuthMailSender(preview,{requests:testRequestStore(),transport});
    const deliveryKey=`${purpose}:req_0123456789abcdef`;
    const result=await sender.send({purpose,deliveryKey,email:"member@example.org",token:TOKEN,expiresAt:NOW+3_600_000});
    assert.deepEqual(result,{providerMessageId:"re_"+purpose,templateVersion:`${purpose}.v2`});
    assert.equal(calls.length,1);
    const [call]=calls;
    assert.equal(call.url,"https://api.resend.com/emails");
    assert.equal(call.headers.get("Idempotency-Key"),deliveryKey);
    assert.deepEqual(call.body.to,["member@example.org"]);
    assert.equal(call.body.from,"Origin Trophy <notifications@mail.origintrophy.com>");
    assert.equal(call.body.reply_to,"support@origintrophy.com");
    const link=`https://origin-trophy.petrko63.workers.dev${AUTH_MAIL_PATHS[purpose]}?token=${TOKEN}`;
    assert.ok(call.body.text.includes(link),purpose);
    assert.ok(call.body.html.includes(`href="${link}"`),purpose);
    assert.match(call.body.text,/expires on September 24, 2026 at 9:00\sAM UTC\./);
  }
});

test("a retry repeats the first request byte for byte, however much later it runs",async t=>{
  // Resend honours a reused idempotency key only for the same body. Were the
  // wording to follow the clock ("expires in 58 minutes"), the retry would be
  // refused instead of recognised.
  t.mock.timers.enable({apis:["Date"],now:NOW});
  const {calls,transport}=recorder();
  const sender=createAuthMailSender(preview,{requests:testRequestStore(),transport});
  const message={purpose:"password_reset" as const,deliveryKey:"password_reset:req_0123456789abcdef",
    email:"member@example.org",token:TOKEN,expiresAt:NOW+3_600_000};
  await sender.send(message);
  t.mock.timers.tick(45*60_000);
  await sender.send(message);
  assert.equal(calls.length,2);
  assert.equal(calls[1].raw,calls[0].raw);
  assert.equal(calls[1].headers.get("Idempotency-Key"),calls[0].headers.get("Idempotency-Key"));
});

test("Czech mail when asked for, English otherwise",async()=>{
  const {calls,transport}=recorder();
  await createAuthMailSender(preview,{requests:testRequestStore(),transport,locale:"en"}).send({purpose:"password_reset",locale:"cs",
    deliveryKey:"password_reset:req_0123456789abcdef",email:"member@example.org",token:TOKEN,expiresAt:NOW+3_600_000});
  assert.equal(calls[0].body.subject,"Obnova hesla");
  assert.match(calls[0].body.html,/<html lang="cs">/);
});

test("mail that is switched off, misconfigured or refused never counts as sent",async()=>{
  let called=0;
  const transport=(async()=>{called++;return Response.json({id:"re_x"});}) as typeof fetch;
  const message={purpose:"email_verification" as const,deliveryKey:"email_verification:req_0123456789abcdef",
    email:"member@example.org",token:TOKEN,expiresAt:NOW+3_600_000};
  // Off: an error, so the outbox row stays pending instead of looking delivered.
  await assert.rejects(createAuthMailSender({...preview,MAIL_ENABLED:"false"},{requests:testRequestStore(),transport}).send(message),
    (error:unknown)=>error instanceof MailDeliveryError&&error.code==="configuration");
  // A production origin that is not ours cannot mint a link.
  await assert.rejects(createAuthMailSender({...preview,APP_BASE_URL:"https://origin-trophy.someone-else.workers.dev"},
    {requests:testRequestStore(),transport}).send(message),(error:unknown)=>error instanceof MailDeliveryError&&error.code==="configuration");
  // A malformed token is refused before anything is rendered or sent, and a
  // resend could never fix it: permanent.
  await assert.rejects(createAuthMailSender(preview,{requests:testRequestStore(),transport}).send({...message,token:"not-a-token"}),
    (error:unknown)=>error instanceof PermanentMailRejection);
  assert.equal(called,0);
  // A provider refusal of the message itself is permanent; throttling, an
  // in-flight duplicate and outages are not, and stay retryable under the same
  // key. A refused key or an unverified sending domain is ours to fix, not the
  // message's fault, so it is not permanent either.
  const answering=(status:number)=>(async()=>new Response("nope",{status})) as typeof fetch;
  for(const status of [400,422])
    await assert.rejects(createAuthMailSender(preview,{requests:testRequestStore(),transport:answering(status)}).send(message),
      (error:unknown)=>error instanceof PermanentMailRejection,String(status));
  for(const [status,code] of [[409,"retryable"],[429,"retryable"],[500,"retryable"],[503,"retryable"],
    [401,"configuration"],[403,"configuration"],[404,"configuration"],[405,"configuration"]] as const)
    await assert.rejects(createAuthMailSender(preview,{requests:testRequestStore(),transport:answering(status)}).send(message),
      (error:unknown)=>error instanceof MailDeliveryError&&error.code===code&&!(error instanceof PermanentMailRejection),
      String(status));
  // Switched off and misconfigured are about this deployment, not the message.
  await assert.rejects(createAuthMailSender({...preview,MAIL_ENABLED:"false"},{requests:testRequestStore(),transport}).send(message),
    (error:unknown)=>!(error instanceof PermanentMailRejection));
});

test("in tests, capture takes the message without the network and reports it as captured",async()=>{
  const captured:unknown[]=[];
  const transport=(async()=>{throw new Error("no network in capture mode");}) as typeof fetch;
  const sender=createAuthMailSender({APP_ENV:"test",APP_BASE_URL:"http://localhost:5173",MAIL_ENABLED:"true",
    MAIL_PROVIDER:"capture"},{requests:testRequestStore(),transport,capture:message=>{captured.push(message);}});
  const result=await sender.send({purpose:"work_email_verification",deliveryKey:"work_email_verification:req_0123456789abcdef",
    email:"founder@company.test",token:TOKEN,expiresAt:NOW+3_600_000});
  assert.deepEqual(result,{providerMessageId:"captured:work_email_verification:req_0123456789abcdef",
    templateVersion:"work_email_verification.v2"});
  assert.equal(captured.length,1);
});

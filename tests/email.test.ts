import test from "node:test";
import assert from "node:assert/strict";
import { deliverTransactional, MailDeliveryError } from "../lib/email/delivery.ts";
const env={APP_ENV:"production",APP_BASE_URL:"https://origintrophy.com",COMPANY_EMAIL_READY:"true",MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-secret",MAIL_FROM:"notifications@mail.origintrophy.com",MAIL_REPLY_TO:"support@origintrophy.com"};
const message={to:"member@example.org",subject:"Test notification",text:"Example message",html:"<p>Example message</p>",idempotencyKey:"test-event-123"};

test("mail is disabled by default and missing sender credentials fail closed",async()=>{
  let called=false;
  const transport=(async()=>{called=true;throw Error("must not call");}) as typeof fetch;
  assert.deepEqual(await deliverTransactional({},message,transport),{status:"disabled"});
  await assert.rejects(()=>deliverTransactional({...env,MAIL_FROM:""},message,transport),MailDeliveryError);
  await assert.rejects(()=>deliverTransactional({...env,RESEND_API_KEY:""},message,transport),MailDeliveryError);
  assert.equal(called,false);
});
test("delivery carries stable idempotency, sender and reply-to; returns accepted, not delivered",async()=>{
  const transport=(async(url,init)=>{
    assert.equal(url,"https://api.resend.com/emails");
    assert.equal(new Headers(init?.headers).get("Idempotency-Key"),"test-event-123");
    const body=JSON.parse(init?.body as string);
    assert.deepEqual(body.to,["member@example.org"]);
    assert.equal(body.reply_to,"support@origintrophy.com");
    assert.equal(body.from,"Origin Trophy <notifications@mail.origintrophy.com>");
    // "manual", never "error": the deployed runtime throws a TypeError for
    // "error" before the request is built. This line used to pin "error", which
    // is how a total delivery failure passed the suite.
    assert.equal(init?.redirect,"manual");
    return Response.json({id:"provider-123"});
  }) as typeof fetch;
  assert.deepEqual(await deliverTransactional(env,message,transport),{status:"accepted",providerId:"provider-123"});
});

test("capture never calls transport, requires reserved recipient and an explicit sink",async()=>{
  let calls=0;
  const transport=(async()=>{calls++;throw Error("unexpected network");}) as typeof fetch;
  const captureEnv={APP_ENV:"test",MAIL_ENABLED:"true",MAIL_PROVIDER:"capture"};
  const captured:unknown[]=[];
  assert.deepEqual(await deliverTransactional(captureEnv,{...message,to:"member@example.test"},transport,m=>{captured.push(m);}),{status:"captured"});
  assert.equal(captured.length,1);
  await assert.rejects(()=>deliverTransactional(captureEnv,message,transport,()=>{}),MailDeliveryError);
  await assert.rejects(()=>deliverTransactional(captureEnv,{...message,to:"member@example.test"},transport),MailDeliveryError);
  await assert.rejects(()=>deliverTransactional({...captureEnv,APP_ENV:"production"},message,transport,()=>{}),MailDeliveryError);
  await assert.rejects(()=>deliverTransactional({...env,APP_ENV:"development"},message,transport),MailDeliveryError);
  assert.deepEqual(await deliverTransactional({...env,MAIL_ENABLED:"false"},message,transport),{status:"disabled"});
  assert.equal(calls,0);
});
test("invalid input never reaches provider; provider/network errors stay redacted",async()=>{
  let calls=0;
  const transport=(async()=>{calls++;return new Response("secret-token",{status:429});}) as typeof fetch;
  await assert.rejects(()=>deliverTransactional(env,{...message,to:"a@example.org\r\nBcc:b@example.org"},transport));
  await assert.rejects(()=>deliverTransactional(env,{...message,subject:"bad\nheader"},transport));
  assert.equal(calls,0);
  await assert.rejects(()=>deliverTransactional(env,message,transport),(error:unknown)=>error instanceof MailDeliveryError&&error.code==="retryable"&&!error.message.includes("secret"));
  await assert.rejects(()=>deliverTransactional(env,message,(async()=>{throw Error("private auth URL");}) as typeof fetch),(error:unknown)=>error instanceof MailDeliveryError&&error.code==="unknown"&&!error.message.includes("private"));
});
test("a refusal says whose problem it is: the message's, this deployment's, or a passing one",async()=>{
  const codeFor=async(status:number)=>{
    const transport=(async()=>new Response("secret-token",{status})) as typeof fetch;
    try { await deliverTransactional(env,message,transport); return "accepted"; }
    catch(error) {
      assert.ok(error instanceof MailDeliveryError&&!error.message.includes("secret"),String(status));
      return error.code;
    }
  };
  // This exact message will never be accepted.
  for(const status of [400,413,422,451])assert.equal(await codeFor(status),"rejected",String(status));
  // Our API key, sending domain or endpoint: fixable, and then the same message can go.
  for(const status of [401,403,404,405])assert.equal(await codeFor(status),"configuration",String(status));
  // Throttled, still in flight under the same key, or the provider is down.
  for(const status of [409,429,500,502,503])assert.equal(await codeFor(status),"retryable",String(status));
});

/**
 * The Workers runtime rejects `redirect:"error"` outright - "won't be
 * implemented since it does not make sense at the edge; use 'manual' and check
 * the response status code" - and throws that TypeError while building the
 * request, before anything is sent. The adapter used it, so every send failed
 * there: the provider never saw a request, its API key showed no activity at
 * all, and the outbox looked like a provider outage. Node's fetch accepts
 * `"error"`, so nothing here noticed.
 *
 * The intent behind `"error"` still holds - a redirect must never be followed,
 * or the bearer token would be replayed to whatever host it names - so the
 * request asks for "manual" and the status check refuses the 3xx instead.
 */
test("the request never asks for a redirect mode the deployed runtime refuses",async()=>{
  let init:RequestInit|undefined;
  const transport=(async(_url:string|URL|Request,got?:RequestInit)=>{
    init=got;
    return Response.json({id:"re_abc"});
  }) as unknown as typeof fetch;
  assert.deepEqual(await deliverTransactional(env,message,transport),{status:"accepted",providerId:"re_abc"});
  assert.equal(init?.redirect,"manual",
    "Workers throws a TypeError for redirect:\"error\" before the request is built");
  assert.notEqual(init?.redirect,"error");
  // Still never followed: "manual" hands the 3xx back rather than chasing it.
  assert.notEqual(init?.redirect,"follow");
});

test("an unexpected redirect is a setup fault, not a refusal of the message",async()=>{
  // 3xx means the endpoint is wrong, so the row stays retryable for the founder
  // to fix rather than being parked as a message that will never be accepted.
  for(const status of [301,302,307,308]) {
    const transport=(async()=>new Response(null,{status,headers:{location:"https://elsewhere.example/"}})) as typeof fetch;
    await assert.rejects(()=>deliverTransactional(env,message,transport),
      (error:unknown)=>error instanceof MailDeliveryError&&error.code==="configuration",String(status));
  }
});

test("409 payload mismatch is permanent; concurrent or malformed conflicts stay retryable without body leakage",async()=>{
  for(const [name,code] of [
    ["invalid_idempotent_request","rejected"],["concurrent_idempotent_requests","retryable"],
    ["unknown_provider_category","retryable"],
  ] as const) {
    const transport=(async()=>Response.json({name,message:"private auth URL secret"},{status:409})) as typeof fetch;
    await assert.rejects(()=>deliverTransactional(env,message,transport),
      (e:unknown)=>e instanceof MailDeliveryError&&e.code===code&&!e.message.includes("private"));
  }
  const malformed=(async()=>new Response("private invalid JSON",{status:409})) as typeof fetch;
  await assert.rejects(()=>deliverTransactional(env,message,malformed),
    (e:unknown)=>e instanceof MailDeliveryError&&e.code==="retryable"&&!e.message.includes("private"));
});

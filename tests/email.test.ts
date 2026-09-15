import test from "node:test";
import assert from "node:assert/strict";
import { deliverTransactional, MailDeliveryError } from "../lib/email/delivery.ts";
const env={MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-secret",MAIL_FROM:"noreply@example.com",MAIL_REPLY_TO:"hello@example.com"};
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
    assert.equal(body.reply_to,"hello@example.com");
    assert.equal(body.from,"noreply@example.com");
    assert.equal(init?.redirect,"error");
    return Response.json({id:"provider-123"});
  }) as typeof fetch;
  assert.deepEqual(await deliverTransactional(env,message,transport),{status:"accepted",providerId:"provider-123"});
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

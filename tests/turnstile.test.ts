import test from "node:test";
import assert from "node:assert/strict";
import { turnstileCheck, turnstileSiteKey, TURNSTILE_VERIFY_URL } from "../lib/auth/turnstile.ts";

const answer=(body:object,status=200)=>async()=>new Response(JSON.stringify(body),{status});
const env={TURNSTILE_SITE:"0x4AAAAAAA-site_key",TURNSTILE_SECRET_KEY:"secret-value"};

test("without a site key there is no check; a malformed one is treated as none",()=>{
  assert.equal(turnstileCheck({},"origintrophy.com"),null);
  assert.equal(turnstileSiteKey({TURNSTILE_SITE:"bad key!"}),null);
  assert.equal(turnstileSiteKey(env),"0x4AAAAAAA-site_key");
});

test("a confirmed token for this host passes; everything else fails closed",async()=>{
  let sent:FormData|null=null;
  const ok=turnstileCheck(env,"origintrophy.com",async(url,init)=>{assert.equal(url,TURNSTILE_VERIFY_URL);sent=init.body as FormData;return new Response(JSON.stringify({success:true,hostname:"origintrophy.com"}));})!;
  assert.equal(await ok("token","203.0.113.5"),true);
  assert.equal(sent!.get("secret"),"secret-value");
  assert.equal(sent!.get("remoteip"),"203.0.113.5");
  assert.equal(await turnstileCheck(env,"origintrophy.com",answer({success:true,hostname:"evil.example"}))!("token",null),false,"another host");
  assert.equal(await turnstileCheck(env,"origintrophy.com",answer({success:false}))!("token",null),false);
  assert.equal(await turnstileCheck(env,"origintrophy.com",answer({},500))!("token",null),false,"provider error");
  assert.equal(await turnstileCheck(env,"origintrophy.com",async()=>{throw new Error("down");})!("token",null),false,"provider down");
  assert.equal(await ok("",null),false,"no token");
  assert.equal(await ok("x".repeat(5000),null),false,"oversized token");
  assert.equal(await turnstileCheck({TURNSTILE_SITE:env.TURNSTILE_SITE},"origintrophy.com",answer({success:true,hostname:"origintrophy.com"}))!("token",null),false,"no secret");
});

test("sign-up refuses before any account work when the human check fails",async()=>{
  const {readFileSync}=await import("node:fs");
  const source=readFileSync(new URL("../lib/auth/endpoints.ts",import.meta.url),"utf8");
  const check=source.indexOf("context.humanCheck"),signUp=source.indexOf("accounts.signUp(");
  assert.ok(check>0&&check<signUp,"the check runs before the account is created");
  assert.match(source,/authError\("human_check_failed",400\)/);
});

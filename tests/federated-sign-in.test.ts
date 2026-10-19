import { installDatabaseClock } from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { CsrfProtection } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { AccountService } from "../lib/auth/accounts.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { SessionService } from "../lib/auth/session.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { handleFederatedCallback, handleFederatedStart, BINDING_COOKIE } from "../lib/auth/federated-endpoints.ts";
import { base64url, clearJwksCache, offeredProviders, SPECS, type OidcEnvironment, type Provider } from "../lib/auth/oidc.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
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

const ORIGIN="https://origintrophy.com";
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(5));
const NOW=1_800_000_000_000;
const encode=(value:object)=>base64url(new TextEncoder().encode(JSON.stringify(value)));

// The providers' signing key, published as their JWKS.
const rsa=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]) as CryptoKeyPair;
const publicJwk={...await crypto.subtle.exportKey("jwk",rsa.publicKey),kid:"k1",alg:"RS256"};
const otherRsa=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]) as CryptoKeyPair;
// Apple's .p8 client-secret key.
const ec=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]) as CryptoKeyPair;
const pkcs8=new Uint8Array(await crypto.subtle.exportKey("pkcs8",ec.privateKey));
const PEM=`-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...pkcs8))}\n-----END PRIVATE KEY-----`;

const ENV:OidcEnvironment={GOOGLE_CLIENT_ID:"google-client",GOOGLE_CLIENT_SECRET:"google-secret",
  APPLE_CLIENT_ID:"com.origintrophy.web",APPLE_TEAM_ID:"TEAM123456",APPLE_SIGNER_ID:"KEY1234567",APPLE_PRIVATE_KEY:PEM};

async function idToken(claims:Record<string,unknown>,key=rsa.privateKey,kid="k1") {
  const body=`${encode({alg:"RS256",kid})}.${encode(claims)}`;
  const signature=new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(body)));
  return `${body}.${base64url(signature)}`;
}

function setup() {
  clearJwksCache();
  const sql=migratedDatabase();const db=adapter(sql);
  const clock={value:NOW};
  const context:AuthContext={db,csrf:CSRF,limiter:new PersistentRateLimiter(db),appOrigin:ORIGIN,secureCookies:true,checkoutMode:"test" as const,
    iterations:MINIMUM_ITERATIONS,now:()=>clock.value};
  installDatabaseClock(sql,context.now);
  return {sql,db,context,clock};
}

/** Starts a sign-in and returns what the browser carries back: the state, the nonce sent and the binding cookie. */
async function start(context:AuthContext,provider:Provider) {
  const response=await handleFederatedStart(new Request(`${ORIGIN}/api/auth/oauth/${provider}/start`,{headers:{"cf-connecting-ip":"203.0.113.9"}}),context,ENV,provider);
  assert.equal(response.status,303);
  const location=new URL(response.headers.get("location")!);
  assert.equal(location.origin+location.pathname,SPECS[provider].authorize);
  const cookie=response.headers.getSetCookie().find(value=>value.startsWith(BINDING_COOKIE+"="))!;
  assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=None/);assert.match(cookie,/Secure/);
  return {state:location.searchParams.get("state")!,nonce:location.searchParams.get("nonce")!,
    binding:cookie.split(";")[0].slice(BINDING_COOKIE.length+1),location};
}

function provider(claims:Record<string,unknown>,tokenOverride?:string) {
  const seen:{body?:URLSearchParams}={};
  const fetcher=async(url:string,init?:RequestInit)=>{
    if(url===SPECS.google.token||url===SPECS.apple.token) {
      seen.body=init!.body as URLSearchParams;
      return new Response(JSON.stringify({id_token:tokenOverride??await idToken(claims)}));
    }
    if(url===SPECS.google.jwks||url===SPECS.apple.jwks)return new Response(JSON.stringify({keys:[publicJwk]}));
    throw new Error("unexpected "+url);
  };
  return {fetcher,seen};
}

const googleClaims=(nonce:string,extra:Record<string,unknown>={})=>({iss:"https://accounts.google.com",aud:"google-client",
  sub:"g-123",email:"Jana@Example.test",email_verified:true,nonce,exp:NOW/1000+600,iat:NOW/1000,...extra});

async function callback(context:AuthContext,p:Provider,input:{state:string;binding:string|null},fetcher:Parameters<typeof handleFederatedCallback>[4],method="GET") {
  const headers:Record<string,string>={};
  if(input.binding!==null)headers.cookie=`${BINDING_COOKIE}=${input.binding}`;
  const request=method==="GET"
    ?new Request(`${ORIGIN}/api/auth/oauth/${p}/callback?code=abc&state=${encodeURIComponent(input.state)}`,{headers})
    :new Request(`${ORIGIN}/api/auth/oauth/${p}/callback`,{method:"POST",headers:{...headers,"content-type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({code:"abc",state:input.state})});
  return handleFederatedCallback(request,context,ENV,p,fetcher);
}

test("only fully configured providers are offered",()=>{
  assert.deepEqual(offeredProviders(ENV),["google","apple"]);
  assert.deepEqual(offeredProviders({GOOGLE_CLIENT_ID:"x"}),[]);
  assert.deepEqual(offeredProviders({...ENV,APPLE_PRIVATE_KEY:undefined}),["google"]);
});

test("a first Google sign-in creates a verified account and opens a session; the next one opens the same account",async()=>{
  const {sql,context}=setup();
  const first=await start(context,"google");
  assert.ok(first.location.searchParams.get("code_challenge"),"PKCE on Google");
  const {fetcher,seen}=provider(googleClaims(first.nonce));
  const response=await callback(context,"google",first,fetcher);
  assert.equal(response.status,303);
  assert.equal(response.headers.get("location"),"/account");
  assert.ok(response.headers.getSetCookie().some(value=>value.startsWith("ot_session=")));
  assert.ok(seen.body!.get("code_verifier"),"the verifier goes with the code");
  const account=sql.prepare("SELECT id,email,email_verified_at AS verified FROM accounts").get() as {id:string;email:string;verified:number};
  assert.equal(account.email,"jana@example.test");
  assert.equal(account.verified,NOW);
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM account_credentials").get() as {n:number}).n,0,"no password");
  const again=await start(context,"google");
  const second=await callback(context,"google",again,provider(googleClaims(again.nonce)).fetcher);
  assert.equal(second.headers.get("location"),"/account");
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM accounts").get() as {n:number}).n,1);
});

test("an existing verified password account is linked and keeps its password",async()=>{
  const {sql,db,context}=setup();
  const accounts=new AccountService(db,MINIMUM_ITERATIONS);
  await accounts.signUp({email:"jana@example.test",password:"correct horse battery staple"},NOW-1000);
  sql.prepare("UPDATE accounts SET email_verified_at=?").run(NOW-500);
  const s=await start(context,"google");
  const response=await callback(context,"google",s,provider(googleClaims(s.nonce)).fetcher);
  assert.equal(response.headers.get("location"),"/account");
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM account_credentials").get() as {n:number}).n,1);
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM account_identities").get() as {n:number}).n,1);
});

test("an unverified account with the same address loses its password and sessions when linked (pre-hijack)",async()=>{
  const {sql,db,context}=setup();
  const accounts=new AccountService(db,MINIMUM_ITERATIONS);
  await accounts.signUp({email:"jana@example.test",password:"attacker chose this one"},NOW-1000);
  const id=(sql.prepare("SELECT id FROM accounts").get() as {id:string}).id;
  await new SessionService(db).create(id,NOW-900);
  const s=await start(context,"google");
  await callback(context,"google",s,provider(googleClaims(s.nonce)).fetcher);
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM account_credentials").get() as {n:number}).n,0);
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL AND created_at<?").get(NOW) as {n:number}).n,0);
  assert.equal((sql.prepare("SELECT email_verified_at AS v FROM accounts").get() as {v:number}).v,NOW);
});

test("privileged accounts never sign in with a provider",async()=>{
  for(const grant of ["platform","reviewer","totp"]) {
    const {sql,db,context}=setup();
    await new AccountService(db,MINIMUM_ITERATIONS).signUp({email:"jana@example.test",password:"correct horse battery staple"},NOW-1000);
    const id=(sql.prepare("SELECT id FROM accounts").get() as {id:string}).id;
    if(grant==="reviewer")sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES (?,?,?)").run(id,"reviewer",NOW);
    if(grant==="platform"){sql.exec("DROP TRIGGER IF EXISTS accounts_platform_role_update");sql.prepare("UPDATE accounts SET platform_role='guest'").run();}
    if(grant==="totp")sql.prepare("UPDATE accounts SET totp_secret='x',totp_enrolled_at=?").run(NOW);
    const s=await start(context,"google");
    const response=await callback(context,"google",s,provider(googleClaims(s.nonce)).fetcher);
    assert.equal(response.headers.get("location"),"/sign-in?oauth=privileged",grant);
    assert.ok(!response.headers.getSetCookie().some(value=>value.startsWith("ot_session=")),grant);
  }
});

test("a state is single-use, bound to the browser and short-lived",async()=>{
  const {context,clock}=setup();
  const s=await start(context,"google");
  const {fetcher}=provider(googleClaims(s.nonce));
  assert.equal((await callback(context,"google",{...s,binding:"someone-else"},fetcher)).headers.get("location"),"/sign-in?oauth=failed","other browser");
  const t=await start(context,"google");
  assert.equal((await callback(context,"google",{...t,binding:null},fetcher)).headers.get("location"),"/sign-in?oauth=failed","no cookie");
  const u=await start(context,"google");
  const ok=provider(googleClaims(u.nonce)).fetcher;
  assert.equal((await callback(context,"google",u,ok)).headers.get("location"),"/account");
  assert.equal((await callback(context,"google",u,ok)).headers.get("location"),"/sign-in?oauth=failed","replayed");
  const v=await start(context,"google");
  clock.value+=11*60*1000;
  assert.equal((await callback(context,"google",v,provider(googleClaims(v.nonce)).fetcher)).headers.get("location"),"/sign-in?oauth=failed","expired");
});

test("every ID-token check fails closed",async()=>{
  const cases:[string,(nonce:string)=>Promise<string>][]=[
    ["wrong nonce",async()=>idToken(googleClaims("other"))],
    ["wrong audience",async nonce=>idToken(googleClaims(nonce,{aud:"someone-else"}))],
    ["wrong issuer",async nonce=>idToken(googleClaims(nonce,{iss:"https://evil.example"}))],
    ["expired",async nonce=>idToken(googleClaims(nonce,{exp:NOW/1000-3600}))],
    ["unverified email",async nonce=>idToken(googleClaims(nonce,{email_verified:false}))],
    ["no email",async nonce=>idToken(googleClaims(nonce,{email:undefined}))],
    ["foreign signature",async nonce=>idToken(googleClaims(nonce),otherRsa.privateKey)],
    ["unknown key",async nonce=>idToken(googleClaims(nonce),rsa.privateKey,"k9")],
    ["not a JWT",async()=>"nonsense"],
  ];
  for(const [name,make] of cases) {
    const {sql,context}=setup();
    const s=await start(context,"google");
    const response=await callback(context,"google",s,provider({},await make(s.nonce)).fetcher);
    assert.equal(response.headers.get("location"),"/sign-in?oauth=failed",name);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM accounts").get() as {n:number}).n,0,name);
  }
});

test("Apple returns with a form POST and signs in with a signed client secret",async()=>{
  const {sql,context}=setup();
  const s=await start(context,"apple");
  assert.equal(s.location.searchParams.get("response_mode"),"form_post");
  const {fetcher,seen}=provider({iss:"https://appleid.apple.com",aud:"com.origintrophy.web",sub:"a-1",
    email:"x1@privaterelay.appleid.com",email_verified:"true",nonce:s.nonce,exp:NOW/1000+600,iat:NOW/1000});
  const response=await callback(context,"apple",s,fetcher,"POST");
  assert.equal(response.headers.get("location"),"/account");
  const secret=seen.body!.get("client_secret")!;
  const [header,payload,signature]=secret.split(".");
  const decode=(part:string)=>JSON.parse(Buffer.from(part,"base64url").toString());
  assert.deepEqual(decode(header),{alg:"ES256",kid:"KEY1234567"});
  assert.equal(decode(payload).sub,"com.origintrophy.web");
  assert.ok(await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},ec.publicKey,Buffer.from(signature,"base64url"),new TextEncoder().encode(`${header}.${payload}`)));
  assert.equal((sql.prepare("SELECT provider FROM account_identities").get() as {provider:string}).provider,"apple");
});

test("an unconfigured or unknown provider sends the person back without starting anything",async()=>{
  const {context}=setup();
  const response=await handleFederatedStart(new Request(`${ORIGIN}/api/auth/oauth/facebook/start`),context,ENV,"facebook");
  assert.equal(response.headers.get("location"),"/sign-in?oauth=unavailable");
  const none=await handleFederatedStart(new Request(`${ORIGIN}/api/auth/oauth/google/start`),context,{},"google");
  assert.equal(none.headers.get("location"),"/sign-in?oauth=unavailable");
});

// ---- Review follow-ups (independent review of PR #149) ----
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));
const count=(sql:DatabaseSync,query:string,...args:SQLInputValue[])=>(sql.prepare(query).get(...args) as {n:number}).n;

async function googleOnlyAccount() {
  const env=setup();
  const s=await start(env.context,"google");
  await callback(env.context,"google",s,provider(googleClaims(s.nonce)).fetcher);
  return {...env,id:(env.sql.prepare("SELECT id FROM accounts").get() as {id:string}).id};
}

test("an account opened with Google can set a password through a reset, then sign in with it",async()=>{
  const {sql,db,id}=await googleOnlyAccount();
  const accounts=new AccountService(db,MINIMUM_ITERATIONS);
  const requestId="reset-request-0001";
  assert.deepEqual(await accounts.preparePasswordResetFulfilment({kind:"password_reset_request",requestId,
    email:"jana@example.test",requestedAt:NOW},NOW,PROTECTOR),{status:"prepared"});
  const row=sql.prepare(`SELECT envelope_ciphertext AS ciphertext,envelope_nonce AS nonce,envelope_key_id AS keyId,
    envelope_version AS version FROM auth_mail_outbox WHERE request_id=?`).get(requestId) as Record<string,unknown>;
  const opened=await PROTECTOR.open({version:String(row.version),keyId:String(row.keyId),nonce:String(row.nonce),ciphertext:String(row.ciphertext)},requestId);
  const token=(JSON.parse(opened!) as {token:string}).token;
  assert.deepEqual(await accounts.completePasswordReset(token,"a brand new long password",NOW+1000),{status:"reset"});
  assert.equal(count(sql,"SELECT COUNT(*) AS n FROM account_credentials WHERE account_id=?",id),1);
  const signedIn=await accounts.signIn({email:"jana@example.test",password:"a brand new long password"},NOW+2000);
  assert.equal(signedIn.status,"authenticated");
});

test("an unverified, passwordless address gets no reset link",async()=>{
  const {sql,db}=setup();
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at) VALUES ('acc-x','google','g-x','nobody@example.test',?)").run(NOW);
  const accounts=new AccountService(db,MINIMUM_ITERATIONS);
  assert.deepEqual(await accounts.preparePasswordResetFulfilment({kind:"password_reset_request",requestId:"reset-request-0002",
    email:"nobody@example.test",requestedAt:NOW},NOW,PROTECTOR),{status:"discarded"});
});

test("disabled or inactive accounts are refused and audited, and nothing is deleted",async()=>{
  for(const state of ["disabled","deactivated"]) {
    const {sql,db,context}=setup();
    await new AccountService(db,MINIMUM_ITERATIONS).signUp({email:"jana@example.test",password:"correct horse battery staple"},NOW-1000);
    if(state==="disabled")sql.prepare("UPDATE accounts SET disabled_at=?").run(NOW-10);
    else sql.prepare("UPDATE accounts SET lifecycle_state='self_deactivated',disabled_at=?").run(NOW-10);
    const s=await start(context,"google");
    const response=await callback(context,"google",s,provider(googleClaims(s.nonce)).fetcher);
    assert.equal(response.headers.get("location"),"/sign-in?oauth=unavailable",state);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM account_credentials"),1,state);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM account_identities"),0,state);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM audit_events WHERE action='account.signin_rejected'"),1,state);
  }
});

test("a role granted after linking stops provider sign-in; the subject wins over a changed email",async()=>{
  const {sql,context,id}=await googleOnlyAccount();
  const s=await start(context,"google");
  const moved=await callback(context,"google",s,provider(googleClaims(s.nonce,{email:"jana.new@example.test"})).fetcher);
  assert.equal(moved.headers.get("location"),"/account","same subject, new address: same account");
  assert.equal(count(sql,"SELECT COUNT(*) AS n FROM accounts"),1);
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES (?,?,?)").run(id,"reviewer",NOW);
  const t=await start(context,"google");
  const refused=await callback(context,"google",t,provider(googleClaims(t.nonce)).fetcher);
  assert.equal(refused.headers.get("location"),"/sign-in?oauth=unavailable");
  assert.ok(!refused.headers.getSetCookie().some(value=>value.startsWith("ot_session=")));
});

test("a refused privileged address keeps its password and links nothing",async()=>{
  const {sql,db,context}=setup();
  await new AccountService(db,MINIMUM_ITERATIONS).signUp({email:"jana@example.test",password:"correct horse battery staple"},NOW-1000);
  sql.prepare("UPDATE accounts SET totp_secret='x',totp_enrolled_at=?").run(NOW);
  const s=await start(context,"google");
  await callback(context,"google",s,provider(googleClaims(s.nonce)).fetcher);
  assert.equal(count(sql,"SELECT COUNT(*) AS n FROM account_credentials"),1);
  assert.equal(count(sql,"SELECT COUNT(*) AS n FROM account_identities"),0);
});

test("callback edge cases fail neutrally: provider error, wrong content type, oversized body",async()=>{
  const {context}=setup();
  const s=await start(context,"google");
  const error=await handleFederatedCallback(new Request(`${ORIGIN}/api/auth/oauth/google/callback?error=access_denied&state=${s.state}`,
    {headers:{cookie:`${BINDING_COOKIE}=${s.binding}`}}),context,ENV,"google",provider(googleClaims(s.nonce)).fetcher);
  assert.equal(error.headers.get("location"),"/sign-in?oauth=failed");
  const a=await start(context,"apple");
  const wrongType=await handleFederatedCallback(new Request(`${ORIGIN}/api/auth/oauth/apple/callback`,{method:"POST",
    headers:{cookie:`${BINDING_COOKIE}=${a.binding}`,"content-type":"application/json"},body:"{}"}),context,ENV,"apple");
  assert.equal(wrongType.headers.get("location"),"/sign-in?oauth=failed");
  const big=await handleFederatedCallback(new Request(`${ORIGIN}/api/auth/oauth/apple/callback`,{method:"POST",
    headers:{cookie:`${BINDING_COOKIE}=${a.binding}`,"content-type":"application/x-www-form-urlencoded","content-length":"99999"},
    body:"x=".padEnd(99999,"y")}),context,ENV,"apple");
  assert.equal(big.headers.get("location"),"/sign-in?oauth=failed");
});

test("ID-token claims: array audience accepted; a string-false email and a future iat refused; a rotated key is fetched",async()=>{
  {
    const {context}=setup();
    const s=await start(context,"google");
    const ok=await callback(context,"google",s,provider(googleClaims(s.nonce,{aud:["other","google-client"]})).fetcher);
    assert.equal(ok.headers.get("location"),"/account");
  }
  for(const extra of [{email_verified:"false"},{iat:NOW/1000+3600}]) {
    const {context}=setup();
    const s=await start(context,"google");
    assert.equal((await callback(context,"google",s,provider(googleClaims(s.nonce,extra)).fetcher)).headers.get("location"),"/sign-in?oauth=failed");
  }
  // The cache holds k1 only; a token signed with a newly published k2 triggers one refetch.
  const {context}=setup();
  const warm=await start(context,"google");
  await callback(context,"google",warm,provider(googleClaims(warm.nonce)).fetcher);
  const rotatedJwk={...await crypto.subtle.exportKey("jwk",otherRsa.publicKey),kid:"k2",alg:"RS256"};
  const s=await start(context,"google");
  const token=await idToken(googleClaims(s.nonce),otherRsa.privateKey,"k2");
  const fetcher=async(url:string)=>url===SPECS.google.token?new Response(JSON.stringify({id_token:token}))
    :new Response(JSON.stringify({keys:[publicJwk,rotatedJwk]}));
  assert.equal((await callback(context,"google",s,fetcher)).headers.get("location"),"/account");
});

test("a malformed Apple key: Apple is not offered, and a callback fails neutrally instead of crashing",async()=>{
  const broken={...ENV,APPLE_PRIVATE_KEY:"-----BEGIN PRIVATE KEY-----\nnot-a-key\n-----END PRIVATE KEY-----"};
  assert.deepEqual(offeredProviders(broken),["google"]);
  const {context}=setup();
  const s=await start(context,"apple");
  const garbage={...ENV,APPLE_PRIVATE_KEY:"-----BEGIN PRIVATE KEY-----\n"+"A".repeat(200)+"\n-----END PRIVATE KEY-----"};
  const response=await handleFederatedCallback(new Request(`${ORIGIN}/api/auth/oauth/apple/callback`,{method:"POST",
    headers:{cookie:`${BINDING_COOKIE}=${s.binding}`,"content-type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({code:"abc",state:s.state})}),context,garbage,"apple",provider({}).fetcher);
  assert.equal(response.status,303);
  assert.equal(response.headers.get("location"),"/sign-in?oauth=failed");
  assert.match(response.headers.getSetCookie().join("\n"),new RegExp(`${BINDING_COOKIE}=;.*Max-Age=0`));
});

test("a sign-in replaces and revokes the session this browser already had",async()=>{
  const {sql,db,context,id}=await googleOnlyAccount();
  const old=await new SessionService(db).create(id,NOW);
  const s=await start(context,"google");
  await handleFederatedCallback(new Request(`${ORIGIN}/api/auth/oauth/google/callback?code=abc&state=${s.state}`,
    {headers:{cookie:`${BINDING_COOKIE}=${s.binding}; ot_session=${old.token}`}}),context,ENV,"google",provider(googleClaims(s.nonce)).fetcher);
  assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_sessions WHERE id=? AND revoked_at IS NOT NULL",old.sessionId),1);
});

test("completing a password reset verifies a never-verified address and ends every older session",async()=>{
  const {sql,db}=setup();
  const accounts=new AccountService(db,MINIMUM_ITERATIONS);
  await accounts.signUp({email:"jana@example.test",password:"someone else chose this"},NOW-1000);
  const id=(sql.prepare("SELECT id FROM accounts").get() as {id:string}).id;
  await new SessionService(db).create(id,NOW-900);
  const requestId="reset-request-0003";
  assert.deepEqual(await accounts.preparePasswordResetFulfilment({kind:"password_reset_request",requestId,
    email:"jana@example.test",requestedAt:NOW},NOW,PROTECTOR),{status:"prepared"});
  const row=sql.prepare(`SELECT envelope_ciphertext AS ciphertext,envelope_nonce AS nonce,envelope_key_id AS keyId,
    envelope_version AS version FROM auth_mail_outbox WHERE request_id=?`).get(requestId) as Record<string,unknown>;
  const opened=await PROTECTOR.open({version:String(row.version),keyId:String(row.keyId),nonce:String(row.nonce),ciphertext:String(row.ciphertext)},requestId);
  assert.deepEqual(await accounts.completePasswordReset((JSON.parse(opened!) as {token:string}).token,"the owner's own password",NOW+1000),{status:"reset"});
  assert.equal(count(sql,"SELECT COUNT(*) AS n FROM accounts WHERE email_verified_at=?",NOW+1000),1);
  assert.equal(count(sql,"SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL"),0);
  assert.equal((await accounts.signIn({email:"jana@example.test",password:"someone else chose this"},NOW+2000)).status,"rejected");
});

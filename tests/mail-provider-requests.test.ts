import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { AccountService, PermanentMailRejection } from "../lib/auth/accounts.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { SqlMailRequestStore, MailRequestError, MAX_PROVIDER_REPLAY_AGE_MS } from "../lib/email/provider-requests.ts";
import { createAuthMailSender } from "../lib/email/auth-mail-sender.ts";
import { renderMail } from "../lib/email/templates.ts";
import { renderMail as legacyMail } from "../lib/email/legacy-v1/templates.ts";
import { deliverTransactional, prepareProviderRequest, MailDeliveryError } from "../lib/email/delivery.ts";
import { mailDatabase } from "./helpers/mail-requests.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

const protector=await AesGcmSecretProtector.fromRawKey("replay-test",new Uint8Array(32).fill(9));
const env={APP_ENV:"production",APP_BASE_URL:"https://origintrophy.com",COMPANY_EMAIL_READY:"true",
  MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"never-persist-api-secret"};
const EMAIL="member@example.org",PASSWORD="correct horse battery staple";
const KEY="password_reset:reset-request-000001";
const token="abc_DEF-123.xyz_789";
function setup(legacy=false) {
  const sql=new DatabaseSync(":memory:");
  // Historical fixture epochs use an explicit SQL clock. Native-clock handoff tests do not.
  installDatabaseClock(sql,()=>1000);sql.exec("PRAGMA foreign_keys=ON");
  for(const name of readdirSync("drizzle").filter(n=>n.endsWith(".sql")).sort())
    if(!legacy||name!=="0027_mail_provider_requests.sql")sql.exec(readFileSync("drizzle/"+name,"utf8"));
  const db=mailDatabase(sql);
  return {sql,db,requests:new SqlMailRequestStore(db,protector,()=>1000)};
}
function candidate(text="first",version="password_reset.v2") {
  return prepareProviderRequest(env,{to:EMAIL,subject:"Reset",text,html:"<p>Reset</p>",idempotencyKey:KEY},version);
}
/** Acceptance survives a lost reply, but a different body under that key is rejected. */
function uncertainProvider() {
  const accepted=new Map<string,string>(),bodies:string[]=[],keys:string[]=[];
  const transport=(async(_url:unknown,init?:RequestInit)=>{
    const key=new Headers(init?.headers).get("Idempotency-Key")??"",body=String(init?.body);
    keys.push(key);bodies.push(body);
    if(!accepted.has(key)) {accepted.set(key,body);throw new TypeError("simulated lost response");}
    if(accepted.get(key)!==body)return Response.json({name:"invalid_idempotent_request"},{status:409});
    return Response.json({id:"re_original"});
  }) as typeof fetch;
  return {transport,accepted,bodies,keys};
}

test("a new worker/deployment reuses the original encrypted complete request without rerendering",async()=>{
  const {sql,db,requests}=setup();
  try {
    const first=await requests.resolve(KEY,"password_reset",EMAIL,()=>candidate("first "+token));
    const again=await new SqlMailRequestStore(db,protector,()=>2500).resolve(KEY,"password_reset",EMAIL,
      ()=>{throw new Error("must not rerender");});
    assert.ok(first.body===again.body);
    assert.equal(again.templateVersion,"password_reset.v2");
    const rows=JSON.stringify(sql.prepare("SELECT * FROM mail_provider_requests").all());
    for(const secret of [token,EMAIL,env.RESEND_API_KEY,"first"])
      assert.ok(!rows.includes(secret),"snapshot rows contain no plaintext secret");
    assert.throws(()=>sql.prepare("UPDATE mail_provider_requests SET envelope_ciphertext='replace'").run(),
      /immutable/);
  } finally {sql.close();}
});

test("concurrent preparation converges on one committed encrypted payload",async()=>{
  const {sql,db}=setup();
  try {
    const [left,right]=await Promise.all([
      new SqlMailRequestStore(db,protector,()=>2500).resolve(KEY,"password_reset",EMAIL,()=>candidate("left")),
      new SqlMailRequestStore(db,protector,()=>2500).resolve(KEY,"password_reset",EMAIL,()=>candidate("right")),
    ]);
    assert.ok(left.body===right.body,"both workers must send the same winner");
    assert.equal(sql.prepare("SELECT count(*) AS n FROM mail_provider_requests").get()!.n,1);
  } finally {sql.close();}
});

test("recipient and purpose mismatches fail closed without replacing another request",async()=>{
  const {sql,requests}=setup();
  try {
    const first=await requests.resolve(KEY,"password_reset",EMAIL,()=>candidate());
    for(const [purpose,email] of [["password_reset","other@example.org"],["email_verification",EMAIL]])
      await assert.rejects(requests.resolve(KEY,purpose,email,()=>candidate()),
        (e:unknown)=>e instanceof MailRequestError&&!e.message.includes(EMAIL));
    assert.ok((await requests.resolve(KEY,"password_reset",EMAIL,()=>candidate("wrong"))).body===first.body);
  } finally {sql.close();}
});

test("snapshot/database/encryption failures are redacted and never fall back to an unpinned send",async()=>{
  const {sql,db,requests}=setup();
  try {
    const broken:Database={...db,prepare(){throw Error("SQL with "+token+" "+EMAIL);}};
    await assert.rejects(new SqlMailRequestStore(broken,protector).resolve(KEY,"password_reset",EMAIL,()=>candidate()),
      (e:unknown)=>e instanceof MailRequestError&&e.code==="unknown"&&!e.message.includes(token)&&!e.message.includes(EMAIL));
    await requests.resolve(KEY,"password_reset",EMAIL,()=>candidate());
    const wrongKey=await AesGcmSecretProtector.fromRawKey("wrong-key",new Uint8Array(32).fill(4));
    await assert.rejects(new SqlMailRequestStore(db,wrongKey,()=>2500).resolve(KEY,"password_reset",EMAIL,
      ()=>{throw Error("must not rerender");}),(e:unknown)=>e instanceof MailRequestError&&e.code==="configuration");
    let sent=0;
    const transport=(async()=>{sent++;return Response.json({id:"re_1"});}) as typeof fetch;
    await assert.rejects(createAuthMailSender(env,{requests:new SqlMailRequestStore(db,wrongKey,()=>2500),transport})
      .send({purpose:"password_reset",deliveryKey:KEY,email:EMAIL,token,expiresAt:100_000}));
    assert.equal(sent,0);
  } finally {sql.close();}
});

test("missing durable storage is a configuration error, never an implicit volatile fallback",async()=>{
  let sent=0;
  const transport=(async()=>{sent++;return Response.json({id:"re_1"});}) as typeof fetch;
  await assert.rejects(createAuthMailSender(env,{transport})
    .send({purpose:"password_reset",deliveryKey:KEY,email:EMAIL,token,expiresAt:100_000}),
    (e:unknown)=>e instanceof MailDeliveryError&&e.code==="configuration");
  assert.equal(sent,0);
});

test("auth outbox recovers an accepted but unacknowledged v2 mail across worker/config/locale changes",async()=>{
  const {sql,db,requests}=setup();
  try {
    const accounts=new AccountService(db,MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD,locale:"cs"},1000,"account-1");
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:"reset-request-000001",email:EMAIL,requestedAt:2000},2000,protector);
    const provider=uncertainProvider();
    assert.equal((await accounts.deliverPendingAuthMail(2100,protector,
      createAuthMailSender(env,{requests,transport:provider.transport,locale:"cs"}))).failed,1);
    const changed={...env,MAIL_FROM_NAME:"Updated house",MAIL_REPLY_TO:"billing@origintrophy.com"};
    sql.prepare("UPDATE accounts SET preferred_locale='en' WHERE id='account-1'").run();
    const next=new AccountService(db,MINIMUM_ITERATIONS);
    assert.equal((await next.deliverPendingAuthMail(2200,protector,
      createAuthMailSender(changed,{requests:new SqlMailRequestStore(db,protector,()=>2500),
        transport:provider.transport,locale:"en"}))).delivered,1);
    assert.equal(provider.accepted.size,1);
    assert.deepEqual(provider.keys,[KEY,KEY]);
    assert.ok(provider.bodies[0]===provider.bodies[1],"attachment/from/reply-to/locale must stay identical");
    assert.ok(JSON.parse(provider.bodies[1]).attachments.length===1);
    assert.match(JSON.parse(provider.bodies[1]).html,/lang="cs"/);
    assert.equal(sql.prepare("SELECT locale FROM auth_mail_outbox").get()!.locale,"cs");
    assert.equal(sql.prepare("SELECT template_version AS version FROM auth_mail_outbox").get()!.version,"password_reset.v2");
    assert.equal((await next.deliverPendingAuthMail(2300,protector,
      createAuthMailSender(env,{requests,transport:provider.transport}))).delivered,0);
  } finally {sql.close();}
});

test("migration backfills an uncertain v1 auth request even when no attempt was recorded",async()=>{
  const {sql,db}=setup(true);
  try {
    const accounts=new AccountService(db,MINIMUM_ITERATIONS);
    await accounts.signUp({email:EMAIL,password:PASSWORD},1000,"account-1");
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:"reset-request-000001",email:EMAIL,requestedAt:2000},2000,protector);
    const row=sql.prepare(`SELECT o.envelope_version AS version,o.envelope_key_id AS keyId,
      o.envelope_nonce AS nonce,o.envelope_ciphertext AS ciphertext FROM auth_mail_outbox o`).get() as {version:string;keyId:string;nonce:string;ciphertext:string};
    const payload=JSON.parse((await protector.open(row,"reset-request-000001"))!) as {token:string;expiresAt:number;email:string};
    const rendered=legacyMail("password_reset","en",
      {link:"https://origintrophy.com/reset-password?token="+encodeURIComponent(payload.token),expiresAt:payload.expiresAt});
    const provider=uncertainProvider();
    await assert.rejects(deliverTransactional(env,{to:EMAIL,subject:rendered.subject,text:rendered.text,
      html:rendered.html,idempotencyKey:KEY},provider.transport),MailDeliveryError);
    // Crash before either delivered/attempts is written.
    assert.equal(sql.prepare("SELECT attempts FROM auth_mail_outbox").get()!.attempts,0);
    sql.exec(readFileSync("drizzle/0027_mail_provider_requests.sql","utf8"));
    assert.equal(sql.prepare("SELECT renderer_version AS v FROM mail_provider_requests").get()!.v,"v1");
    const result=await accounts.deliverPendingAuthMail(2200,protector,
      createAuthMailSender(env,{requests:new SqlMailRequestStore(db,protector,()=>2500),transport:provider.transport}));
    assert.equal(result.delivered,1);
    assert.equal(provider.accepted.size,1);
    assert.ok(provider.bodies[0]===provider.bodies[1],"v1 bytes must be recovered");
    assert.equal(JSON.parse(provider.bodies[1]).attachments,undefined);
    assert.equal(sql.prepare("SELECT template_version AS v FROM auth_mail_outbox").get()!.v,"password_reset.v1");
    // Subsequent legitimate requests use v2, independently of legacy rows.
    await accounts.preparePasswordResetFulfilment(
      {kind:"password_reset_request",requestId:"reset-request-000002",email:EMAIL,requestedAt:2300},2300,protector);
    const ok=(async()=>Response.json({id:"re_new"})) as typeof fetch;
    assert.equal((await accounts.deliverPendingAuthMail(2400,protector,
      createAuthMailSender(env,{requests:new SqlMailRequestStore(db,protector,()=>2500),transport:ok}))).delivered,1);
    assert.equal(sql.prepare("SELECT template_version AS v FROM auth_mail_outbox WHERE request_id='reset-request-000002'").get()!.v,"password_reset.v2");
  } finally {sql.close();}
});

test("legacy-v1 rendering assets remain the exact frozen source, with only internal import relocation",()=>{
  const expected:Record<string,string>={"mail-locales.ts":"d08e21805b2e81cb3fd09f0438d30575dcde244dbaffd9f5ef5988d90d772fc8","template-catalog.ts":"7dcd0fae3816168277cd599a1f448db09669e582a472c8eea4d91f9ed10dcae6","launch-critical-locales.ts":"e1f5dc5deba451474c3595939b0c387a4ed8eb0d8906fefc7189d94a36c02959","templates.ts":"058a957a806f7f1df7e300afee62d1ea704165534e492977ba0b1992c75ba170","locales.ts":"fe56c5955c698417d0c1a95067dd505931492ae29d57ad615dbb64fa8f9045e0"};
  for(const [file,digest] of Object.entries(expected)) {
    const bytes=readFileSync("lib/email/legacy-v1/"+file,"utf8").replace(/\r\n/g,"\n");
    assert.equal(createHash("sha256").update(bytes).digest("hex"),digest,file);
  }
});

test("the encrypted request boundary supports a maximum-size Unicode payload without leaking it",async()=>{
  const {sql,requests}=setup();
  try {
    const large=prepareProviderRequest(env,{to:EMAIL,subject:"Reset",text:"界".repeat(39_000),
      html:"<p>"+"界".repeat(79_000)+"</p>",idempotencyKey:KEY},"password_reset.v2");
    const stored=await requests.resolve(KEY,"password_reset",EMAIL,()=>large);
    assert.ok(stored.body===large.body);
    assert.ok(!JSON.stringify(sql.prepare("SELECT * FROM mail_provider_requests").all()).includes("界"));
  } finally {sql.close();}
});

test("an insert failure prevents network I/O and never exposes SQL/token details",async()=>{
  const {sql,db}=setup();
  try {
    const broken:Database={...db,prepare(query) {
      const wrap=(statement:Statement):Statement=>({
        bind(...args:unknown[]) {return wrap(statement.bind(...args));},
        first<T>() {return statement.first<T>();},
        async all<T>() {
          if(query.includes("INSERT INTO mail_provider_requests"))throw Error("private SQL "+token+" "+EMAIL);
          return statement.all<T>();
        },
      });
      return wrap(db.prepare(query));
    }};
    let calls=0;
    const transport=(async()=>{calls++;return Response.json({id:"re_1"});}) as typeof fetch;
    await assert.rejects(createAuthMailSender(env,{
      requests:new SqlMailRequestStore(broken,protector),transport}).send(
      {purpose:"password_reset",deliveryKey:KEY,email:EMAIL,token,expiresAt:100_000}),
      (e:unknown)=>e instanceof MailDeliveryError&&e.code==="unknown"&&!e.message.includes(token)&&!e.message.includes(EMAIL));
    assert.equal(calls,0);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM mail_provider_requests").get()!.n,0);
  } finally {sql.close();}
});

test("an encrypted payload cannot be moved to another idempotency key",async()=>{
  const {sql,db,requests}=setup();
  try {
    await requests.resolve(KEY,"password_reset",EMAIL,()=>candidate(token));
    sql.prepare(`INSERT INTO mail_provider_requests
      SELECT 'password_reset:other-request-0001',purpose,renderer_version,envelope_version,envelope_key_id,
        envelope_nonce,envelope_ciphertext,created_at FROM mail_provider_requests WHERE delivery_key=?`).run(KEY);
    await assert.rejects(new SqlMailRequestStore(db,protector,()=>2500).resolve(
      "password_reset:other-request-0001","password_reset",EMAIL,()=>{throw Error("must not render");}),
      (e:unknown)=>e instanceof MailRequestError&&e.code==="configuration");
  } finally {sql.close();}
});

test("past the provider dedup deadline an uncertain request is refused instead of being sent again",async()=>{
  const {sql,db,requests}=setup();
  try {
    await requests.resolve(KEY,"password_reset",EMAIL,()=>candidate());
    let calls=0;
    const transport=(async()=>{calls++;return Response.json({id:"re_duplicate"});}) as typeof fetch;
    const expired=new SqlMailRequestStore(db,protector,()=>1000+MAX_PROVIDER_REPLAY_AGE_MS);
    await assert.rejects(createAuthMailSender(env,{requests:expired,transport}).send(
      {purpose:"password_reset",deliveryKey:KEY,email:EMAIL,token,expiresAt:100_000}),
      (e:unknown)=>e instanceof PermanentMailRejection);
    assert.equal(calls,0);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM mail_provider_requests").get()!.n,1);
  } finally {sql.close();}
});

test("mail disabled does not materialize a wire request or call the provider",async()=>{
  const {sql,requests}=setup();
  try {
    let calls=0;
    const transport=(async()=>{calls++;return Response.json({id:"re_1"});}) as typeof fetch;
    await assert.rejects(createAuthMailSender({...env,MAIL_ENABLED:"false"},{requests,transport})
      .send({purpose:"password_reset",deliveryKey:KEY,email:EMAIL,token,expiresAt:100_000}),MailDeliveryError);
    assert.equal(calls,0);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM mail_provider_requests").get()!.n,0);
  } finally {sql.close();}
});

test("a delayed canonical read cannot outlive the provider dedup window before network I/O",async()=>{
  const {sql,db}=setup();
  try {
    let clockCalls=0,networkCalls=0;
    const requests=new SqlMailRequestStore(db,protector,
      ()=>clockCalls++===0?1000:1000+MAX_PROVIDER_REPLAY_AGE_MS);
    const transport=(async()=>{networkCalls++;return Response.json({id:"re_late"});}) as typeof fetch;
    await assert.rejects(createAuthMailSender(env,{requests,transport}).send(
      {purpose:"password_reset",deliveryKey:KEY,email:EMAIL,token,expiresAt:100_000}),PermanentMailRejection);
    assert.equal(networkCalls,0);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM mail_provider_requests").get()!.n,1);
  } finally {sql.close();}
});

test("a v3 copy change cannot overwrite a pending sealed v2 provider body",async()=>{
  const {sql,db,requests}=setup();
  try {
    const id="application_changes_requested";
    const data={companyName:"Example Company",link:"https://origintrophy.com/join/business",notes:"Correct the company name."};
    const current=renderMail(id,"cs",data);
    const key=id+":copy-upgrade-0001";
    const previous=prepareProviderRequest(env,{to:EMAIL,subject:current.subject,
      text:current.text.replace("Upravit přihlášku:","Otevřít přihlášku:"),
      html:current.html.replace(">Upravit přihlášku</a>",">Otevřít přihlášku</a>"),idempotencyKey:key},id+".v2");
    await requests.resolve(key,id,EMAIL,()=>previous);
    const envelopeBefore=sql.prepare("SELECT * FROM mail_provider_requests WHERE delivery_key=?").get(key);
    const after=await new SqlMailRequestStore(db,protector,()=>2500).resolve(key,id,EMAIL,
      ()=>{throw new Error("Pending requests must not rerender new copy");});
    assert.deepEqual(after,previous);
    assert.deepEqual(sql.prepare("SELECT * FROM mail_provider_requests WHERE delivery_key=?").get(key),envelopeBefore);
    const freshKey=id+":copy-upgrade-0002";
    const fresh=await requests.resolve(freshKey,id,EMAIL,()=>prepareProviderRequest(env,
      {to:EMAIL,subject:current.subject,text:current.text,html:current.html,idempotencyKey:freshKey},current.templateVersion));
    assert.equal(fresh.templateVersion,id+".v3");
    assert.notEqual(fresh.body,previous.body);
    assert.match(JSON.parse(fresh.body).text,/Upravit přihlášku:/);
  } finally {sql.close();}
});

test("v4 locale coverage cannot overwrite a sealed v3 newsletter provider request",async()=>{
  const {sql,db,requests}=setup();
  try {
    const purpose="newsletter_welcome",key=purpose+":locale-upgrade-0001";
    const data={preferencesLink:"https://origintrophy.com/account?view=email"};
    const english=renderMail(purpose,"en",data);
    const previous=prepareProviderRequest(env,{to:EMAIL,subject:english.subject,text:english.text,
      html:english.html,idempotencyKey:key},purpose+".v3");
    await requests.resolve(key,purpose,EMAIL,()=>previous);
    const sealed=sql.prepare("SELECT * FROM mail_provider_requests WHERE delivery_key=?").get(key);
    const again=await new SqlMailRequestStore(db,protector,()=>2500).resolve(key,purpose,EMAIL,
      ()=>{throw new Error("A pending body must not rerender into another locale");});
    assert.deepEqual(again,previous);
    assert.deepEqual(sql.prepare("SELECT * FROM mail_provider_requests WHERE delivery_key=?").get(key),sealed);
    const freshKey=purpose+":locale-upgrade-0002",arabic=renderMail(purpose,"ar",data);
    const fresh=await requests.resolve(freshKey,purpose,EMAIL,()=>prepareProviderRequest(env,{
      to:EMAIL,subject:arabic.subject,text:arabic.text,html:arabic.html,idempotencyKey:freshKey},arabic.templateVersion));
    assert.equal(fresh.templateVersion,purpose+".v4");
    assert.equal(JSON.parse(fresh.body).subject,arabic.subject);
    assert.notEqual(fresh.body,previous.body);
  } finally {sql.close();}
});

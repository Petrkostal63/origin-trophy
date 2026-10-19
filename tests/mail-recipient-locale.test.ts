import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService, type EmailVerificationRequestIntent, type PasswordResetRequestIntent } from "../lib/auth/accounts.ts";
import { BusinessOnboardingService, type WorkEmailVerificationRequestIntent } from "../lib/business/onboarding.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { SESSION_COOKIE_NAME } from "../lib/auth/cookies.ts";
import { SessionService } from "../lib/auth/session.ts";
import { handleSignIn, handleSignUp } from "../lib/auth/endpoints.ts";
import { handleUpdatePreferredLocale } from "../lib/auth/locale-endpoint.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { locales } from "../lib/i18n/locales.ts";
import { mailDatabase } from "./helpers/mail-requests.ts";
import { installDatabaseClock } from "./helpers/database-clock.ts";
import { SqlMailRequestStore } from "../lib/email/provider-requests.ts";
import { createAuthMailSender } from "../lib/email/auth-mail-sender.ts";
import { createApplicationMailSender, projectApplicationMail, deliverPendingApplicationMail,
  APPLICATION_MAIL_FOR } from "../lib/email/application-mail.ts";
import { renderMail as legacyMail } from "../lib/email/legacy-v1/templates.ts";
import { authMailLink } from "../lib/email/auth-mail-sender.ts";

const NOW=1700000000000,ORIGIN="https://origintrophy.com",PASSWORD="correct horse battery staple",EMAIL="member@example.test";
const protector=await AesGcmSecretProtector.fromRawKey("locale-test",new Uint8Array(32).fill(6));
const csrf=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(5));
const env={APP_ENV:"test",APP_BASE_URL:ORIGIN,MAIL_ENABLED:"true",MAIL_PROVIDER:"capture"};
const migration="0028_mail_recipient_locale.sql";
function database(beforeLocale=false) {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())
    if(!beforeLocale||file!==migration)sql.exec(readFileSync("drizzle/"+file,"utf8"));
  return sql;
}
function application(sql:DatabaseSync) {
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at)
    VALUES('company','company','Acme','Acme Ltd','123','acme.test','CZ','Technology','Test',?)`).run(NOW);
  sql.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,attested_at,revision,updated_at)
    VALUES('application','company','actor','submitted',?,2,?)`).run(NOW,NOW);
}
function event(sql:DatabaseSync,id:string,to:string) {
  sql.prepare(`INSERT INTO audit_events(id,action,target_id,details_json,created_at)
    VALUES(?,'application.transition','application',?,?)`).run(id,JSON.stringify({to,notes:"Please correct the registered name."}),NOW);
}
function preferences(sql:DatabaseSync,id="actor") {return sql.prepare("SELECT preferred_locale FROM accounts WHERE id=?").get(id)?.preferred_locale;}
async function fixture() {
  const sql=database(),inner=mailDatabase(sql),clock={value:NOW};
  installDatabaseClock(sql,()=>clock.value);
  let before:undefined|(()=>void),match="";
  const queries=new WeakMap<Statement,string>();
  const wrap=(query:string,statement:Statement):Statement=>{
    const value:Statement={bind:(...values:unknown[])=>wrap(query,statement.bind(...values)),
      first:<T>()=>statement.first<T>(),all:<T>()=>statement.all<T>()};queries.set(value,query);return value;
  };
  const db:Database={prepare:query=>wrap(query,inner.prepare(query)),async batch<T>(statements:Statement[]) {
    if(before&&statements.some(s=>queries.get(s)?.includes(match))) {const action=before;before=undefined;action();}
    return inner.batch<T>(statements);
  }};
  const accounts=new AccountService(db,MINIMUM_ITERATIONS);
  await accounts.signUp({email:EMAIL,password:PASSWORD,locale:"cs"},NOW,"actor");
  const session=await new SessionService(db).create("actor",NOW-1000);
  const token=await csrf.issue(session.sessionId);
  const context:AuthContext={db,csrf,limiter:new PersistentRateLimiter(db),verificationScheduler:{schedule:async()=>{}},appOrigin:ORIGIN,
    secureCookies:true,checkoutMode:"test" as const,iterations:MINIMUM_ITERATIONS,now:()=>clock.value};
  function request(body:unknown,options:{method?:string;origin?:string;cookie?:string;csrf?:string}={}) {
    const method=options.method??"POST";
    return new Request(ORIGIN+"/api/account/locale",{method,headers:{origin:options.origin??ORIGIN,
      "content-type":"application/json",cookie:options.cookie??`${SESSION_COOKIE_NAME}=${session.token}; ${CSRF_COOKIE_NAME}=${token}`,
      [CSRF_HEADER_NAME]:options.csrf??token},body:method==="POST"?JSON.stringify(body):undefined});
  }
  return {sql,db,accounts,clock,context,session,request,interleave:(action:()=>void,query:string)=>{before=action;match=query;}};
}

test("signup resolves the site cookie/default/Accept-Language only for newly inserted accounts",async()=>{
  const s=await fixture();try {
    const anonymous=await csrf.issue("anonymous");
    const signup=async(email:string,cookie="",accepted="")=>handleSignUp(new Request(ORIGIN+"/api/auth/sign-up",{
      method:"POST",headers:{origin:ORIGIN,"content-type":"application/json",cookie:`${CSRF_COOKIE_NAME}=${anonymous}; ${cookie}`,
        [CSRF_HEADER_NAME]:anonymous,"accept-language":accepted},body:JSON.stringify({email,password:PASSWORD,locale:"ru"})}),s.context);
    assert.equal((await signup("new@example.test","ot-language=ja","de-DE")).status,202);
    assert.equal(s.sql.prepare("SELECT preferred_locale FROM accounts WHERE email='new@example.test'").get()?.preferred_locale,"ja");
    assert.equal((await signup("default@example.test")).status,202);
    assert.equal(s.sql.prepare("SELECT preferred_locale FROM accounts WHERE email='default@example.test'").get()?.preferred_locale,"en");
    assert.equal((await signup("header@example.test","ot-language=unsupported","fr-FR")).status,202);
    assert.equal(s.sql.prepare("SELECT preferred_locale FROM accounts WHERE email='header@example.test'").get()?.preferred_locale,"fr");
    assert.equal((await signup(EMAIL,"ot-language=de")).status,202);
    assert.equal(preferences(s.sql),"cs","neutral duplicate never changes the existing preference");
  }finally{s.sql.close();}
});

test("a losing simultaneous registration cannot overwrite the winner's language",async()=>{
  const s=await fixture();try {
    await Promise.all([
      s.accounts.signUp({email:"race@example.test",password:PASSWORD,locale:"ja"},NOW,"left"),
      s.accounts.signUp({email:"race@example.test",password:PASSWORD,locale:"de"},NOW,"right"),
    ]);
    const winner=s.sql.prepare("SELECT id,preferred_locale FROM accounts WHERE email='race@example.test'").get()!;
    assert.equal(winner.preferred_locale,winner.id==="left"?"ja":"de");
    assert.equal(s.sql.prepare("SELECT COUNT(*) AS n FROM accounts WHERE email='race@example.test'").get()?.n,1);
  }finally{s.sql.close();}
});

test("preference writes are authenticated, validated, rate limited, session-owned and failures are honest",async()=>{
  const s=await fixture();try {
    s.sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at) VALUES('other','test','other','other@example.test',?)").run(NOW);
    const forged=s.request({locale:"ja",accountId:"other"});forged.headers.set("x-user-id","other");
    assert.equal((await handleUpdatePreferredLocale(forged,s.context)).status,200);
    assert.equal(preferences(s.sql),"ja");assert.equal(preferences(s.sql,"other"),"en");
    for(const body of [{locale:"xx"},{locale:null},{locale:["de"]},{}])
      assert.equal((await handleUpdatePreferredLocale(s.request(body),s.context)).status,400);
    assert.equal((await handleUpdatePreferredLocale(s.request({locale:"de"},{origin:"https://evil.test"}),s.context)).status,403);
    assert.equal((await handleUpdatePreferredLocale(s.request({locale:"de"},{csrf:"invalid"}),s.context)).status,403);
    assert.equal((await handleUpdatePreferredLocale(s.request({locale:"de"},{method:"GET"}),s.context)).status,405);
    const anon=await csrf.issue("anonymous");
    assert.equal((await handleUpdatePreferredLocale(s.request({locale:"de"},{cookie:`${CSRF_COOKIE_NAME}=${anon}`,csrf:anon}),s.context)).status,401);
    const limited={...s.context,limiter:{consume:async()=>({allowed:false,remaining:0,retryAfterSeconds:60}),purgeExpired:async()=>0}};
    assert.equal((await handleUpdatePreferredLocale(s.request({locale:"de"}),limited)).status,429);
    const brokenRate={...s.context,limiter:{consume:async()=>{throw Error("private diagnostics");},purgeExpired:async()=>0}};
    assert.equal((await handleUpdatePreferredLocale(s.request({locale:"de"}),brokenRate)).status,503);
    s.sql.exec("CREATE TRIGGER fail_locale BEFORE UPDATE OF preferred_locale ON accounts BEGIN SELECT RAISE(ABORT,'private SQL'); END");
    const failed=await handleUpdatePreferredLocale(s.request({locale:"de"}),s.context);
    assert.equal(failed.status,503);assert.deepEqual(await failed.json(),{error:"locale_unavailable"});assert.equal(preferences(s.sql),"ja");
  }finally{s.sql.close();}
});

for(const race of ["guest","revoked","expired","disabled"] as const) {
  test(`locale update refuses ${race} both before the request and immediately before commit`,async()=>{
    for(const inFlight of [false,true]) {
      const s=await fixture();try {
        const revoke=()=>{
          if(race==="guest")s.sql.exec("UPDATE accounts SET platform_role='guest' WHERE id='actor'");
          if(race==="revoked")s.sql.prepare("UPDATE auth_sessions SET revoked_at=?,revoked_reason='signed_out' WHERE id=?").run(NOW,s.session.sessionId);
          if(race==="expired")s.sql.prepare("UPDATE auth_sessions SET expires_at=? WHERE id=?").run(NOW,s.session.sessionId);
          if(race==="disabled")s.sql.prepare("UPDATE accounts SET disabled_at=?,lifecycle_state='suspended' WHERE id='actor'").run(NOW);
        };
        if(inFlight)s.interleave(revoke,"UPDATE accounts SET preferred_locale");else revoke();
        assert.ok((await handleUpdatePreferredLocale(s.request({locale:"de"}),s.context)).status>=400);
        assert.equal(preferences(s.sql),"cs");assert.equal(s.sql.prepare("SELECT COUNT(*) AS n FROM mutation_authorization_guards").get()?.n,0);
        assert.equal(s.context.db,s.db);
      }finally{s.sql.close();}
    }
  });
}

test("an anonymous language choice reaches an existing account only after cryptographic sign-in and authenticated sync",async()=>{
  const s=await fixture();try {
    const anonymous=await csrf.issue("anonymous");
    const signIn=async(password:string)=>handleSignIn(new Request(ORIGIN+"/api/auth/sign-in",{method:"POST",
      headers:{origin:ORIGIN,"content-type":"application/json",cookie:`${CSRF_COOKIE_NAME}=${anonymous}; ot-language=ja`,[CSRF_HEADER_NAME]:anonymous},
      body:JSON.stringify({email:EMAIL,password})}),s.context);
    assert.equal((await signIn("wrong password")).status,401);assert.equal(preferences(s.sql),"cs");
    const response=await signIn(PASSWORD);assert.equal(response.status,200);assert.equal(preferences(s.sql),"cs");
    const jar=response.headers.getSetCookie().map(value=>value.split(";")[0]).join("; ");
    const rotated=jar.split("; ").find(value=>value.startsWith(CSRF_COOKIE_NAME+"="))!.slice(CSRF_COOKIE_NAME.length+1);
    assert.equal((await handleUpdatePreferredLocale(s.request({locale:"ja"},{cookie:jar,csrf:rotated}),s.context)).status,200);
    assert.equal(preferences(s.sql),"ja");
  }finally{s.sql.close();}
});

test("all 20 preferences snapshot at fulfilment/projection across verification, reset, work mail and all application events",async()=>{
  const s=await fixture();try {
    application(s.sql);
    const onboarding=new BusinessOnboardingService(s.db);
    assert.equal((await onboarding.save("actor",{legalName:"Acme Ltd",registrationNumber:"123",displayName:"Acme",
      domain:"acme.test",workEmail:"owner@acme.test",country:"CZ",sector:"Technology",summary:"",attested:true},null,NOW)).status,"saved");
    const requests=new SqlMailRequestStore(s.db,protector,()=>NOW);
    for(const [locale] of locales) {
      s.sql.prepare("UPDATE accounts SET preferred_locale=? WHERE id='actor'").run(locale);
      const verification:EmailVerificationRequestIntent[]=[],reset:PasswordResetRequestIntent[]=[],work:WorkEmailVerificationRequestIntent[]=[];
      await s.accounts.requestEmailVerification("actor",NOW,{schedule:async i=>{verification.push(i);}});
      await s.accounts.requestPasswordReset(EMAIL,NOW,{schedule:async i=>{reset.push(i);}});
      await onboarding.requestWorkEmailVerification("actor",NOW,{schedule:async i=>{work.push(i);}});
      assert.equal((await s.accounts.prepareEmailVerificationFulfilment(verification[0],NOW,protector)).status,"prepared");
      assert.equal((await s.accounts.preparePasswordResetFulfilment(reset[0],NOW,protector)).status,"prepared");
      assert.equal((await onboarding.prepareWorkEmailVerificationFulfilment(work[0],NOW,protector)).status,"prepared");
      for(const to of Object.keys(APPLICATION_MAIL_FOR))event(s.sql,locale+":"+to,to);
      assert.equal((await projectApplicationMail(s.db,NOW)).projected,4);
      s.sql.exec("UPDATE accounts SET preferred_locale='en' WHERE id='actor'");
      for(const intent of [...verification,...reset,...work]) {
        assert.equal(s.sql.prepare("SELECT locale FROM auth_mail_outbox WHERE request_id=?").get(intent.requestId)?.locale,locale);
      }
      const sent:string[]=[];
      assert.equal((await s.accounts.deliverPendingAuthMail(NOW,protector,createAuthMailSender(env,{requests,locale:"nl",capture:message=>{sent.push(message.html);}}))).delivered,3);
      assert.equal((await deliverPendingApplicationMail(s.db,NOW,createApplicationMailSender(env,{requests,locale:"nl",capture:message=>{sent.push(message.html);}}))).delivered,4);
      assert.equal(sent.length,7);
      for(const html of sent)assert.match(html,new RegExp('<html lang="'+locale+'"'));
      assert.equal((await s.accounts.preparePasswordResetFulfilment(reset[0],NOW,protector)).status,"already_processed");
      assert.equal((await projectApplicationMail(s.db,NOW)).projected,0);
    }
  }finally{s.sql.close();}
});

test("public reset scheduling still performs one queue call and no database lookup",async()=>{
  let calls=0;
  const forbidden:Database={prepare(){throw Error("request must never access DB");},async batch(){throw Error("request must never access DB");}};
  const accounts=new AccountService(forbidden,MINIMUM_ITERATIONS);
  assert.deepEqual(await accounts.requestPasswordReset(EMAIL,NOW,{schedule:async intent=>{calls++;assert.deepEqual(Object.keys(intent).sort(),["email","kind","requestId","requestedAt"]);}}),{status:"reset_requested"});
  assert.equal(calls,1);
});

test("lost-provider-response retries keep the snapshotted body despite preference and sender-option changes",async()=>{
  const s=await fixture();try {
    application(s.sql);event(s.sql,"retry-event","submitted");
    const resets:PasswordResetRequestIntent[]=[];
    await s.accounts.requestPasswordReset(EMAIL,NOW,{schedule:async i=>{resets.push(i);}});
    await s.accounts.preparePasswordResetFulfilment(resets[0],NOW,protector);
    await projectApplicationMail(s.db,NOW);
    const bodies=new Map<string,string[]>();
    const transport=(async(_url:unknown,init?:RequestInit)=>{
      const key=new Headers(init?.headers).get("Idempotency-Key")!,list=bodies.get(key)??[];list.push(String(init?.body));bodies.set(key,list);
      if(list.length===1)throw new TypeError("lost accepted response");
      assert.equal(list[1],list[0]);return Response.json({id:"accepted-original"});
    }) as typeof fetch;
    const wire={APP_ENV:"production",APP_BASE_URL:ORIGIN,COMPANY_EMAIL_READY:"true",MAIL_ENABLED:"true",MAIL_PROVIDER:"resend",RESEND_API_KEY:"test-only"};
    const options={requests:new SqlMailRequestStore(s.db,protector,()=>NOW),transport};
    assert.equal((await s.accounts.deliverPendingAuthMail(NOW,protector,createAuthMailSender(wire,options))).failed,1);
    assert.equal((await deliverPendingApplicationMail(s.db,NOW,createApplicationMailSender(wire,options))).failed,1);
    assert.equal((await handleUpdatePreferredLocale(s.request({locale:"ja"}),s.context)).status,200);
    const changed={...options,locale:"de",requests:new SqlMailRequestStore(s.db,protector,()=>NOW+1000)};
    assert.equal((await s.accounts.deliverPendingAuthMail(NOW+1000,protector,createAuthMailSender(wire,changed))).delivered,1);
    assert.equal((await deliverPendingApplicationMail(s.db,NOW+1000,createApplicationMailSender(wire,changed))).delivered,1);
    for(const list of bodies.values()){assert.equal(list.length,2);assert.match(JSON.parse(list[0]).html,/<html lang="cs"/);}
    assert.equal(bodies.size,2);
  }finally{s.sql.close();}
});

test("concurrent current senders with different locale candidates converge on the sealed winner",async()=>{
  const s=await fixture();try {
    const captured:string[]=[];
    await Promise.all(["ja","de"].map(locale=>createAuthMailSender(env,{requests:new SqlMailRequestStore(s.db,protector,()=>NOW),
      capture:message=>{captured.push(message.html);}}).send({purpose:"password_reset",deliveryKey:"password_reset:concurrent-locale",email:EMAIL,
        token:"abc_DEF-123.xyz_789",expiresAt:NOW+100000,locale})));
    assert.equal(captured.length,2);assert.equal(captured[0],captured[1]);
    assert.equal(s.sql.prepare("SELECT COUNT(*) AS n FROM mail_provider_requests").get()?.n,1);
  }finally{s.sql.close();}
});

test("fresh/upgraded migration constrains all preferences and snapshots without changing old wire requests",async()=>{
  const sql=database(true);try {
    const db=mailDatabase(sql);
    sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at) VALUES('actor','password',?,?,?)").run(EMAIL,EMAIL,NOW);
    application(sql);event(sql,"upgrade-event","submitted");
    const sealed=await protector.seal(JSON.stringify({token:"abc_DEF-123.xyz_789",email:EMAIL,expiresAt:NOW+100000}),"legacy-request");
    sql.prepare(`INSERT INTO auth_mail_outbox(id,request_id,purpose,account_id,token_id,recipient_email,delivery_key,
      envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,state,attempts,created_at,updated_at)
      VALUES('legacy-auth','legacy-request','password_reset','actor','legacy-token',?,'password_reset:legacy-request',?,?,?,?,'pending',0,?,?)`)
      .run(EMAIL,sealed.version,sealed.keyId,sealed.nonce,sealed.ciphertext,NOW,NOW);
    sql.prepare(`INSERT INTO application_mail_outbox(id,event_id,application_id,company_id,account_id,purpose,recipient_email,
      company_name,delivery_key,state,attempts,event_at,created_at,updated_at)
      VALUES('legacy-app','upgrade-event','application','company','actor','application_received',?,'Acme','application_mail:upgrade-event','pending',0,?,?,?)`)
      .run(EMAIL,NOW,NOW,NOW);
    const requests=new SqlMailRequestStore(db,protector,()=>NOW);
    await requests.resolve("existing-sealed","password_reset",EMAIL,()=>({body:JSON.stringify({to:[EMAIL],subject:"Keep",text:"Keep",html:"Keep"}),templateVersion:"password_reset.v2"}));
    const wire=sql.prepare("SELECT * FROM mail_provider_requests").all();
    sql.exec(readFileSync("drizzle/"+migration,"utf8"));
    assert.equal(preferences(sql),"en");
    for(const table of ["auth_mail_outbox","application_mail_outbox"]) {
      assert.equal(sql.prepare(`SELECT locale FROM ${table}`).get()?.locale,"en");
      assert.throws(()=>sql.prepare(`UPDATE ${table} SET locale='xx'`).run(),/CHECK/);
      assert.throws(()=>sql.prepare(`UPDATE ${table} SET locale=NULL`).run(),/NOT NULL/);
    }
    assert.throws(()=>sql.prepare("UPDATE accounts SET preferred_locale='xx'").run(),/CHECK/);
    assert.deepEqual(sql.prepare("SELECT * FROM mail_provider_requests").all(),wire);
    const checked=await requests.resolve("existing-sealed","password_reset",EMAIL,()=>{throw Error("must not render");});
    assert.equal(JSON.parse(checked.body).subject,"Keep");
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  }finally{sql.close();}
});

test("legacy v1 ignores new snapshot locale and retains the original sender locale",async()=>{
  const s=await fixture();try {
    for(const [purpose,key] of [["password_reset","password_reset:legacy-locale"],["application_received","application_mail:legacy-locale"]])
      s.sql.prepare("INSERT INTO mail_provider_requests(delivery_key,purpose,renderer_version,created_at) VALUES(?,?,'v1',?)").run(key,purpose,NOW);
    const sent:string[]=[];
    const options={requests:new SqlMailRequestStore(s.db,protector,()=>NOW),locale:"cs",capture:(message:{html:string})=>{sent.push(message.html);}};
    const token="abc_DEF-123.xyz_789";
    await createAuthMailSender(env,options).send({purpose:"password_reset",deliveryKey:"password_reset:legacy-locale",email:EMAIL,token,expiresAt:NOW+100000,locale:"ja"});
    await createApplicationMailSender(env,options).send({purpose:"application_received",deliveryKey:"application_mail:legacy-locale",email:EMAIL,companyName:"Acme",notes:null,locale:"ja"});
    assert.equal(sent[0],legacyMail("password_reset","cs",{link:authMailLink(env,"password_reset",token),expiresAt:NOW+100000}).html);
    assert.equal(sent[1],legacyMail("application_received","cs",{link:ORIGIN+"/join/business",companyName:"Acme"}).html);
  }finally{s.sql.close();}
});

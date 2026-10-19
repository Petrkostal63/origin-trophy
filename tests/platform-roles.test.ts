import {installDatabaseClock} from "./helpers/database-clock.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter } from "../lib/auth/rate-limit.ts";
import { SESSION_COOKIE_NAME } from "../lib/auth/cookies.ts";
import { MINIMUM_ITERATIONS, hashPassword } from "../lib/auth/password.ts";
import { handleCsrfToken, handleSignIn, handleSignOut, handlePasswordChange } from "../lib/auth/endpoints.ts";
import { handleSaveBusinessDraft } from "../lib/business/endpoints.ts";
import { canAdminister, canMutate, readPlatformRole, PLATFORM_ROLES,
  type PlatformRole } from "../lib/auth/roles.ts";
import { operationalAccountEmail, operationalAccountSql } from "../lib/auth/operational-account.ts";
import { readLoginIdentifier } from "../lib/auth/login-identifier.ts";
import { generateTotpSecret, totpCode, verifyTotp } from "../lib/auth/totp.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * Authorization for the three platform roles.
 *
 * `user` is everyone who signs up. `admin` reaches the administration surface.
 * `guest` may read the whole product and change none of it, so the founder, a
 * tester or a reviewer can walk the real product from a real session without
 * being able to touch data.
 *
 * The guest refusal is asserted through the real endpoints rather than against
 * the helper, because the guarantee is "every mutation refuses a guest", not
 * "this one function returns false". `guardMutation` is the single gate every
 * state-changing endpoint already passes through, which is why a mutation
 * written tomorrow is refused without anyone remembering to add a check.
 */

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
    try {const r=[];for(const s of statements)r.push(await s.all<T>());sql.exec("COMMIT");return r;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}

const ITERATIONS=MINIMUM_ITERATIONS;
const PASSWORD="correct horse battery staple";
const ORIGIN="https://origintrophy.com";
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));

function setup(clock={value:10_000}) {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const context:AuthContext={
    db,csrf:CSRF,limiter:new PersistentRateLimiter(db),
    resetScheduler:{schedule:async()=>{}},
    verificationScheduler:{schedule:async()=>{}},
    appOrigin:ORIGIN,secureCookies:true,checkoutMode:"test" as const,iterations:ITERATIONS,now:()=>clock.value,
    protector:PROTECTOR,
  };
  installDatabaseClock(sql,context.now);
  return {sql,db,context,clock,accounts:new AccountService(db,ITERATIONS,PROTECTOR)};
}

/** Writes one account straight in, so a role can exist without a bootstrap run. */
async function seed(sql:DatabaseSync,options:{id:string;role:string;username?:string;email?:string;
  totpSecret?:string;now?:number}) {
  const now=options.now??10_000;
  const email=options.email??`${options.id}@example.test`;
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,created_at,email_verified_at,platform_role,username)
    VALUES(?,'password',?,?,?,?,?,?)`).run(options.id,email,email,now,now,options.role,options.username??null);
  const credential=await hashPassword(PASSWORD,ITERATIONS);
  sql.prepare(`INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at)
    VALUES(?,?,?,?,?,?)`).run(options.id,credential.algorithm,credential.iterations,
    credential.salt,credential.hash,now);
  if(options.totpSecret) {
    const sealed=await PROTECTOR.seal(options.totpSecret,`totp:${options.id}`);
    sql.prepare("UPDATE accounts SET totp_secret=?,totp_enrolled_at=? WHERE id=?")
      .run(JSON.stringify(sealed),now,options.id);
  }
  return {email};
}

async function post(path:string,options:{body?:unknown;cookies?:Record<string,string>}={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json","origin":ORIGIN});
  const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
  if(cookieHeader)headers.set("cookie",cookieHeader);
  headers.set(CSRF_HEADER_NAME,cookies[CSRF_COOKIE_NAME]??"");
  return new Request(`${ORIGIN}${path}`,{method:"POST",headers,
    body:options.body===undefined?"{}":JSON.stringify(options.body)});
}

function setCookies(response:Response):Record<string,string> {
  const jar:Record<string,string>={};
  for(const value of response.headers.getSetCookie())
    { const [pair]=value.split(";"); const i=pair.indexOf("="); jar[pair.slice(0,i)]=pair.slice(i+1); }
  return jar;
}

/** Signs one seeded account in and returns its cookie jar. */
async function signedIn(context:AuthContext,identifier:string) {
  const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
  const row=await context.db.prepare("SELECT id,totp_secret AS sealed FROM accounts WHERE username=? OR email=?")
    .bind(identifier,identifier).first<{id:string;sealed:string|null}>();
  const secret=row?.sealed?await PROTECTOR.open(JSON.parse(row.sealed),"totp:"+row.id):null;
  const code=secret?await totpCode(secret,context.now()):undefined;
  const response=await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:identifier,password:PASSWORD,totpCode:code},cookies:anonymous}),context);
  assert.equal(response.status,200,`${identifier} must be able to sign in`);
  return {...anonymous,...setCookies(response)};
}

/** An anonymous jar, for the sign-in calls that are the thing under test. */
async function anonymousJar(context:AuthContext) {
  return setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
}

test("the three roles are exactly these, and anything else is read as the least privileged",()=>{
  assert.deepEqual([...PLATFORM_ROLES],["user","admin","guest"]);
  assert.equal(canMutate("user"),true);
  assert.equal(canMutate("admin"),true);
  assert.equal(canMutate("guest"),false);
  assert.equal(canAdminister("admin"),true);
  assert.equal(canAdminister("user"),false);
  assert.equal(canAdminister("guest"),false);
  // A row that somehow says something else is a plain user, never an admin and
  // never a crash.
  for(const value of ["superadmin","ADMIN","",null,undefined,7,{}])
    assert.equal(readPlatformRole(value),"user",String(value));
});

test("a guest is refused at every mutation, and a user and an admin are not",async()=>{
  const {sql,context}=setup();
  await seed(sql,{id:"user-1",role:"user"});
  await seed(sql,{id:"admin-1",role:"admin",username:"admin-origin",totpSecret:generateTotpSecret()});
  await seed(sql,{id:"guest-1",role:"guest",username:"guest"});

  const guest=await signedIn(context,"guest");
  const user=await signedIn(context,"user-1@example.test");
  const admin=await signedIn(context,"admin-origin");

  // One mutation from the auth surface and one from the business surface, so the
  // refusal is shown to come from the shared gate rather than from one handler.
  const mutations:[string,(request:Request)=>Promise<Response>][]=[
    ["/api/auth/password/change",request=>handlePasswordChange(request,context)],
    ["/api/business/application",request=>handleSaveBusinessDraft(request,context)],
  ];
  for(const [path,handler] of mutations) {
    const refused=await handler(await post(path,{cookies:guest,
      body:{currentPassword:PASSWORD,newPassword:"a completely different one"}}));
    assert.equal(refused.status,403,`${path} must refuse a guest`);
    assert.equal((await refused.json() as {error:string}).error,"read_only_role",path);
    // The same request from a user and an admin gets past the role gate. It may
    // still fail on its own rules - that is the endpoint's business - but it is
    // never refused as read-only.
    for(const [who,jar] of [["user",user],["admin",admin]] as const) {
      const response=await handler(await post(path,{cookies:jar,
        body:{currentPassword:PASSWORD,newPassword:"a completely different one"}}));
      const body=await response.json().catch(()=>({})) as {error?:string};
      assert.notEqual(body.error,"read_only_role",`${path} must not refuse a ${who} as read-only`);
    }
  }
});

test("a guest may still end its own session, because a session it cannot end is worse",async()=>{
  const {sql,context}=setup();
  await seed(sql,{id:"guest-1",role:"guest",username:"guest"});
  const guest=await signedIn(context,"guest");
  const response=await handleSignOut(await post("/api/auth/sign-out",{cookies:guest}),context);
  assert.equal(response.status,200);
  assert.equal((await response.json() as {status:string}).status,"signed_out");
  // And the session really is gone, not merely reported as gone.
  const row=sql.prepare("SELECT revoked_at AS revokedAt FROM auth_sessions WHERE account_id='guest-1'")
    .get() as {revokedAt:number|null};
  assert.notEqual(row.revokedAt,null);
});

test("signing in works by login name as well as by address, and neither leaks the other",async()=>{
  const {sql,context}=setup();
  await seed(sql,{id:"admin-1",role:"user",username:"admin-origin",email:"admin@example.test"});
  // Both spellings reach the same account.
  assert.equal((await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"admin-origin",password:PASSWORD},cookies:await anonymousJar(context)}),context)).status,200);
  assert.equal((await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"admin@example.test",password:PASSWORD},cookies:await anonymousJar(context)}),context)).status,200);
  // A name that does not exist and an address that does not exist are refused
  // identically, so the field cannot be used to ask which kind of thing exists.
  for(const identifier of ["no-such-name","nobody@example.test"])
    assert.equal((await handleSignIn(await post("/api/auth/sign-in",
      {body:{email:identifier,password:PASSWORD},cookies:await anonymousJar(context)}),context)).status,401,identifier);
  // The two kinds are told apart by shape only, and a value that is neither is
  // refused rather than guessed at.
  assert.deepEqual(readLoginIdentifier("admin-origin"),{kind:"username",value:"admin-origin"});
  assert.deepEqual(readLoginIdentifier(" Admin@Example.Test "),{kind:"email",value:"admin@example.test"});
  for(const bad of ["","-leading","trailing-","has space","ab","x".repeat(40),"@","a@",null,7])
    assert.equal(readLoginIdentifier(bad as unknown),null,String(bad));
});

test("an enrolled second factor is required, and a wrong code is refused like a wrong password",async()=>{
  const clock={value:1_700_000_000_000};
  const {sql,context}=setup(clock);
  const secret=generateTotpSecret();
  await seed(sql,{id:"admin-1",role:"admin",username:"admin-origin",totpSecret:secret,now:clock.value});

  // The right password alone is not enough, and the answer names what is wanted
  // - reachable only with a correct password, so it tells an attacker nothing.
  const wanted=await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"admin-origin",password:PASSWORD},cookies:await anonymousJar(context)}),context);
  assert.equal(wanted.status,401);
  assert.equal((await wanted.json() as {error:string}).error,"second_factor_required");

  // A wrong code is refused exactly like a wrong password: no separate answer.
  const wrong=await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"admin-origin",password:PASSWORD,totpCode:"000000"},cookies:await anonymousJar(context)}),context);
  assert.equal(wrong.status,401);
  assert.equal((await wrong.json() as {error:string}).error,"invalid_credentials");

  // The real code signs in.
  const code=await totpCode(secret,clock.value);
  assert.ok(code);
  const accepted=await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"admin-origin",password:PASSWORD,totpCode:code},cookies:await anonymousJar(context)}),context);
  assert.equal(accepted.status,200);
  assert.ok(setCookies(accepted)[SESSION_COOKIE_NAME],"a session was issued");

  // An account without a factor enrolled is unaffected by any of this.
  await seed(sql,{id:"user-1",role:"user"});
  assert.equal((await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"user-1@example.test",password:PASSWORD},cookies:await anonymousJar(context)}),context)).status,200);
});

test("a code is good for its own step and the ones next to it, and for nothing else",async()=>{
  const now=1_700_000_000_000;
  const secret=generateTotpSecret();
  const code=await totpCode(secret,now);
  assert.ok(code&&/^[0-9]{6}$/.test(code));
  assert.equal(await verifyTotp(secret,code,now),true);
  // One step either way, which is ninety seconds in total.
  assert.equal(await verifyTotp(secret,code,now+30_000),true);
  assert.equal(await verifyTotp(secret,code,now-30_000),true);
  // And no further.
  assert.equal(await verifyTotp(secret,code,now+90_000),false);
  assert.equal(await verifyTotp(secret,code,now-90_000),false);
  // Another secret's code never works, and malformed input fails closed rather
  // than throwing.
  assert.equal(await verifyTotp(generateTotpSecret(),code,now),false);
  for(const bad of ["","12345","1234567","abcdef","  ",null,undefined,{}])
    assert.equal(await verifyTotp(secret,bad as unknown as string,now),false,String(bad));
  assert.equal(await verifyTotp("not base32!",code,now),false);
});

test("the database refuses a role it does not know and a login name that is not one",async()=>{
  const {sql}=setup();
  await seed(sql,{id:"user-1",role:"user"});
  // The role trigger: the direction that matters is a row quietly appearing as
  // an administrator.
  for(const role of ["superadmin","ADMIN","","owner"])
    assert.throws(()=>sql.prepare("UPDATE accounts SET platform_role=? WHERE id='user-1'").run(role),
      /platform_role/,role);
  // The name trigger.
  for(const username of ["-leading","trailing-","Upper","has space","ab","x".repeat(40),"under_score"])
    assert.throws(()=>sql.prepare("UPDATE accounts SET username=? WHERE id='user-1'").run(username),
      /username/,username);
  // What is allowed really is allowed, and stays unique.
  sql.prepare("UPDATE accounts SET username='admin-origin',platform_role='admin' WHERE id='user-1'").run();
  await seed(sql,{id:"user-2",role:"user"});
  assert.throws(()=>sql.prepare("UPDATE accounts SET username='admin-origin' WHERE id='user-2'").run(),
    /UNIQUE|constraint/i,"two accounts must not share a login name");
  // Ordinary accounts have no name at all, and those NULLs do not collide.
  await seed(sql,{id:"user-3",role:"user"});
  const nameless=sql.prepare("SELECT COUNT(*) AS n FROM accounts WHERE username IS NULL").get() as {n:number};
  assert.equal(nameless.n,2);
});

/**
 * The bootstrap path, exercised as SQL against the real migrated schema.
 *
 * This is the only way the two operational accounts ever come into being, it is
 * run by hand against the remote database, and everything it can get wrong is
 * invisible until the day it is needed. Both failures it has already had were of
 * that kind: an upsert SQLite refuses outright, and a second-factor envelope
 * sealed under a binding the sign-in path does not open with.
 */
async function bootstrap(sql:DatabaseSync,options:{username:string;role:PlatformRole;
  password:string;id?:string;totpSecret?:string;now?:number}) {
  const email=operationalAccountEmail(options.username);
  const existing=sql.prepare("SELECT id FROM accounts WHERE email=?").get(email) as {id:string}|undefined;
  const id=existing?.id??options.id??`bootstrap-${options.username}`;
  const credential=await hashPassword(options.password,ITERATIONS);
  const sealed=options.totpSecret===undefined?null
    :JSON.stringify(await PROTECTOR.seal(options.totpSecret,`totp:${id}`));
  sql.exec("BEGIN");
  try {
    sql.exec(operationalAccountSql({id,username:options.username,role:options.role,email,
      audit:{operator:"test fixture operator",reason:"Provisioning regression fixture",operationId:crypto.randomUUID()},
      credential,sealedTotp:sealed,now:options.now??10_000}));
    sql.exec("COMMIT");
  } catch(error) {sql.exec("ROLLBACK");throw error;}
  return {id,email};
}

test("the bootstrap SQL creates an operational account the application can actually use",async()=>{
  const {sql,context}=setup();
  const secret=generateTotpSecret();
  const admin=await bootstrap(sql,{username:"admin-origin",role:"admin",password:PASSWORD,totpSecret:secret});

  const row=sql.prepare(`SELECT platform_role AS role,username,email,email_verified_at AS verified,
    totp_enrolled_at AS enrolled FROM accounts WHERE id=?`).get(admin.id) as
    {role:string;username:string;email:string;verified:number|null;enrolled:number|null};
  assert.equal(row.role,"admin");
  assert.equal(row.username,"admin-origin");
  // Reserved, unresolvable, and marked verified so no mail is ever needed.
  assert.equal(row.email,"admin-origin@accounts.invalid");
  assert.ok(row.verified!==null&&row.enrolled!==null);

  // The password really verifies, and the second factor really opens: the
  // envelope is bound to the account id, which is what the sign-in path opens
  // it with. Sealed under anything else this is a permanent lockout.
  const jar=await anonymousJar(context);
  const refused=await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"admin-origin",password:PASSWORD},cookies:jar}),context);
  assert.equal(refused.status,401);
  assert.equal((await refused.json() as {error:string}).error,"second_factor_required");
  const accepted=await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"admin-origin",password:PASSWORD,totpCode:await totpCode(secret,context.now())},
      cookies:jar}),context);
  assert.equal(accepted.status,200);

  // A guest is bootstrapped by the same path with no second factor, and signs in
  // with the password alone.
  await bootstrap(sql,{username:"guest",role:"guest",password:PASSWORD});
  const guest=await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"guest",password:PASSWORD},cookies:await anonymousJar(context)}),context);
  assert.equal(guest.status,200);
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM accounts").get() as {n:number}).n,2);
});

test("running the bootstrap again re-credentials the same account and ends its sessions",async()=>{
  const {sql,context}=setup();
  await bootstrap(sql,{username:"guest",role:"guest",password:PASSWORD});
  await signedIn(context,"guest");
  const live=()=>(sql.prepare("SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL")
    .get() as {n:number}).n;
  assert.equal(live(),1,"the first run must leave a usable session");
  const before=sql.prepare("SELECT hash FROM account_credentials").get() as {hash:string};

  // The second run must not fail on a unique index and must not make a second
  // account: one row, a new credential, and nothing still signed in.
  const again=await bootstrap(sql,{username:"guest",role:"guest",password:"a different long password",
    now:20_000});
  assert.equal(again.id,`bootstrap-guest`);
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM accounts").get() as {n:number}).n,1);
  assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM account_credentials").get() as {n:number}).n,1);
  assert.notEqual((sql.prepare("SELECT hash FROM account_credentials").get() as {hash:string}).hash,
    before.hash);
  assert.equal(live(),0,"the old password's sessions must not survive it");
  assert.equal((sql.prepare(`SELECT revoked_reason AS reason FROM auth_sessions`)
    .get() as {reason:string}).reason,"password_changed");

  // The old password is gone and the new one works.
  assert.equal((await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"guest",password:PASSWORD},cookies:await anonymousJar(context)}),context)).status,401);
  assert.equal((await handleSignIn(await post("/api/auth/sign-in",
    {body:{email:"guest",password:"a different long password"},cookies:await anonymousJar(context)}),
    context)).status,200);
});

test("the bootstrap path cannot invent a role or an ordinary account",async()=>{
  const {sql}=setup();
  // The triggers still stand in this path: it is a plain INSERT and UPDATE, not
  // an upsert that could slip past them.
  await assert.rejects(()=>bootstrap(sql,{username:"admin-origin",
    role:"superadmin" as PlatformRole,password:PASSWORD}),/platform_role/);
  // And the builder refuses to bootstrap an ordinary account at all: those are
  // created by signing up, with a password nobody else has typed.
  assert.throws(()=>operationalAccountSql({id:"x",username:"someone",role:"user",
    email:operationalAccountEmail("someone"),sealedTotp:null,now:10_000,
    audit:{operator:"test fixture operator",reason:"Provisioning regression fixture",operationId:crypto.randomUUID()},
    credential:{algorithm:"x",iterations:1,salt:"s",hash:"h"}}),/ordinary account/);
});

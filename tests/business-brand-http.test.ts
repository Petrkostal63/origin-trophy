import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { AccountService } from "../lib/auth/accounts.ts";
import { CsrfProtection, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../lib/auth/csrf.ts";
import { PersistentRateLimiter, AUTH_RATE_RULES } from "../lib/auth/rate-limit.ts";
import { MINIMUM_ITERATIONS } from "../lib/auth/password.ts";
import { handleCsrfToken, handleSignIn } from "../lib/auth/endpoints.ts";
import {
  MAX_BRAND_UPLOAD_BODY_BYTES, handleBrandAssetContent, handleBrandAssetDecision,
  handleBrandAssetReviewQueue, handleReadBrandAsset, handleSubmitBrandAsset,
} from "../lib/business/brand-endpoints.ts";
import {
  BRAND_ASSET_PERMISSION_DISCLOSURE, BRAND_ASSET_PERMISSION_STATEMENT,
  BRAND_ASSET_PERMISSION_VERSION, type BrandAssetStatus, type BrandAssetView,
} from "../lib/business/brand-assets.ts";
import {
  BusinessOnboardingService, type WorkEmailVerificationRequestIntent,
} from "../lib/business/onboarding.ts";
import { BusinessSubmissionService } from "../lib/business/submission.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import type { AuthContext } from "../lib/auth/http.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { BUSINESS_PARTICIPATION_TERMS_VERSION } from "../lib/business/participation-terms.ts";


/**
 * The HTTP boundary of the company logo.
 *
 * The service suite proves what the rules are; this proves that the routes
 * actually apply them, which is a different claim. Three things are only
 * testable here: that every write carries the reviewed P0.2C envelope - POST
 * only, Origin checked, session-bound CSRF, rate limited, identity from the
 * session cookie and nothing else - that an image-sized body is bounded before
 * it is read, and that the one deliberately public route is public for exactly
 * one thing and answers "not found" for everything else.
 */
function migratedDatabase() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}

/** Exactly what the server requires of every submission: literal true, current version. */
const ACCEPTED_TERMS={accepted:true,version:BUSINESS_PARTICIPATION_TERMS_VERSION};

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

const ITERATIONS=MINIMUM_ITERATIONS;
const PASSWORD="correct horse battery staple";
const DOMAIN="acme-works.test";
const WORK_EMAIL=`petr@${DOMAIN}`;
const ORIGIN="https://origintrophy.com";
const HOSTILE="https://evil.test";
const NOTES="This logo is a photograph of a shopfront rather than the company mark.";
const CSRF=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));
const PROTECTOR=await AesGcmSecretProtector.fromRawKey("test-key-1",new Uint8Array(32).fill(7));

const COMPLETE={legalName:"Acme Works s.r.o.",registrationNumber:"CZ-12345678",
  displayName:"Acme Works",domain:DOMAIN,workEmail:WORK_EMAIL,country:"CZ",
  sector:"Manufacturing",attested:true};

function png(width:number,height:number,padding=16):Uint8Array {
  const bytes=new Uint8Array(33+padding);
  bytes.set([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a],0);
  const view=new DataView(bytes.buffer);
  view.setUint32(8,13);
  bytes.set([0x49,0x48,0x44,0x52],12);
  view.setUint32(16,width);view.setUint32(20,height);
  bytes[24]=8;bytes[25]=6;
  bytes.fill(0x7a,33);
  return bytes;
}

const base64=(bytes:Uint8Array)=>{
  let binary="";
  for(const byte of bytes)binary+=String.fromCharCode(byte);
  return btoa(binary);
};

const LOGO=png(256,256);
const HTML=new TextEncoder().encode("<!DOCTYPE html><html><body><script>alert(1)</script></body></html>");

function setup(clock={value:10_000}) {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const context:AuthContext={
    db,csrf:CSRF,limiter:new PersistentRateLimiter(db),
    appOrigin:ORIGIN,secureCookies:true,iterations:ITERATIONS,now:()=>clock.value,
  };
  return {sql,db,context,clock,accounts:new AccountService(db,ITERATIONS),
    onboarding:new BusinessOnboardingService(db),submission:new BusinessSubmissionService(db)};
}

async function request(path:string,options:{body?:unknown;cookies?:Record<string,string>;
  origin?:string|null;csrf?:string|null;method?:string;headers?:Record<string,string>}={}) {
  const cookies=options.cookies??{};
  const headers=new Headers({"Content-Type":"application/json",...options.headers});
  const cookieHeader=Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join("; ");
  if(cookieHeader)headers.set("cookie",cookieHeader);
  if(options.origin!==null)headers.set("origin",options.origin??ORIGIN);
  if(options.csrf!==null)headers.set(CSRF_HEADER_NAME,options.csrf??cookies[CSRF_COOKIE_NAME]??"");
  const method=options.method??"POST";
  const body=method==="GET"?undefined:(options.body===undefined?"{}":JSON.stringify(options.body));
  return new Request(`${ORIGIN}${path}`,{method,headers,body});
}

function setCookies(response:Response):Record<string,string> {
  const jar:Record<string,string>={};
  for(const value of response.headers.getSetCookie())
    { const [pair]=value.split(";"); const index=pair.indexOf("=");
      jar[pair.slice(0,index)]=pair.slice(index+1); }
  return jar;
}

async function signIn(context:AuthContext,accounts:AccountService,sql:DatabaseSync,
  clock:{value:number},accountId:string,email:string) {
  await accounts.signUp({email,password:PASSWORD},clock.value,accountId);
  sql.prepare("UPDATE accounts SET email_verified_at=? WHERE id=?").run(clock.value,accountId);
  const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));
  const response=await handleSignIn(await request("/api/auth/sign-in",
    {body:{email,password:PASSWORD},cookies:anonymous}),context);
  assert.equal(response.status,200);
  return {...anonymous,...setCookies(response)};
}

/** A submitted application, driven through the reviewed services, so a company exists. */
async function submitted(sql:DatabaseSync,onboarding:BusinessOnboardingService,
  submission:BusinessSubmissionService,clock:{value:number}) {
  assert.equal((await onboarding.save("applicant",COMPLETE,null,clock.value)).status,"saved");
  const scheduled:WorkEmailVerificationRequestIntent[]=[];
  await onboarding.requestWorkEmailVerification("applicant",clock.value,
    {schedule:async intent=>{scheduled.push(intent);}});
  await onboarding.prepareWorkEmailVerificationFulfilment(scheduled[0],clock.value,PROTECTOR);
  const envelope=sql.prepare(`SELECT envelope_version AS version,envelope_key_id AS keyId,
    envelope_nonce AS nonce,envelope_ciphertext AS ciphertext,request_id AS requestId
    FROM auth_mail_outbox WHERE purpose='work_email_verification' ORDER BY created_at DESC LIMIT 1`)
    .get() as {version:string;keyId:string;nonce:string;ciphertext:string;requestId:string};
  const opened=await PROTECTOR.open(envelope,envelope.requestId);
  assert.ok(opened);
  const claim=BusinessOnboardingService.readSealedClaim(opened);
  assert.ok(claim);
  assert.equal((await onboarding.verifyWorkEmail(claim.token,clock.value)).status,"verified");
  const draft=await onboarding.read("applicant");
  const result=await submission.submit("applicant",draft!.revision,ACCEPTED_TERMS,clock.value);
  assert.equal(result.status,"submitted");
  if(result.status!=="submitted")throw new Error("unreachable");
  return result.companyId;
}

const makeReviewer=(sql:DatabaseSync,accountId:string)=>{
  sql.prepare("UPDATE accounts SET work_email_verified_at=1 WHERE id=?").run(accountId);
  sql.prepare("INSERT INTO platform_roles VALUES (?,'reviewer',1)").run(accountId);
};

const uploadBody=(companyId:string,bytes:Uint8Array=LOGO)=>({companyId,data:base64(bytes),
  permissionAccepted:true,permissionVersion:BRAND_ASSET_PERMISSION_VERSION});

/** The upload route, all the way through, as the panel calls it. */
async function upload(context:AuthContext,cookies:Record<string,string>,body:unknown) {
  return handleSubmitBrandAsset(await request("/api/business/brand-asset",{body,cookies}),context);
}

// 1
test("every brand-asset write carries the reviewed mutation envelope",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const applicantJar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    const anonymous=setCookies(await handleCsrfToken(new Request(`${ORIGIN}/api/auth/csrf`),context));

    // Signed out: both the read and the write, because a pending logo is company
    // information and not public.
    assert.equal((await handleReadBrandAsset(await request("/api/business/brand-asset",
      {method:"GET",cookies:anonymous}),context)).status,401);
    assert.equal((await upload(context,anonymous,uploadBody(companyId))).status,401);

    // Cross-origin and forged CSRF, refused before the body is read at all.
    assert.equal((await handleSubmitBrandAsset(await request("/api/business/brand-asset",
      {body:uploadBody(companyId),cookies:applicantJar,origin:HOSTILE}),context)).status,403);
    assert.equal((await handleSubmitBrandAsset(await request("/api/business/brand-asset",
      {body:uploadBody(companyId),cookies:applicantJar,csrf:"not-a-token"}),context)).status,403);

    // Wrong method in either direction.
    assert.equal((await handleSubmitBrandAsset(await request("/api/business/brand-asset",
      {method:"GET",cookies:applicantJar}),context)).status,405);
    assert.equal((await handleReadBrandAsset(await request("/api/business/brand-asset",
      {body:{},cookies:applicantJar}),context)).status,405);
    assert.equal((await handleBrandAssetReviewQueue(await request("/api/business/review/brand-assets",
      {body:{},cookies:applicantJar}),context)).status,405);

    // An image-sized body still has a ceiling, and it is applied before the
    // service ever sees the upload.
    const huge={...uploadBody(companyId),data:"A".repeat(MAX_BRAND_UPLOAD_BODY_BYTES+4)};
    const oversized=await upload(context,applicantJar,huge);
    assert.equal(oversized.status,413);
    assert.equal((await oversized.json() as {reason:string}).reason,"too_large");

    // Nothing above wrote anything.
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM brand_assets").get() as {n:number}).n,0);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM brand_asset_objects").get() as {n:number}).n,0);
  } finally {sql.close();}
});

// 2
test("the upload route is rate limited per account, and a refusal still costs budget",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const applicantJar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    const {limit}=AUTH_RATE_RULES.brandAssetSubmit;
    // Refused uploads are the cheap ones to repeat, so they are the ones the
    // budget has to cover: an attempt is counted before the picture is judged.
    for(let attempt=0;attempt<limit;attempt++) {
      const response=await upload(context,applicantJar,
        {...uploadBody(companyId),permissionAccepted:false});
      assert.equal(response.status,400,`attempt ${attempt}`);
    }
    const limited=await upload(context,applicantJar,uploadBody(companyId));
    assert.equal(limited.status,429);
    assert.deepEqual(await limited.json(),{error:"rate_limited"});
    assert.ok(limited.headers.get("Retry-After"));
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM brand_assets").get() as {n:number}).n,0);
  } finally {sql.close();}
});

// 3
test("an applicant reads and uploads their own company's logo, and nobody else's",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const applicantJar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    // Before submission there is no company, so the screen is told that rather
    // than offered a control that would fail.
    const early=await handleReadBrandAsset(await request("/api/business/brand-asset",
      {method:"GET",cookies:applicantJar}),context);
    assert.equal(early.status,200);
    const beforeCompany=await early.json() as {companyId:string|null;brand:unknown};
    assert.deepEqual([beforeCompany.companyId,beforeCompany.brand],[null,null]);

    const companyId=await submitted(sql,onboarding,submission,clock);
    const empty=await handleReadBrandAsset(await request("/api/business/brand-asset",
      {method:"GET",cookies:applicantJar}),context);
    const initial=await empty.json() as {companyId:string;brand:BrandAssetStatus};
    assert.equal(initial.companyId,companyId);
    assert.equal(initial.brand.current,null);
    // The wording the client shows is the wording the server versions, so the
    // two cannot drift, and it is the confirmation - not a licence.
    assert.equal(initial.brand.permissionVersion,BRAND_ASSET_PERMISSION_VERSION);
    assert.equal(initial.brand.permissionStatement,BRAND_ASSET_PERMISSION_STATEMENT);
    assert.equal(initial.brand.permissionDisclosure,BRAND_ASSET_PERMISSION_DISCLOSURE);

    const created=await upload(context,{...applicantJar,"ot-language":"ar"},
      {...uploadBody(companyId),permissionLocale:"de"});
    assert.equal(created.status,201);
    const asset=(await created.json() as {asset:BrandAssetView}).asset;
    assert.equal(asset.state,"pending");
    assert.equal(asset.contentPath,`/api/brand-assets/${asset.id}`);
    const permissionEvidence=sql.prepare(
      "SELECT permission_locale AS locale FROM brand_assets WHERE id=?"
    ).get(asset.id) as {locale:string|null};
    assert.equal(permissionEvidence.locale,"ar",
      "the server-owned request locale wins over any JSON locale field");

    const after=await handleReadBrandAsset(await request("/api/business/brand-asset",
      {method:"GET",cookies:applicantJar}),context);
    const status=(await after.json() as {brand:BrandAssetStatus}).brand;
    assert.equal(status.current?.id,asset.id);
    assert.equal(status.approved,null);

    // A file that is not a picture is refused with something the person can act
    // on, and the reason never comes from what the caller declared.
    const document=await upload(context,applicantJar,uploadBody(companyId,HTML));
    assert.equal(document.status,400);
    assert.deepEqual((await document.json() as {reason:string}).reason,"unsupported_type");

    // Another signed-in account naming this company is refused by membership,
    // not by anything the browser said.
    const outsiderJar=await signIn(context,accounts,sql,clock,"outsider","outsider@personal.test");
    const stolen=await upload(context,outsiderJar,uploadBody(companyId));
    assert.equal(stolen.status,403);
    assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM brand_assets").get() as {n:number}).n,1);
  } finally {sql.close();}
});

// 4
test("the bytes route serves an approved logo to anyone and a pending one to nobody",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const applicantJar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    const reviewerJar=await signIn(context,accounts,sql,clock,"reviewer","reviewer@operator.test");
    makeReviewer(sql,"reviewer");
    const asset=(await (await upload(context,applicantJar,uploadBody(companyId))).json() as
      {asset:BrandAssetView}).asset;
    const bytesFor=async(cookies:Record<string,string>|null)=>handleBrandAssetContent(
      await request(asset.contentPath,{method:"GET",cookies:cookies??{},origin:null,csrf:null}),
      context,asset.id);

    // Pending: confidential. An anonymous caller is told it does not exist
    // rather than that it exists and is refused, so the route cannot be used to
    // discover which companies have a logo waiting.
    const anonymousPending=await bytesFor(null);
    assert.equal(anonymousPending.status,404);
    assert.deepEqual(await anonymousPending.json(),{error:"not_found"});
    // ...while its own company sees it, and it is never cached.
    const ownPending=await bytesFor(applicantJar);
    assert.equal(ownPending.status,200);
    assert.equal(ownPending.headers.get("Cache-Control"),"no-store, private");
    assert.equal(ownPending.headers.get("Content-Type"),"image/png");
    assert.equal(ownPending.headers.get("X-Content-Type-Options"),"nosniff");
    assert.equal(ownPending.headers.get("Content-Security-Policy"),"default-src 'none'; sandbox");
    assert.deepEqual([...new Uint8Array(await ownPending.arrayBuffer())],[...LOGO]);

    const decided=await handleBrandAssetDecision(await request("/api/business/review/brand-asset",
      {body:{assetId:asset.id,checksum:asset.checksum,expectedRevision:asset.revision,
        decision:"approve",notes:"Matches the company mark."},cookies:reviewerJar}),context);
    assert.equal(decided.status,200);

    // Approved: public, cacheable, and revalidated by digest.
    const published=await bytesFor(null);
    assert.equal(published.status,200);
    assert.equal(published.headers.get("Cache-Control"),"public, max-age=300, stale-while-revalidate=60");
    assert.equal(published.headers.get("ETag"),`"${asset.checksum}"`);
    assert.deepEqual([...new Uint8Array(await published.arrayBuffer())],[...LOGO]);
    const revalidated=await handleBrandAssetContent(await request(asset.contentPath,
      {method:"GET",origin:null,csrf:null,headers:{"if-none-match":`"${asset.checksum}"`}}),
      context,asset.id);
    assert.equal(revalidated.status,304);

    // An id nobody minted is not found, and the route is read-only.
    assert.equal((await handleBrandAssetContent(await request("/api/brand-assets/nope",
      {method:"GET",origin:null,csrf:null}),context,"../../etc/passwd")).status,404);
    assert.equal((await handleBrandAssetContent(await request(asset.contentPath,
      {body:{},cookies:applicantJar}),context,asset.id)).status,405);
  } finally {sql.close();}
});

// 5
test("the reviewer routes decide the role server-side, and never for one's own company",async()=>{
  const clock={value:10_000};
  const {sql,context,accounts,onboarding,submission}=setup(clock);
  try {
    const applicantJar=await signIn(context,accounts,sql,clock,"applicant","founder@personal.test");
    const companyId=await submitted(sql,onboarding,submission,clock);
    const reviewerJar=await signIn(context,accounts,sql,clock,"reviewer","reviewer@operator.test");
    makeReviewer(sql,"reviewer");
    const asset=(await (await upload(context,applicantJar,uploadBody(companyId))).json() as
      {asset:BrandAssetView}).asset;
    const decision={assetId:asset.id,checksum:asset.checksum,expectedRevision:asset.revision,
      decision:"approve",notes:"Matches the company mark."};
    const queueFor=async(cookies:Record<string,string>)=>handleBrandAssetReviewQueue(
      await request("/api/business/review/brand-assets",{method:"GET",cookies}),context);

    // The company's own owner is signed in and authorized for their company, and
    // that buys them nothing here: the reviewer role is a platform fact.
    assert.equal((await queueFor(applicantJar)).status,403);
    const notReviewer=await handleBrandAssetDecision(await request(
      "/api/business/review/brand-asset",{body:decision,cookies:applicantJar}),context);
    assert.equal(notReviewer.status,403);
    assert.deepEqual(await notReviewer.json(),{error:"forbidden"});

    const queue=await queueFor(reviewerJar);
    assert.equal(queue.status,200);
    const listed=(await queue.json() as {assets:(BrandAssetView&{companyName:string})[]}).assets;
    assert.equal(listed.length,1);
    assert.equal(listed[0].id,asset.id);

    // A reviewer who belongs to the company is refused, and it is not offered to
    // them either, so there is no control that would only ever fail.
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,'reviewer','viewer',1)")
      .run(companyId);
    const own=await handleBrandAssetDecision(await request("/api/business/review/brand-asset",
      {body:decision,cookies:reviewerJar}),context);
    assert.equal(own.status,403);
    assert.deepEqual(await own.json(),{error:"own_company"});
    assert.deepEqual(await (await queueFor(reviewerJar)).json(),{assets:[]});
    sql.prepare("DELETE FROM memberships WHERE account_id='reviewer'").run();

    // A refusal the company cannot act on is refused as such, with the reason.
    const tooShort=await handleBrandAssetDecision(await request("/api/business/review/brand-asset",
      {body:{...decision,decision:"reject",notes:"no"},cookies:reviewerJar}),context);
    assert.equal(tooShort.status,400);
    assert.deepEqual(await tooShort.json(),{error:"review_failed",reason:"notes_required"});

    // A decision pinned to bytes that are no longer there is a conflict, not a
    // silent overwrite.
    const stale=await handleBrandAssetDecision(await request("/api/business/review/brand-asset",
      {body:{...decision,checksum:"a".repeat(64)},cookies:reviewerJar}),context);
    assert.equal(stale.status,409);
    assert.deepEqual(await stale.json(),{error:"review_failed",reason:"asset_replaced"});

    const refused=await handleBrandAssetDecision(await request("/api/business/review/brand-asset",
      {body:{...decision,decision:"reject",notes:NOTES},cookies:reviewerJar}),context);
    assert.equal(refused.status,200);
    assert.equal((await refused.json() as {status:string}).status,"rejected_asset");
    // ...and the applicant reads the reviewer's words on their own screen.
    const read=await handleReadBrandAsset(await request("/api/business/brand-asset",
      {method:"GET",cookies:applicantJar}),context);
    const status=(await read.json() as {brand:BrandAssetStatus}).brand;
    assert.equal(status.current?.state,"rejected");
    assert.equal(status.current?.reviewNotes,NOTES);
    assert.equal(status.approved,null);
  } finally {sql.close();}
});

// 6
test("the disclosure disclaims a broader grant without contradicting the consent it just recorded",()=>{
  // The statement grants one narrow thing - consent to public display once
  // approved - which is itself a permission. The disclosure must disclaim
  // anything BROADER than that, not deny a permission was given at all: a bare
  // "not a licence, a trademark permission" reads as though the consent just
  // given was retracted. Regression for the wording the founder-approved
  // publication gate was found to contradict itself on.
  assert.match(BRAND_ASSET_PERMISSION_STATEMENT,/consent to Origin Trophy publicly displaying it/);
  assert.doesNotMatch(BRAND_ASSET_PERMISSION_DISCLOSURE,/trademark permission/);
  assert.match(BRAND_ASSET_PERMISSION_DISCLOSURE,/broader trademark licence/);
  assert.match(BRAND_ASSET_PERMISSION_DISCLOSURE,
    /records only the authorisation and consent you gave above/);
  for(const carveOut of [
    "not a warranty that the company owns or is licensed to use the mark",
    "not a Terms of Service acceptance","not exclusivity","not a perpetual right",
    "not permission for any other use",
  ])assert.ok(BRAND_ASSET_PERMISSION_DISCLOSURE.includes(carveOut),carveOut);
});

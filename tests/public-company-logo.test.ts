import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync, writeFileSync, unlinkSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import esbuild from "esbuild";
import {
  BRAND_ASSET_PERMISSION_VERSION, BrandAssetReviewService, BrandAssetService,
  brandAssetContentPath, type PublicBrandLogo,
} from "../lib/business/brand-assets.ts";
import {
  DatabaseBrandAssetStore, brandAssetStorageKey, type BrandAssetStore,
} from "../lib/business/brand-storage.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * The company logo on a PUBLIC company profile.
 *
 * The invariant under test is the master plan's, seen from the outside: a
 * stranger opening `/companies/<slug>` sees an approved logo or no logo, and
 * nothing that happens inside review - a submission waiting, a refusal, a
 * replacement in flight, a legacy row with no provenance - is visible or
 * inferable from that page. Slice 4 proved the invariant at the content route;
 * these prove that the surface which now renders a logo asks the same question,
 * gets the same answer about the same bytes, and can carry nothing else back.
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
    try {const results=[];for(const s of statements)results.push(await s.all<T>());sql.exec("COMMIT");return results;}
    catch(error){sql.exec("ROLLBACK");throw error;}
  }};
}

/** A byte-accurate PNG header with filler, as the brand-asset suite uses. */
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
const REPLACEMENT=png(128,64,64);
const NOW=1_700_000_000_000;
const APPROVAL_NOTES="Matches the company mark on their own site.";
const REFUSAL_NOTES="This is a photograph of a shopfront rather than the company mark.";

type Fixture={sql:DatabaseSync;db:Database;assets:BrandAssetService;review:BrandAssetReviewService};

/** Two unrelated companies, each with its own owner, plus a platform reviewer. */
function setup():Fixture {
  const sql=migratedDatabase();
  const db=adapter(sql);
  const account=(id:string,email:string)=>
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,
      work_email_verified_at,created_at) VALUES (?,'password',?,?,1,1,1)`).run(id,email,email);
  const company=(id:string,domain:string)=>
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,
      country,sector,created_at) VALUES (?,?,?,?,?,?,'CZ','Manufacturing',1)`)
      .run(id,id,id,`${id} s.r.o.`,`CZ-${id}`,domain);
  const member=(companyId:string,accountId:string)=>
    sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,'owner',1)")
      .run(companyId,accountId);
  const claim=(companyId:string,accountId:string,domain:string)=>
    sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,
      verified_at,created_at) VALUES (?,?,?,?,1,1)`).run(companyId,accountId,domain,`petr@${domain}`);

  account("owner","owner@personal.test");
  account("rival","rival@personal.test");
  account("reviewer","reviewer@operator.test");
  company("acme","acme.test");
  company("rival-co","rival.test");
  member("acme","owner");
  member("rival-co","rival");
  claim("acme","owner","acme.test");
  claim("rival-co","rival","rival.test");
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('reviewer','reviewer',1)").run();

  return {sql,db,assets:new BrandAssetService(db,new DatabaseBrandAssetStore(db)),
    review:new BrandAssetReviewService(db)};
}

async function submitLogo(fixture:Fixture,accountId:string,companyId:string,bytes=LOGO,now=NOW) {
  const result=await fixture.assets.submit(accountId,companyId,
    {data:base64(bytes),permissionAccepted:true,permissionVersion:BRAND_ASSET_PERMISSION_VERSION},now);
  assert.equal(result.status,"submitted",
    result.status==="rejected"?`unexpected refusal: ${result.reason}`:"");
  if(result.status!=="submitted")throw new Error("unreachable");
  return result.asset;
}

async function approve<T extends {id:string;checksum:string;revision:number}>(
  fixture:Fixture,asset:T,now=NOW+1):Promise<T> {
  const decision=await fixture.review.decide("reviewer",{assetId:asset.id,checksum:asset.checksum,
    expectedRevision:asset.revision,decision:"approve",notes:APPROVAL_NOTES},now);
  assert.equal(decision.status,"approved",
    decision.status==="rejected"?`unexpected refusal: ${decision.reason}`:"");
  return asset;
}

/**
 * The profile's logo component is JSX, which Node's `--experimental-strip-types`
 * does not run, so it is bundled with esbuild exactly as the panel suites do.
 */
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");

async function renderLogo(logo:PublicBrandLogo|null):Promise<string> {
  const built=await esbuild.build({
    entryPoints:[path.join(root,"components/company-logo.tsx")],
    bundle:true, write:false, format:"esm", platform:"node", target:"es2022",
    jsx:"automatic", tsconfig:path.join(root,"tsconfig.json"),
    external:["react","react-dom","react-dom/server"],
  });
  const tmp=path.join(root,`.company-logo-test-${process.pid}-${Date.now()}.mjs`);
  writeFileSync(tmp,built.outputFiles[0].text);
  try {
    const {CompanyLogo}=await import(pathToFileURL(tmp).href);
    const {renderToStaticMarkup}=await import("react-dom/server");
    const React=await import("react");
    return renderToStaticMarkup(React.createElement(CompanyLogo,{logo}));
  } finally { unlinkSync(tmp); }
}

// 1
test("an approved logo on a consented asset is what the public profile renders",async()=>{
  const fixture=setup();
  try {
    const asset=await approve(fixture,await submitLogo(fixture,"owner","acme"));
    assert.equal(asset.permissionVersion,BRAND_ASSET_PERMISSION_VERSION);

    const logo=await fixture.assets.publicLogo("acme");
    assert.deepEqual(logo,{contentPath:brandAssetContentPath(asset.id),width:256,height:256});

    // The public shape carries the path and the dimensions and nothing else: no
    // state, no digest, no review note, no storage key, no submitter. A type
    // that cannot hold them cannot leak them.
    assert.deepEqual(Object.keys(logo as PublicBrandLogo).sort(),["contentPath","height","width"]);

    const markup=await renderLogo(logo);
    assert.match(markup,/<img/);
    assert.match(markup,new RegExp(`src="/api/brand-assets/${asset.id}"`));
    assert.match(markup,/width="256"/);
    assert.match(markup,/height="256"/);
    // Named by the company heading it sits beside, not twice over; and an image
    // that fails to load then represents nothing rather than a false claim.
    assert.match(markup,/alt=""/);
  } finally {fixture.sql.close();}
});

// 2
test("a submitted logo nobody has approved is not on the public profile",async()=>{
  const fixture=setup();
  try {
    const pending=await submitLogo(fixture,"owner","acme");
    assert.equal(pending.state,"pending");
    assert.equal(await fixture.assets.publicLogo("acme"),null);
    assert.equal(await renderLogo(await fixture.assets.publicLogo("acme")),"");
    // ...and the bytes are not public either, from the one route that serves them.
    assert.deepEqual(await fixture.assets.content(pending.id,null),
      {status:"rejected",reason:"not_found"});
  } finally {fixture.sql.close();}
});

// 3
test("a refused logo is not on the public profile",async()=>{
  const fixture=setup();
  try {
    const asset=await submitLogo(fixture,"owner","acme");
    const decision=await fixture.review.decide("reviewer",{assetId:asset.id,checksum:asset.checksum,
      expectedRevision:asset.revision,decision:"reject",notes:REFUSAL_NOTES},NOW+1);
    assert.equal(decision.status,"rejected_asset");
    assert.equal(await fixture.assets.publicLogo("acme"),null);
    // The reviewer's words are the company's business, and nothing public asked
    // for them, so nothing public can be holding them.
    assert.equal(await renderLogo(await fixture.assets.publicLogo("acme")),"");
  } finally {fixture.sql.close();}
});

// 4
test("a superseded submission is not on the public profile",async()=>{
  const fixture=setup();
  try {
    const first=await submitLogo(fixture,"owner","acme");
    await submitLogo(fixture,"owner","acme",REPLACEMENT,NOW+2);
    assert.equal((fixture.sql.prepare("SELECT state FROM brand_assets WHERE id=?")
      .get(first.id) as {state:string}).state,"superseded");
    assert.equal(await fixture.assets.publicLogo("acme"),null);
  } finally {fixture.sql.close();}
});

// 5
test("a legacy row with no provenance is never presented as the company logo",async()=>{
  const fixture=setup();
  try {
    // The shape migration 0016 preserved: an id, a company, a storage key and a
    // mime type, and not one of the facts a decision is made against.
    fixture.sql.prepare(`INSERT INTO brand_assets(id,company_id,kind,storage_key,mime_type,state,
      revision) VALUES ('legacy','acme','logo','legacy/key','image/png','superseded',1)`).run();
    assert.equal(await fixture.assets.publicLogo("acme"),null);

    // And it cannot be turned into a public one: the schema itself refuses to
    // call a row approved when the facts an approval rests on are absent.
    assert.throws(()=>fixture.sql
      .prepare("UPDATE brand_assets SET state='approved' WHERE id='legacy'").run());
    assert.equal(await fixture.assets.publicLogo("acme"),null);

    // An approved logo alongside it is still found, and it is the real one.
    const asset=await approve(fixture,await submitLogo(fixture,"owner","acme"));
    assert.deepEqual(await fixture.assets.publicLogo("acme"),
      {contentPath:brandAssetContentPath(asset.id),width:256,height:256});
  } finally {fixture.sql.close();}
});

// 6
test("a company with no asset at all, and a company that does not exist, render no logo",async()=>{
  const fixture=setup();
  try {
    assert.equal(await fixture.assets.publicLogo("acme"),null);
    assert.equal(await fixture.assets.publicLogo("no-such-company"),null);
    assert.equal(await renderLogo(null),"");
  } finally {fixture.sql.close();}
});

// 7
test("a pending replacement does not take the published logo down",async()=>{
  const fixture=setup();
  try {
    const published=await approve(fixture,await submitLogo(fixture,"owner","acme"));
    const replacement=await submitLogo(fixture,"owner","acme",REPLACEMENT,NOW+2);
    assert.equal(replacement.state,"pending");

    // The profile still shows the approved logo, at ITS dimensions, not the one
    // waiting for a reviewer.
    assert.deepEqual(await fixture.assets.publicLogo("acme"),
      {contentPath:brandAssetContentPath(published.id),width:256,height:256});
    const markup=await renderLogo(await fixture.assets.publicLogo("acme"));
    assert.doesNotMatch(markup,new RegExp(replacement.id));

    // Approving the replacement moves the profile to it, in one step.
    await approve(fixture,replacement,NOW+3);
    assert.deepEqual(await fixture.assets.publicLogo("acme"),
      {contentPath:brandAssetContentPath(replacement.id),width:128,height:64});
  } finally {fixture.sql.close();}
});

// 8
test("one company's profile can never show another company's asset",async()=>{
  const fixture=setup();
  try {
    const acme=await approve(fixture,await submitLogo(fixture,"owner","acme"));
    const rival=await submitLogo(fixture,"rival","rival-co",REPLACEMENT,NOW+2);

    // The neighbour has a logo in review; its profile shows nothing, and says
    // nothing about the fact that a review is in progress.
    assert.equal(await fixture.assets.publicLogo("rival-co"),null);
    // The approved one belongs to exactly the company that was asked about.
    const logo=await fixture.assets.publicLogo("acme");
    assert.equal(logo?.contentPath,brandAssetContentPath(acme.id));
    assert.notEqual(logo?.contentPath,brandAssetContentPath(rival.id));

    // And once the neighbour is approved too, each profile keeps its own.
    await approve(fixture,rival,NOW+3);
    assert.equal((await fixture.assets.publicLogo("rival-co"))?.contentPath,
      brandAssetContentPath(rival.id));
    assert.equal((await fixture.assets.publicLogo("acme"))?.contentPath,
      brandAssetContentPath(acme.id));
  } finally {fixture.sql.close();}
});

// 9
test("the public profile reaches the bytes only through the hardened content route",async()=>{
  const fixture=setup();
  try {
    const asset=await approve(fixture,await submitLogo(fixture,"owner","acme"));
    const markup=await renderLogo(await fixture.assets.publicLogo("acme"));

    // One element, and its attributes are EXACTLY the public set. Asserting the
    // whole tag rather than searching it for forbidden text is what makes this
    // structural: anything private would have to arrive as an attribute, and
    // there is no attribute here that is not accounted for. It is also the only
    // sound way to state that the byte size is absent - a byte size is a short
    // number that can legitimately occur inside the asset's own random UUID, so
    // no substring check about it could ever be either safe or meaningful.
    const tags=[...markup.matchAll(/<img ([^>]*?)\/?>/g)];
    assert.equal(tags.length,1,`expected exactly one image, got: ${markup}`);
    const attributes=Object.fromEntries([...tags[0][1].matchAll(/([a-zA-Z-]+)="([^"]*)"/g)]
      .map(([,name,value])=>[name,value]));
    assert.deepEqual(attributes,{
      class:"profile-logo",
      src:brandAssetContentPath(asset.id),
      alt:"",
      width:"256",
      height:"256",
      decoding:"async",
    });

    // React also emits a preload hint for the image. Every URL in the markup,
    // that hint included, is the one public route and nothing else - no second
    // origin, and no optimizer URL carrying this path as a parameter.
    const urls=[...markup.matchAll(/(?:src|href)="([^"]*)"/g)].map(match=>match[1]);
    assert.deepEqual([...new Set(urls)],[brandAssetContentPath(asset.id)]);

    // Nothing private travels alongside it either: not the storage key, not the
    // digest the approval was pinned to, not the review state, not the
    // reviewer's notes. Each of these is a string no hexadecimal asset id can
    // contain, so each is an honest substring check.
    for(const secret of [brandAssetStorageKey("acme",asset.id),"brand/logo/",asset.checksum,
      "approved","pending","superseded","reviewer","owner",APPROVAL_NOTES])
      assert.equal(markup.includes(secret),false,`public markup must not carry ${secret}`);
  } finally {fixture.sql.close();}
});

// 10
test("an approved asset whose bytes are gone is not offered to the profile at all",async()=>{
  const fixture=setup();
  try {
    const asset=await approve(fixture,await submitLogo(fixture,"owner","acme"));
    assert.notEqual(await fixture.assets.publicLogo("acme"),null);

    // The object disappears while the approved row stays exactly as it was: the
    // company still has an approved logo on paper, and no logo in fact.
    fixture.sql.prepare("DELETE FROM brand_asset_objects WHERE storage_key=?")
      .run(brandAssetStorageKey("acme",asset.id));
    assert.equal((fixture.sql.prepare("SELECT state FROM brand_assets WHERE id=?")
      .get(asset.id) as {state:string}).state,"approved");

    // The page is given nothing, so it emits no <img> - not a tag pointing at a
    // URL the server already knows it cannot serve.
    assert.equal(await fixture.assets.publicLogo("acme"),null);
    assert.equal(await renderLogo(await fixture.assets.publicLogo("acme")),"");
    // The route stays the fetch-time guard behind it.
    assert.deepEqual(await fixture.assets.content(asset.id,null),
      {status:"rejected",reason:"unavailable"});
  } finally {fixture.sql.close();}
});

// 11
test("an approved asset whose bytes were tampered with is not offered to the profile at all",async()=>{
  const fixture=setup();
  try {
    const asset=await approve(fixture,await submitLogo(fixture,"owner","acme"));

    // Different bytes under an untouched metadata row - the shape a compromised
    // or buggy store produces. Nothing about the row changed, so a renderable
    // decision made from the row alone would publish this picture.
    fixture.sql.prepare("UPDATE brand_asset_objects SET bytes=? WHERE storage_key=?")
      .run(REPLACEMENT,brandAssetStorageKey("acme",asset.id));
    assert.equal(await fixture.assets.publicLogo("acme"),null);
    assert.equal(await renderLogo(await fixture.assets.publicLogo("acme")),"");
    assert.deepEqual(await fixture.assets.content(asset.id,null),
      {status:"rejected",reason:"unavailable"});

    // The stored digest itself rewritten to match the swapped bytes is still
    // not the digest the reviewer approved against, and the row is no longer
    // the one that was decided on, so it is still not published.
    fixture.sql.prepare("UPDATE brand_asset_objects SET checksum=?,byte_size=? WHERE storage_key=?")
      .run("f".repeat(64),REPLACEMENT.length,brandAssetStorageKey("acme",asset.id));
    assert.equal(await fixture.assets.publicLogo("acme"),null);
    assert.equal(await renderLogo(await fixture.assets.publicLogo("acme")),"");

    // Restoring the approved bytes restores the logo: the check is about the
    // bytes, not a latch that fails forever once tripped.
    fixture.sql.prepare("UPDATE brand_asset_objects SET bytes=?,checksum=?,byte_size=? WHERE storage_key=?")
      .run(LOGO,asset.checksum,asset.byteSize,brandAssetStorageKey("acme",asset.id));
    assert.deepEqual(await fixture.assets.publicLogo("acme"),
      {contentPath:brandAssetContentPath(asset.id),width:256,height:256});
  } finally {fixture.sql.close();}
});

// 12
test("a company id that is not an identifier never reaches the database",async()=>{
  const refuse:Database={
    prepare() { throw new Error("the public logo read must not query on a rejected identifier"); },
    async batch() { throw new Error("unreachable"); },
  };
  const store:BrandAssetStore={
    putStatement() { throw new Error("unreachable"); },
    async get() { throw new Error("unreachable"); },
  };
  const assets=new BrandAssetService(refuse,store);
  for(const hostile of ["","../../etc/passwd","acme' OR '1'='1","a".repeat(101),null,undefined,7,{}])
    assert.equal(await assets.publicLogo(hostile),null);
});

// 13
test("a row that cannot state its own dimensions is not rendered at a guessed size",async()=>{
  const answering=(value:unknown):Database=>{
    const statement:Statement={
      bind() { return statement; },
      async first<T>() { return value as T|null; },
      async all<T>() { return {results:[] as T[]}; },
    };
    return {prepare:()=>statement,async batch() { throw new Error("unreachable"); }};
  };
  // The store is never reached: a row this broken is refused before the bytes
  // it claims are ever asked for.
  const store:BrandAssetStore={
    putStatement() { throw new Error("unreachable"); },
    async get() { throw new Error("the dimension guard must refuse before fetching bytes"); },
  };
  for(const row of [null,{id:"a",width:0,height:64},{id:"a",width:64,height:-1},
    {id:"a",width:null,height:null},{id:"a",width:64.5,height:64}])
    assert.equal(await new BrandAssetService(answering(row),store).publicLogo("acme"),null);
});

// 14
test("the public profile page asks only the public question",()=>{
  const page=readFileSync("app/companies/[slug]/page.tsx","utf8");
  const component=readFileSync("components/company-logo.tsx","utf8");
  // The page reads through the public helper, never by building the
  // company-scoped service - which would hand it pending and rejected assets.
  assert.match(page,/readPublicLogoFor/);
  for(const forbidden of ["BrandAssetService","BrandAssetReviewService","brandAssetStorageKey",
    "readBrandAssetFor","storage_key","legalName","registrationNumber","workEmail"])
    assert.equal(page.includes(forbidden),false,`the public profile must not use ${forbidden}`);
  // Website is now an explicitly approved public profile field. The page may
  // render it only through the public-profile read and its http(s) guard.
  assert.match(page,/readPublicBusinessProfile/);
  assert.match(page,/publicWebsite\(company\.website\)/);
  // The component is handed the public shape and nothing else.
  assert.match(component,/PublicBrandLogo/);
  for(const forbidden of ["BrandAssetView","BrandAssetStatus","checksum","reviewNotes"])
    assert.equal(component.includes(forbidden),false,`the public logo component must not use ${forbidden}`);
});

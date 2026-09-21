import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { BRAND_ASSET_PERMISSION_VERSION, BrandAssetReviewService, BrandAssetService }
  from "../lib/business/brand-assets.ts";
import { DatabaseBrandAssetStore } from "../lib/business/brand-storage.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * Migration 0016 rebuilds `brand_assets`, and a rebuild is the migration shape
 * that goes wrong quietly.
 *
 * Two things are under test, and neither of them is "the new columns exist".
 *
 * The first is that it does not assume the table is empty. `brand_assets` has
 * had no writer in this codebase since P0.1, but a migration may not assume
 * anything about a database it did not create, and the rows it might find carry
 * none of the facts a submission is made of - no digest, no dimensions, no
 * submitter, no moment. Inventing them would fabricate the provenance of an
 * image that could then be shown publicly; deleting them would destroy data;
 * aborting on them would leave a half-migrated database. So they are preserved
 * as history: superseded, never public, never reviewable, never approvable, and
 * still pointed at by whatever `ad_campaigns` rows referenced them.
 *
 * The second is that it is all-or-nothing. The rebuild is wrapped in an explicit
 * transaction, so a failure part way through leaves the schema exactly as it
 * was rather than leaving a stray table, a dropped one, or the moment between
 * the two.
 */
const migrations=()=>readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
const MIGRATION="0016_business_brand_assets.sql";

function databaseBefore() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of migrations()) {
    if(file===MIGRATION)break;
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  }
  return sql;
}

const apply=(sql:DatabaseSync)=>sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

const tableExists=(sql:DatabaseSync,name:string)=>Boolean(
  sql.prepare("SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name=?").get(name));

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

const NOW=1_700_000_000_000;

/** A 256x256 PNG header with filler, the same fixture shape the service suite uses. */
function png():Uint8Array {
  const bytes=new Uint8Array(49);
  bytes.set([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a],0);
  const view=new DataView(bytes.buffer);
  view.setUint32(8,13);
  bytes.set([0x49,0x48,0x44,0x52],12);
  view.setUint32(16,256);view.setUint32(20,256);
  bytes[24]=8;bytes[25]=6;
  bytes.fill(0x7a,33);
  return bytes;
}

const base64=(bytes:Uint8Array)=>{
  let binary="";
  for(const byte of bytes)binary+=String.fromCharCode(byte);
  return btoa(binary);
};

/**
 * The world as it is the moment before 0016 runs: two companies, an owner who
 * can act for one of them, a reviewer - and brand assets that predate this
 * slice entirely, including an advertising campaign pointing at one of them.
 */
function seedLegacy(sql:DatabaseSync) {
  const account=(id:string,email:string)=>
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,email_verified_at,
      work_email_verified_at,created_at) VALUES (?,'password',?,?,1,1,1)`).run(id,email,email);
  const company=(id:string,domain:string)=>
    sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,
      country,sector,created_at) VALUES (?,?,?,?,?,?,'CZ','Manufacturing',1)`)
      .run(id,id,id,`${id} s.r.o.`,`CZ-${id}`,domain);

  account("owner","owner@personal.test");
  account("reviewer","reviewer@operator.test");
  account("legacy-admin","legacy@operator.test");
  company("acme","acme.test");
  company("oldco","oldco.test");
  sql.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('acme','owner','owner',1)").run();
  sql.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,
    verified_at,created_at) VALUES ('acme','owner','acme.test','petr@acme.test',1,1)`).run();
  sql.prepare("INSERT INTO platform_roles(account_id,role,created_at) VALUES ('reviewer','reviewer',1)").run();

  const legacy=(id:string,companyId:string,storageKey:string,mime:string,state:string,
    permission:string|null,approvedBy:string|null,approvedAt:number|null)=>
    sql.prepare(`INSERT INTO brand_assets(id,company_id,storage_key,mime_type,state,
      permission_version,approved_by,approved_at) VALUES (?,?,?,?,?,?,?,?)`)
      .run(id,companyId,storageKey,mime,state,permission,approvedBy,approvedAt);

  // A pending one nobody can review, an approved one that was published under
  // wording this codebase has no record of, and - because the P0.1 table
  // constrained none of this - a duplicate storage key and a type the sniffer
  // would never accept. All four are data the migration did not create and must
  // not choke on.
  legacy("legacy-pending","acme","legacy/one","image/png","pending",null,null,null);
  legacy("legacy-approved","oldco","legacy/two","image/png","approved","legacy-terms-v0","legacy-admin",500);
  legacy("legacy-duplicate-key","oldco","legacy/two","image/svg+xml","rejected",null,null,null);

  sql.prepare(`INSERT INTO ad_placements(id,name,surface,price_minor,currency,starts_at,ends_at,
    active,disclosure) VALUES ('placement-1','Sidebar','business',1000,'EUR',1,10,0,'Advertisement')`).run();
  sql.prepare(`INSERT INTO ad_campaigns(id,placement_id,company_id,asset_id,destination,state,
    starts_at,ends_at) VALUES ('campaign-1','placement-1','oldco','legacy-approved','https://oldco.test','pending',1,10)`).run();
}

const rowFor=(sql:DatabaseSync,id:string)=>sql.prepare(`SELECT id,company_id AS companyId,kind,
  storage_key AS storageKey,mime_type AS mimeType,byte_size AS byteSize,checksum,width,height,state,
  permission_version AS permissionVersion,submitted_by AS submittedBy,submitted_at AS submittedAt,
  approved_by AS approvedBy,approved_at AS approvedAt,revision FROM brand_assets WHERE id=?`)
  .get(id) as Record<string,unknown>;

const count=(sql:DatabaseSync,query:string,...values:SQLInputValue[])=>
  (sql.prepare(query).get(...values) as {n:number}).n;

// 1
test("the migration preserves pre-existing brand assets instead of aborting on them",()=>{
  const sql=databaseBefore();
  try {
    seedLegacy(sql);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM brand_assets"),3);
    apply(sql);

    // Nothing was deleted, and every identity column is untouched.
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM brand_assets"),3);
    const pending=rowFor(sql,"legacy-pending");
    assert.deepEqual([pending.companyId,pending.storageKey,pending.mimeType],
      ["acme","legacy/one","image/png"]);
    const approved=rowFor(sql,"legacy-approved");
    // The facts the old table really did record survive verbatim, including the
    // wording it was approved under, whatever that was.
    assert.deepEqual([approved.permissionVersion,approved.approvedBy,approved.approvedAt],
      ["legacy-terms-v0","legacy-admin",500]);

    // ...and every fact it never recorded is absent rather than invented.
    for(const id of ["legacy-pending","legacy-approved","legacy-duplicate-key"]) {
      const row=rowFor(sql,id);
      assert.deepEqual([row.byteSize,row.checksum,row.width,row.height,row.submittedBy,row.submittedAt],
        [null,null,null,null,null,null],id);
      // Whatever state it was in, it is history now: not public, not reviewable.
      assert.equal(row.state,"superseded",id);
      assert.equal(row.revision,1,id);
    }

    // The campaign that pointed at one of them still does, and the database
    // agrees that it points at something real.
    assert.equal((sql.prepare("SELECT asset_id AS assetId FROM ad_campaigns WHERE id='campaign-1'")
      .get() as {assetId:string}).assetId,"legacy-approved");
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
    assert.deepEqual(sql.prepare("PRAGMA integrity_check").all()
      .map(row=>(row as {integrity_check:string}).integrity_check),["ok"]);
    // The rebuild left nothing of itself behind.
    assert.equal(tableExists(sql,"__new_brand_assets"),false);
    assert.equal(tableExists(sql,"brand_asset_objects"),true);
  } finally {sql.close();}
});

// 2
test("a preserved legacy asset is invisible to the queue, the panel and the public",async()=>{
  const sql=databaseBefore();
  try {
    seedLegacy(sql);
    apply(sql);
    const db=adapter(sql);
    const assets=new BrandAssetService(db,new DatabaseBrandAssetStore(db));
    const review=new BrandAssetReviewService(db);

    // Not offered to a reviewer - there is nothing to look at.
    assert.deepEqual(await review.queue("reviewer"),[]);
    // Not served to anyone, in either direction: not to the public, because it
    // is not approved, and not to its own company either, because there are no
    // bytes and no digest to decide against.
    for(const viewer of [null,"owner","reviewer"])
      assert.deepEqual(await assets.content("legacy-pending",viewer),
        {status:"rejected",reason:"not_found"},String(viewer));
    // Not presented as the company's logo.
    const status=await assets.status("owner","acme");
    assert.equal(status.status,"ok");
    if(status.status!=="ok")throw new Error("unreachable");
    assert.equal(status.value.current,null);
    assert.equal(status.value.approved,null);

    // It cannot be dragged back into a decidable state either: an approval has
    // to name a digest, and there is none.
    assert.deepEqual(await review.decide("reviewer",{assetId:"legacy-pending",checksum:"a".repeat(64),
      expectedRevision:1,decision:"approve",notes:"Publish it."},NOW),
      {status:"rejected",reason:"not_reviewable"});
  } finally {sql.close();}
});

// 3
test("a new asset still works end to end over a database that holds legacy rows",async()=>{
  const sql=databaseBefore();
  try {
    seedLegacy(sql);
    apply(sql);
    const db=adapter(sql);
    const assets=new BrandAssetService(db,new DatabaseBrandAssetStore(db));
    const review=new BrandAssetReviewService(db);

    const submitted=await assets.submit("owner","acme",
      {data:base64(png()),permissionAccepted:true,permissionVersion:BRAND_ASSET_PERMISSION_VERSION},NOW);
    assert.equal(submitted.status,"submitted");
    if(submitted.status!=="submitted")throw new Error("unreachable");
    // The company that owns a preserved legacy row gets the new one as its
    // current asset, not the history.
    const status=await assets.status("owner","acme");
    if(status.status!=="ok")throw new Error("unreachable");
    assert.equal(status.value.current?.id,submitted.asset.id);

    const queue=await review.queue("reviewer");
    assert.equal(queue.length,1);
    assert.equal(queue[0].id,submitted.asset.id);
    const decision=await review.decide("reviewer",{assetId:submitted.asset.id,
      checksum:submitted.asset.checksum,expectedRevision:submitted.asset.revision,
      decision:"approve",notes:"Approved."},NOW+1);
    assert.equal(decision.status,"approved");
    assert.equal((await assets.content(submitted.asset.id,null)).status,"ok");
    // And the legacy row is still sitting there, unchanged, beside it.
    assert.equal(rowFor(sql,"legacy-pending").state,"superseded");
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {sql.close();}
});

// 4
test("only history may lack the facts; anything actionable must carry all of them",()=>{
  const sql=databaseBefore();
  try {
    seedLegacy(sql);
    apply(sql);
    const insert=(id:string,state:string,overrides:Record<string,SQLInputValue>={})=>{
      const row:Record<string,SQLInputValue>={byteSize:100,checksum:"a".repeat(64),width:64,height:64,
        permissionVersion:BRAND_ASSET_PERMISSION_VERSION,submittedBy:"owner",submittedAt:1,...overrides};
      sql.prepare(`INSERT INTO brand_assets(id,company_id,kind,storage_key,mime_type,byte_size,checksum,
        width,height,state,permission_version,submitted_by,submitted_at,revision,
        reviewed_by,reviewed_at,review_notes,approved_by,approved_at)
        VALUES (?,'acme','logo',?,'image/png',?,?,?,?,?,?,?,?,1,?,?,?,?,?)`)
        .run(id,`brand/logo/acme/${id}`,row.byteSize,row.checksum,row.width,row.height,state,
          row.permissionVersion,row.submittedBy,row.submittedAt,
          state==="approved"||state==="rejected"?"reviewer":null,
          state==="approved"||state==="rejected"?9:null,
          state==="rejected"?"Not the company mark, and here is why in full.":null,
          state==="approved"?"reviewer":null,state==="approved"?9:null);
    };

    // A row somebody can act on has to carry everything a decision is made
    // against - which is exactly what the preserved legacy rows do not have, and
    // exactly why they are only ever superseded.
    for(const column of ["checksum","byteSize","width","height","permissionVersion",
      "submittedBy","submittedAt"])
      assert.throws(()=>insert(`incomplete-${column}`,"pending",{[column]:null}),
        /assets_submission_facts/,column);

    // The same row, complete, is accepted.
    insert("complete","pending");
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM brand_assets WHERE state='pending'"),1);
    // History may be incomplete, and that is the only thing that may be.
    insert("history","superseded",{checksum:null,byteSize:null,width:null,height:null,
      permissionVersion:null,submittedBy:null,submittedAt:null});
    assert.equal(rowFor(sql,"history").state,"superseded");
  } finally {sql.close();}
});

// 5
test("a rebuild that fails part way through leaves the database exactly as it was",()=>{
  const sql=databaseBefore();
  try {
    seedLegacy(sql);
    // Something already occupying the rebuild's scratch name, which makes the
    // CREATE TABLE inside the transaction fail AFTER the first statement of the
    // migration has already run. Without the transaction that first statement
    // would survive the failure and the next attempt would hit an equally
    // confusing error on a database nobody could explain.
    sql.exec("CREATE TABLE __new_brand_assets (id text)");
    assert.throws(()=>apply(sql),/__new_brand_assets/);
    // The connection is left holding an open transaction, exactly as it would be
    // in a runner; rolling it back is what the runner's failure path - or simply
    // closing the connection - does.
    sql.exec("ROLLBACK");

    // Nothing of the migration survived: not the new table it creates first, not
    // a dropped `brand_assets`, and not a missing row.
    assert.equal(tableExists(sql,"brand_asset_objects"),false);
    assert.equal(tableExists(sql,"brand_assets"),true);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM brand_assets"),3);
    assert.equal((sql.prepare("SELECT state FROM brand_assets WHERE id='legacy-pending'")
      .get() as {state:string}).state,"pending");
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);

    // ...and once the obstruction is gone the same file applies cleanly, which
    // is what "run it again" has to mean.
    sql.exec("DROP TABLE __new_brand_assets");
    apply(sql);
    assert.equal(count(sql,"SELECT COUNT(*) AS n FROM brand_assets"),3);
    assert.equal(rowFor(sql,"legacy-pending").state,"superseded");
    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {sql.close();}
});

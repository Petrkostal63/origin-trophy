import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

/**
 * Migration 0013 does three things: it adds the Business draft table, and it
 * widens the purpose CHECK on `auth_tokens` and `auth_mail_outbox` so the
 * work-email claim can reuse the reviewed token and outbox machinery instead of
 * growing a parallel copy of it.
 *
 * Widening a CHECK means rebuilding those two tables, which is only safe because
 * nothing in this schema has a foreign key pointing AT them - they point at
 * `accounts`, not the other way round. These tests apply the real chain with
 * foreign keys on, over real rows, and prove the rebuild loses nothing.
 */
const migrations=()=>readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
const MIGRATION="0013_business_application_drafts.sql";

function databaseBefore() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of migrations()) {
    if(file===MIGRATION)break;
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  }
  return sql;
}

const TOKEN={id:"token-legacy",tokenHash:"hash-legacy",accountId:"account-1",
  purpose:"password_reset",requestId:"queue-legacy-token01",createdAt:1_000,expiresAt:9_000,consumedAt:null};
const OUTBOX={id:"outbox-legacy",requestId:"queue-legacy-token01",purpose:"password_reset",
  accountId:"account-1",tokenId:"token-legacy",recipientEmail:"founder@example.test",
  deliveryKey:"password_reset:queue-legacy-token01",envelopeVersion:"v1-aes-256-gcm",
  envelopeKeyId:"prod-key-7",envelopeNonce:"bm9uY2U=",envelopeCiphertext:"Y2lwaGVy",
  state:"pending",attempts:3,lastErrorAt:1_700,deliveredAt:null,providerMessageId:null,
  createdAt:1_000,updatedAt:1_700};

function seed(sql:DatabaseSync) {
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,created_at)
    VALUES ('account-1','password','founder@example.test','founder@example.test',900)`).run();
  sql.prepare(`INSERT INTO auth_tokens(id,token_hash,account_id,purpose,request_id,created_at,expires_at,consumed_at)
    VALUES (?,?,?,?,?,?,?,?)`).run(TOKEN.id,TOKEN.tokenHash,TOKEN.accountId,TOKEN.purpose,
      TOKEN.requestId,TOKEN.createdAt,TOKEN.expiresAt,TOKEN.consumedAt);
  sql.prepare(`INSERT INTO auth_mail_outbox(id,request_id,purpose,account_id,token_id,recipient_email,
    delivery_key,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,state,attempts,
    last_error_at,delivered_at,provider_message_id,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(OUTBOX.id,OUTBOX.requestId,OUTBOX.purpose,OUTBOX.accountId,OUTBOX.tokenId,OUTBOX.recipientEmail,
      OUTBOX.deliveryKey,OUTBOX.envelopeVersion,OUTBOX.envelopeKeyId,OUTBOX.envelopeNonce,
      OUTBOX.envelopeCiphertext,OUTBOX.state,OUTBOX.attempts,OUTBOX.lastErrorAt,OUTBOX.deliveredAt,
      OUTBOX.providerMessageId,OUTBOX.createdAt,OUTBOX.updatedAt);
}

const tableExists=(sql:DatabaseSync,name:string)=>Boolean(
  sql.prepare("SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name=?").get(name));

test("widening the purposes preserves every existing token and queued message",()=>{
  const sql=databaseBefore();
  try {
    assert.equal(tableExists(sql,"business_application_drafts"),false);
    seed(sql);
    sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

    const token=sql.prepare(`SELECT id,token_hash AS tokenHash,account_id AS accountId,purpose,
      request_id AS requestId,created_at AS createdAt,expires_at AS expiresAt,consumed_at AS consumedAt
      FROM auth_tokens WHERE id=?`).get(TOKEN.id) as Record<string,unknown>;
    for(const [key,expected] of Object.entries(TOKEN))
      assert.equal(token[key],expected,`auth_tokens.${key} must be preserved`);

    const outbox=sql.prepare(`SELECT id,request_id AS requestId,purpose,account_id AS accountId,
      token_id AS tokenId,recipient_email AS recipientEmail,delivery_key AS deliveryKey,
      envelope_version AS envelopeVersion,envelope_key_id AS envelopeKeyId,
      envelope_nonce AS envelopeNonce,envelope_ciphertext AS envelopeCiphertext,state,attempts,
      last_error_at AS lastErrorAt,delivered_at AS deliveredAt,provider_message_id AS providerMessageId,
      created_at AS createdAt,updated_at AS updatedAt FROM auth_mail_outbox WHERE id=?`)
      .get(OUTBOX.id) as Record<string,unknown>;
    for(const [key,expected] of Object.entries(OUTBOX))
      assert.equal(outbox[key],expected,`auth_mail_outbox.${key} must be preserved`);

    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
    assert.deepEqual(sql.prepare("PRAGMA integrity_check").all()
      .map(row=>(row as {integrity_check:string}).integrity_check),["ok"]);
    assert.equal(tableExists(sql,"__new_auth_tokens"),false);
    assert.equal(tableExists(sql,"__new_auth_mail_outbox"),false);
  } finally {sql.close();}
});

test("the rebuilt tables keep their indexes and accept the new purpose only",()=>{
  const sql=databaseBefore();
  try {
    seed(sql);
    sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

    const insertToken=(id:string,purpose:string,requestId:string|null,hash=`hash-${id}`)=>sql.prepare(
      `INSERT INTO auth_tokens(id,token_hash,account_id,purpose,request_id,created_at,expires_at)
       VALUES (?,?,'account-1',?,?,1000,9000)`).run(id,hash,purpose,requestId);

    insertToken("token-work","work_email_verification","queue-work-token00001");
    assert.throws(()=>insertToken("token-bad","marketing_blast","queue-bad-token000001"),
      /auth_tokens_purpose/);
    // The unique indexes survived the rebuild: the same token hash twice is
    // still refused, which is what stops one secret becoming two tokens.
    assert.throws(()=>insertToken("token-dup-hash","password_reset","queue-other-token0001",
      TOKEN.tokenHash),/UNIQUE|constraint/i);
    assert.throws(()=>sql.prepare(
      `INSERT INTO auth_tokens(id,token_hash,account_id,purpose,request_id,created_at,expires_at)
       VALUES ('token-dup-request','hash-unique','account-1','password_reset',?,1000,9000)`)
      .run(TOKEN.requestId),/UNIQUE|constraint/i);
    // ...and so did the window CHECK.
    assert.throws(()=>sql.prepare(
      `INSERT INTO auth_tokens(id,token_hash,account_id,purpose,created_at,expires_at)
       VALUES ('token-window','hash-window','account-1','password_reset',9000,1000)`).run(),
      /auth_tokens_window/);
    // The foreign key to accounts still bites.
    assert.throws(()=>sql.prepare(
      `INSERT INTO auth_tokens(id,token_hash,account_id,purpose,created_at,expires_at)
       VALUES ('token-orphan','hash-orphan','nobody','password_reset',1000,9000)`).run(),
      /FOREIGN KEY|constraint/i);

    const insertOutbox=(id:string,purpose:string)=>sql.prepare(
      `INSERT INTO auth_mail_outbox(id,request_id,purpose,account_id,token_id,recipient_email,delivery_key,
        envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,state,attempts,created_at,updated_at)
       VALUES (?,?,?,'account-1','token-work','petr@acme.test',?,'v','k','n','c','pending',0,1,1)`)
      .run(id,`queue-${id}`,purpose,`${purpose}:${id}`);
    insertOutbox("outbox-work","work_email_verification");
    assert.throws(()=>insertOutbox("outbox-bad","marketing_blast"),/auth_mail_outbox_purpose/);
  } finally {sql.close();}
});

test("the draft table enforces its own rules and the chain stays consistent",()=>{
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  try {
    for(const file of migrations())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
    sql.prepare(`INSERT INTO accounts(id,provider,subject,email,created_at)
      VALUES ('account-1','password','founder@example.test','founder@example.test',900)`).run();

    const insert=(overrides:Record<string,unknown>)=>{
      const row={id:"draft-1",accountId:"account-1",domain:"acme.test",workEmail:"petr@acme.test",
        workEmailState:"unverified",workEmailVerifiedAt:null,manualReviewReason:null,
        attestedAt:null,attestationVersion:null,claimGenerationId:"generation-1",claimTokenId:null,
        revision:1,...overrides};
      sql.prepare(`INSERT INTO business_application_drafts(id,account_id,domain,work_email,
        work_email_state,work_email_verified_at,manual_review_reason,attested_at,attestation_version,
        claim_generation_id,claim_token_id,revision,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,1)`)
        .run(row.id,row.accountId,row.domain,row.workEmail,row.workEmailState,row.workEmailVerifiedAt,
          row.manualReviewReason,row.attestedAt,row.attestationVersion,row.claimGenerationId,
          row.claimTokenId,row.revision);
    };

    insert({});
    // One draft per account, so "resume" is unambiguous.
    assert.throws(()=>insert({id:"draft-2"}),/UNIQUE|constraint/i);
    assert.throws(()=>insert({id:"d3",accountId:"nobody"}),/FOREIGN KEY|constraint/i);
    assert.throws(()=>insert({id:"d4",workEmailState:"invented"}),/business_drafts_work_email_state/);
    // Verified and its timestamp exist together or not at all.
    assert.throws(()=>insert({id:"d5",workEmailState:"verified"}),/business_drafts_verified/);
    assert.throws(()=>insert({id:"d6",workEmailVerifiedAt:5}),/business_drafts_verified/);
    // A work email is always on the domain it claims.
    assert.throws(()=>insert({id:"d7",workEmail:"petr@other.test"}),/business_drafts_work_email_domain/);
    assert.throws(()=>insert({id:"d8",domain:null}),/business_drafts_work_email_domain/);
    // Standing cannot be claimed with no address to have proved.
    assert.throws(()=>insert({id:"d9",workEmail:null,domain:null,workEmailState:"pending"}),
      /business_drafts_verified_needs_email/);
    // A manual-review request always carries its reason.
    assert.throws(()=>insert({id:"d10",workEmailState:"manual_review"}),/business_drafts_manual_reason/);
    // The attestation and the version it was given against travel together.
    assert.throws(()=>insert({id:"d11",attestedAt:5}),/business_drafts_attestation/);
    // A claim token cannot be outstanding for a claim that is not in flight.
    assert.throws(()=>insert({id:"d12",claimTokenId:"token-1"}),/business_drafts_claim_token/);
    assert.throws(()=>insert({id:"d13",claimTokenId:"token-1",workEmailState:"manual_review",
      manualReviewReason:"because"}),/business_drafts_claim_token/);
    // ...and the claim generation is mandatory, so no draft can exist unbound.
    assert.throws(()=>insert({id:"d14",claimGenerationId:null}),/NOT NULL|constraint/i);

    assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {sql.close();}
});

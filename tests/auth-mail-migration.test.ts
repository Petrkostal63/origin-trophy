import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

/**
 * The generalisation from password_reset_outbox to auth_mail_outbox is a single
 * migration boundary, so there is never a deployed moment in which neither the
 * old nor the new application code has a table it can use. These tests apply the
 * real migration chain to a database holding a real pre-change row and prove the
 * row survives intact.
 */
const migrations=()=>readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
const MIGRATION="0011_auth_mail_outbox.sql";

function databaseBefore() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of migrations()) {
    if(file===MIGRATION)break;
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  }
  return sql;
}

const LEGACY_ROW={
  id:"outbox:queue-legacy-row01",requestId:"queue-legacy-row01",accountId:"account-1",
  tokenId:"token-legacy",recipientEmail:"founder@example.test",
  deliveryKey:"password_reset:queue-legacy-row01",
  envelopeVersion:"v1-aes-256-gcm",envelopeKeyId:"prod-key-7",
  envelopeNonce:"bm9uY2UtdmFsdWU=",envelopeCiphertext:"Y2lwaGVydGV4dC12YWx1ZQ==",
  state:"pending",attempts:3,lastErrorAt:1_700,deliveredAt:null,
  providerMessageId:null,createdAt:1_000,updatedAt:1_700,
};

function seedLegacyRow(sql:DatabaseSync) {
  sql.prepare(`INSERT INTO accounts(id,provider,subject,email,created_at)
    VALUES ('account-1','password','founder@example.test','founder@example.test',900)`).run();
  sql.prepare(`INSERT INTO password_reset_outbox(id,request_id,account_id,token_id,recipient_email,
    delivery_key,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,
    state,attempts,last_error_at,delivered_at,provider_message_id,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(LEGACY_ROW.id,LEGACY_ROW.requestId,LEGACY_ROW.accountId,LEGACY_ROW.tokenId,
      LEGACY_ROW.recipientEmail,LEGACY_ROW.deliveryKey,LEGACY_ROW.envelopeVersion,LEGACY_ROW.envelopeKeyId,
      LEGACY_ROW.envelopeNonce,LEGACY_ROW.envelopeCiphertext,LEGACY_ROW.state,LEGACY_ROW.attempts,
      LEGACY_ROW.lastErrorAt,LEGACY_ROW.deliveredAt,LEGACY_ROW.providerMessageId,
      LEGACY_ROW.createdAt,LEGACY_ROW.updatedAt);
}

const tableExists=(sql:DatabaseSync,name:string)=>Boolean(
  sql.prepare("SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name=?").get(name));

test("the outbox generalisation preserves every field of an existing reset row",()=>{
  const sql=databaseBefore();
  try {
    assert.ok(tableExists(sql,"password_reset_outbox"),"the pre-change schema must have the old table");
    assert.equal(tableExists(sql,"auth_mail_outbox"),false);
    seedLegacyRow(sql);

    sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

    assert.ok(tableExists(sql,"auth_mail_outbox"),"the generalised table must exist afterwards");
    assert.equal(tableExists(sql,"password_reset_outbox"),false,"the old table must be gone");
    assert.equal(tableExists(sql,"password_reset_outbox_legacy"),false,
      "the transient legacy table must not survive the migration");

    const row=sql.prepare(`SELECT id,request_id AS requestId,purpose,account_id AS accountId,
      token_id AS tokenId,recipient_email AS recipientEmail,delivery_key AS deliveryKey,
      envelope_version AS envelopeVersion,envelope_key_id AS envelopeKeyId,
      envelope_nonce AS envelopeNonce,envelope_ciphertext AS envelopeCiphertext,
      state,attempts,last_error_at AS lastErrorAt,delivered_at AS deliveredAt,
      provider_message_id AS providerMessageId,created_at AS createdAt,updated_at AS updatedAt
      FROM auth_mail_outbox WHERE request_id=?`).get(LEGACY_ROW.requestId) as Record<string,unknown>;
    assert.ok(row,"the row must still exist");
    // Every column carried across unchanged, including the encrypted envelope.
    for(const [key,expected] of Object.entries(LEGACY_ROW))
      assert.equal(row[key],expected,`${key} must be preserved`);
    // ...and it is labelled as what it always was.
    assert.equal(row.purpose,"password_reset");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_mail_outbox").get()?.n,1);
  } finally {sql.close();}
});

test("the migrated table still enforces its constraints and indexes",()=>{
  const sql=databaseBefore();
  try {
    seedLegacyRow(sql);
    sql.exec(readFileSync(`drizzle/${MIGRATION}`,"utf8"));

    const insert=(overrides:Record<string,unknown>)=>{
      const row={id:"outbox:second",requestId:"queue-second-row001",purpose:"email_verification",
        accountId:"account-1",tokenId:"token-2",recipientEmail:"founder@example.test",
        deliveryKey:"email_verification:queue-second-row001",envelopeVersion:"v1-aes-256-gcm",
        envelopeKeyId:"k",envelopeNonce:"n",envelopeCiphertext:"c",state:"pending",attempts:0,
        createdAt:2_000,updatedAt:2_000,...overrides};
      sql.prepare(`INSERT INTO auth_mail_outbox(id,request_id,purpose,account_id,token_id,recipient_email,
        delivery_key,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,state,attempts,
        created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(row.id,row.requestId,row.purpose,row.accountId,row.tokenId,row.recipientEmail,row.deliveryKey,
          row.envelopeVersion,row.envelopeKeyId,row.envelopeNonce,row.envelopeCiphertext,row.state,
          row.attempts,row.createdAt,row.updatedAt);
    };

    // A valid second row of the other purpose is accepted.
    insert({});
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM auth_mail_outbox").get()?.n,2);

    // request_id and delivery_key remain unique.
    assert.throws(()=>insert({id:"outbox:dup-request",deliveryKey:"email_verification:other"}),/UNIQUE|constraint/i);
    assert.throws(()=>insert({id:"outbox:dup-key",requestId:"queue-other-row00001"}),/UNIQUE|constraint/i);
    // The purpose and state CHECKs still bite.
    assert.throws(()=>insert({id:"outbox:bad-purpose",requestId:"queue-bad-purpose001",
      deliveryKey:"x:1",purpose:"something_else"}),/constraint/i);
    assert.throws(()=>insert({id:"outbox:bad-state",requestId:"queue-bad-state00001",
      deliveryKey:"x:2",state:"sideways"}),/constraint/i);
    assert.throws(()=>insert({id:"outbox:bad-attempts",requestId:"queue-bad-attempts01",
      deliveryKey:"x:3",attempts:-1}),/constraint/i);
    // delivered without a timestamp is refused.
    assert.throws(()=>insert({id:"outbox:bad-delivered",requestId:"queue-bad-delivered1",
      deliveryKey:"x:4",state:"delivered"}),/constraint/i);
    // The account foreign key still holds.
    assert.throws(()=>insert({id:"outbox:bad-account",requestId:"queue-bad-account001",
      deliveryKey:"x:5",accountId:"missing-account"}),/FOREIGN KEY|constraint/i);
  } finally {sql.close();}
});

test("the migration chain has no boundary where neither table exists",()=>{
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  try {
    // Applying every migration in order, an outbox table is present at every
    // boundary from the one that introduced it onwards. A split rename/create
    // would have left a gap here in which a running deployment had neither.
    let introduced=false;
    for(const file of migrations()) {
      sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
      const hasOld=tableExists(sql,"password_reset_outbox");
      const hasNew=tableExists(sql,"auth_mail_outbox");
      if(hasOld||hasNew)introduced=true;
      if(introduced)assert.ok(hasOld||hasNew,
        `after ${file} an outbox table must exist for whichever application version is deployed`);
      assert.equal(tableExists(sql,"password_reset_outbox_legacy"),false,
        `${file} must not leave the transient legacy table behind`);
    }
    assert.ok(introduced,"the chain must actually introduce an outbox table");
    assert.ok(tableExists(sql,"auth_mail_outbox"));
  } finally {sql.close();}
});

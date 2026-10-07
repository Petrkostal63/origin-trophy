import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { copyFileSync, constants, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Offline exercise only: no Wrangler, network, environment files or real data.
// Snapshot/restore loss is intentional and confined to this newly allocated directory.
function fixture() {
  const dir=mkdtempSync(join(tmpdir(),"origin-recovery-"));
  const livePath=join(dir,"live.sqlite");
  const live=new DatabaseSync(livePath);
  try {
    live.exec("PRAGMA foreign_keys=ON");
    live.exec("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, applied_at TEXT NOT NULL)");
    const migrations=readdirSync("drizzle").filter(name=>name.endsWith(".sql")).sort();
    for (const name of migrations) {
      live.exec("BEGIN");
      try {
        live.exec(readFileSync(join("drizzle",name),"utf8"));
        live.prepare("INSERT INTO d1_migrations(name,applied_at) VALUES (?,?)").run(name,"2026-01-01T00:00:00Z");
        live.exec("COMMIT");
      } catch(error) { live.exec("ROLLBACK"); throw error; }
    }
    live.exec(`
      INSERT INTO accounts(id,provider,subject,email,created_at) VALUES ('offline-owner','password','offline-owner','recovery@example.invalid',1);
      INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,created_at)
        VALUES ('offline-company','offline-company','Offline recovery fixture','Offline fixture','fixture','recovery.example.invalid','CZ','Technology',1);
      INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('offline-company','offline-owner','owner',1);
      INSERT INTO participants(id,type,slug,display_name,country,category,created_at,updated_at)
        VALUES ('offline-business','business','offline-business','Offline Business','CZ','Technology',1,1),
               ('offline-person','person','offline-person','Offline Person','CZ','Creator',1,1);
      INSERT INTO business_participants(participant_id,company_id) VALUES ('offline-business','offline-company');
      INSERT INTO person_participants(participant_id,owner_account_id) VALUES ('offline-person','offline-owner');
      INSERT INTO pricing_versions(id,campaign_id,config_json,active,created_at) VALUES ('offline-price','preseason','{}',0,1);
      INSERT INTO payment_orders(id,participant_id,company_id,campaign_id,mode,kind,amount_minor,support_minor,currency,pricing_version_id,pricing_tier_id,created_at,expires_at)
        VALUES ('offline-order','offline-business','offline-company','preseason','test','entry',2500,2500,'EUR','offline-price','fixture',1,1000);
      INSERT INTO payment_events(id,provider_event_id,order_id,sequence,kind,confirmed_minor,reversed_minor,occurred_at,recorded_at,payload_hash)
        VALUES ('offline-confirmed','offline-provider-1','offline-order',1,'confirmed',2500,0,1,1,'offline-hash-1'),
               ('offline-refund','offline-provider-2','offline-order',2,'refunded',2500,1000,2,2,'offline-hash-2');
      INSERT INTO support_records(id,universe_id,recipient_participant_id,supporter_account_id,source,order_id,gross_minor,currency,state,created_at,updated_at)
        VALUES ('offline-support','business-preseason-test','offline-business','offline-owner','self','offline-order',2500,'EUR','partially_reversed',1,2);
      INSERT INTO commercial_ledger_entries(id,idempotency_key,support_id,order_id,payment_event_id,participant_id,category,direction,amount_minor,currency,effective_at,created_at)
        VALUES ('offline-credit','offline-credit','offline-support','offline-order','offline-confirmed','offline-business','eligible_rank_credit','credit',2500,'EUR',1,1),
               ('offline-debit','offline-debit','offline-support','offline-order','offline-refund','offline-business','eligible_rank_credit','debit',1000,'EUR',2,2);
      INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        VALUES ('offline-audit','offline-owner','recovery.fixture','offline-company','{}',1);
      INSERT INTO outbox(id,deduplication_key,kind,payload_json,state,created_at)
        VALUES ('offline-intent','offline-delivery-key','offline_fixture','{}','pending',1);
    `);
    return {dir,live,livePath,migrations,close() {live.close();rmSync(dir,{recursive:true,force:true});}};
  } catch(error) {live.close();rmSync(dir,{recursive:true,force:true});throw error;}
}

function state(sql:DatabaseSync) {
  const schema=sql.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type,name").all();
  const tables=sql.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as {name:string}[];
  return JSON.stringify({schema,tables:tables.map(({name})=>({
    name,rows:sql.prepare('SELECT * FROM "'+name.replaceAll('"','""')+'" ORDER BY rowid').all(),
  }))});
}
function restore(f:ReturnType<typeof fixture>) {
  const backup=join(f.dir,"snapshot.sqlite"),restored=join(f.dir,"restored.sqlite");
  f.live.prepare("VACUUM INTO ?").run(backup);
  copyFileSync(backup,restored,constants.COPYFILE_EXCL);
  return new DatabaseSync(restored,{readOnly:true});
}

test("offline point-in-time restore preserves every migrated table, linkage, audit, outbox and integer refund history",()=>{
  const f=fixture();let restored:DatabaseSync|undefined;
  try {
    const before=state(f.live);restored=restore(f);
    assert.equal(state(restored),before);
    assert.deepEqual(restored.prepare("PRAGMA foreign_key_check").all(),[]);
    assert.equal(restored.prepare("PRAGMA integrity_check").get()?.integrity_check,"ok");
    assert.equal(restored.prepare("SELECT COUNT(*) AS n FROM d1_migrations").get()?.n,f.migrations.length);
    assert.equal(restored.prepare("SELECT gross_minor FROM support_records").get()?.gross_minor,2500);
    assert.equal(restored.prepare("SELECT SUM(CASE direction WHEN 'credit' THEN amount_minor ELSE -amount_minor END) AS net FROM commercial_ledger_entries").get()?.net,1500);
    assert.equal(restored.prepare("SELECT COUNT(*) AS n FROM commercial_ledger_entries WHERE typeof(amount_minor) != 'integer' OR currency != 'EUR'").get()?.n,0);
    assert.throws(()=>restored!.exec("DELETE FROM accounts"),/readonly/i);
  } finally {restored?.close();f.close();}
});

test("an older recovery point loses later writes, including security state and delivery acceptance",()=>{
  const f=fixture();let restored:DatabaseSync|undefined;
  try {
    const before=state(f.live);restored=restore(f);
    f.live.exec(`UPDATE accounts SET disabled_at=3,lifecycle_state='suspended' WHERE id='offline-owner';
      UPDATE companies SET summary='Written after snapshot';
      UPDATE outbox SET state='sent';
      INSERT INTO audit_events(id,action,target_id,details_json,created_at) VALUES ('later-audit','recovery.later','offline-company','{}',3)`);
    assert.notEqual(state(f.live),before);
    assert.equal(state(restored),before);
    assert.equal(restored.prepare("SELECT disabled_at FROM accounts").get()?.disabled_at,null);
    assert.equal(restored.prepare("SELECT state FROM outbox").get()?.state,"pending");
    assert.equal(restored.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE id='later-audit'").get()?.n,0);
    // This is why the runbook freezes consumers and re-applies post-bookmark
    // security decisions before reopening, rather than treating restored as safe.
  } finally {restored?.close();f.close();}
});

test("failed migration during an offline rehearsal leaves data and migration history unchanged",()=>{
  const f=fixture();
  try {
    const before=state(f.live);
    f.live.exec("BEGIN");
    assert.throws(()=>f.live.exec("UPDATE companies SET summary='partial'; INSERT INTO memberships(company_id,account_id,role,created_at) VALUES ('missing','offline-owner','owner',9)"),/FOREIGN KEY/);
    f.live.exec("ROLLBACK");
    assert.equal(state(f.live),before);
    assert.deepEqual(f.live.prepare("PRAGMA foreign_key_check").all(),[]);
  } finally {f.close();}
});

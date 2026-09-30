import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const migration=readFileSync("drizzle/0024_legal_acceptance_locales.sql","utf8");

function databaseBeforeLocaleEvidence(){
  const db=new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE business_application_drafts(
      id TEXT PRIMARY KEY,
      attestation_version TEXT
    );
    CREATE TABLE brand_assets(
      id TEXT PRIMARY KEY,
      permission_version TEXT
    );
    CREATE TABLE application_terms_acceptances(
      id TEXT PRIMARY KEY,
      terms_version TEXT NOT NULL
    );

    INSERT INTO business_application_drafts(id,attestation_version) VALUES
      ('attested','business-representative-attestation-2026-09'),
      ('plain',NULL);
    INSERT INTO brand_assets(id,permission_version) VALUES
      ('confirmed','business-brand-asset-confirmation-2026-09-21'),
      ('legacy',NULL);
    INSERT INTO application_terms_acceptances(id,terms_version)
      VALUES('terms','business-participation-terms-2026-09-22');
  `);
  return db;
}

test("legal acceptance locale migration backfills only evidence that historically existed",()=>{
  const db=databaseBeforeLocaleEvidence();
  db.exec(migration);

  assert.equal((db.prepare("SELECT attestation_locale AS locale FROM business_application_drafts WHERE id='attested'")
    .get() as {locale:string|null}).locale,"en");
  assert.equal((db.prepare("SELECT attestation_locale AS locale FROM business_application_drafts WHERE id='plain'")
    .get() as {locale:string|null}).locale,null);

  assert.equal((db.prepare("SELECT permission_locale AS locale FROM brand_assets WHERE id='confirmed'")
    .get() as {locale:string|null}).locale,"en");
  assert.equal((db.prepare("SELECT permission_locale AS locale FROM brand_assets WHERE id='legacy'")
    .get() as {locale:string|null}).locale,null);

  assert.equal((db.prepare("SELECT terms_locale AS locale FROM application_terms_acceptances WHERE id='terms'")
    .get() as {locale:string|null}).locale,"en");
});

test("new participation-term evidence defaults to canonical English when no locale is supplied",()=>{
  const db=databaseBeforeLocaleEvidence();
  db.exec(migration);
  db.prepare("INSERT INTO application_terms_acceptances(id,terms_version) VALUES(?,?)")
    .run("new","business-participation-terms-2026-09-22");
  assert.equal((db.prepare("SELECT terms_locale AS locale FROM application_terms_acceptances WHERE id='new'")
    .get() as {locale:string|null}).locale,"en");
});

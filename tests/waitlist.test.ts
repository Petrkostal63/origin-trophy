import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { mailDatabase } from "./helpers/mail-requests.ts";
import { AesGcmSecretProtector } from "../lib/auth/secret-protector.ts";
import { projectWaitlistConfirmations } from "../lib/waitlist/mail.ts";
import {
  WAITLIST_CONSENT_VERSION, WAITLIST_RESEND_INTERVAL_MS, WaitlistService, confirmedWaitlistCount,
  nthWaitlistConfirmationAt, validateWaitlistSignup, waitlistUnsubscribePath, waitlistSecretHash,
} from "../lib/waitlist/service.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { locales } from "../lib/i18n/locales.ts";
import { en } from "../lib/i18n/en.ts";

/**
 * The launch waitlist service: validation, consent, one row per address,
 * double opt-in, unsubscribe, and the migration under all of it.
 */

const PROTECTOR=await AesGcmSecretProtector.fromRawKey("waitlist-svc-test",new Uint8Array(32).fill(5));

function migrated() {
  const sql=new DatabaseSync(":memory:");sql.exec("PRAGMA foreign_keys=ON");
  for(const file of readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort())
    sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}
const GOOD={email:"Ada@Example.test ",kind:"company",companyName:"  Acme   Works ",consent:true,locale:"cs"};
function valid(input:Record<string,unknown>=GOOD) {
  const checked=validateWaitlistSignup(input);
  assert.equal(checked.ok,true,JSON.stringify(checked));
  if(!checked.ok)throw new Error("unreachable");
  return checked.value;
}
const rows=(sql:DatabaseSync)=>sql.prepare("SELECT * FROM waitlist_signups ORDER BY created_at,id").all() as Record<string,unknown>[];

test("migration 0033 applies as the last migration and creates the three tables",()=>{
  const files=readdirSync("drizzle").filter(file=>file.endsWith(".sql")).sort();
  assert.ok(files.includes("0033_launch_waitlist.sql"));
  const sql=migrated();
  try {
    const tables=(sql.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as {name:string}[]).map(row=>row.name);
    for(const table of ["waitlist_signups","waitlist_mail_outbox","launch_milestones"])assert.ok(tables.includes(table),table);
    // The constraints are the database's own, not only the code's.
    assert.throws(()=>sql.prepare(`INSERT INTO waitlist_signups(id,email_normalized,email,kind,locale,consent_text_version,
      consented_at,status,confirm_requested_at,unsubscribe_token,created_at,updated_at)
      VALUES ('x','a@b.test','a@b.test','robot','en','v',1,'pending',1,'t',1,1)`).run(),/waitlist_signups_kind/);
    assert.throws(()=>sql.prepare(`INSERT INTO waitlist_signups(id,email_normalized,email,kind,locale,consent_text_version,
      consented_at,status,confirm_requested_at,unsubscribe_token,created_at,updated_at)
      VALUES ('x','A@B.TEST','a@b.test','company','en','v',1,'pending',1,'t',1,1)`).run(),/waitlist_signups_normalized/);
    assert.throws(()=>sql.prepare(`INSERT INTO waitlist_signups(id,email_normalized,email,kind,locale,consent_text_version,
      consented_at,status,confirm_requested_at,unsubscribe_token,created_at,updated_at)
      VALUES ('x','a@b.test','a@b.test','company','en','v',1,'confirmed',1,'t',1,1)`).run(),/waitlist_signups_confirmed/);
    assert.throws(()=>sql.prepare(`INSERT INTO waitlist_signups(id,company_name,email_normalized,email,kind,locale,consent_text_version,
      consented_at,status,confirm_requested_at,unsubscribe_token,created_at,updated_at)
      VALUES ('x','Acme','a@b.test','a@b.test','individual','en','v',1,'pending',1,'t',1,1)`).run(),/waitlist_signups_company_name/);
    sql.prepare(`INSERT INTO waitlist_signups(id,email_normalized,email,kind,locale,consent_text_version,
      consented_at,status,confirm_requested_at,unsubscribe_token,created_at,updated_at)
      VALUES ('x','a@b.test','a@b.test','company','en','v',1,'pending',1,'t',1,1)`).run();
    // One row per normalized address, and one row per unsubscribe capability.
    assert.throws(()=>sql.prepare(`INSERT INTO waitlist_signups(id,email_normalized,email,kind,locale,consent_text_version,
      consented_at,status,confirm_requested_at,unsubscribe_token,created_at,updated_at)
      VALUES ('y','a@b.test','a@b.test','company','en','v',1,'pending',1,'u',1,1)`).run(),/UNIQUE/);
    assert.throws(()=>sql.prepare(`INSERT INTO launch_milestones(id,kind,threshold,reached_at,reached_count,recorded_at)
      VALUES ('m','companies',50,1,49,1)`).run(),/launch_milestones_count/);
  } finally { sql.close(); }
});

test("validation: address, kind and company name are normalized; consent must be exactly true",()=>{
  const value=valid();
  assert.equal(value.emailNormalized,"ada@example.test");
  assert.equal(value.companyName,"Acme Works");
  assert.equal(value.locale,"cs");
  // An individual keeps no company name, and an unknown locale is English.
  const person=valid({...GOOD,kind:"individual",locale:"xx"});
  assert.equal(person.companyName,null);
  assert.equal(person.locale,"en");
  assert.equal(valid({...GOOD,companyName:"  "}).companyName,null);
  assert.equal(valid({...GOOD,companyName:undefined}).companyName,null);
  for(const bad of ["","nobody","a@b","a b@c.test",`${"x".repeat(250)}@c.test`,7,null,undefined,{} ])
    assert.deepEqual(validateWaitlistSignup({...GOOD,email:bad}),{ok:false,error:"invalid_email"},String(bad));
  assert.deepEqual(validateWaitlistSignup({...GOOD,kind:"robot"}),{ok:false,error:"invalid_kind"});
  assert.deepEqual(validateWaitlistSignup({...GOOD,kind:undefined}),{ok:false,error:"invalid_kind"});
  assert.deepEqual(validateWaitlistSignup({...GOOD,companyName:"x".repeat(121)}),{ok:false,error:"invalid_company_name"});
  assert.deepEqual(validateWaitlistSignup({...GOOD,companyName:{}}),{ok:false,error:"invalid_company_name"});
  assert.equal(validateWaitlistSignup({...GOOD,companyName:"x".repeat(120)}).ok,true);
});

test("consent is required: only the boolean true counts, and nothing else is accepted as agreement",()=>{
  for(const consent of [false,undefined,null,"true","on","yes",1,0,"",[],{}])
    assert.deepEqual(validateWaitlistSignup({...GOOD,consent}),{ok:false,error:"consent_required"},String(consent));
  assert.equal(validateWaitlistSignup({...GOOD,consent:true}).ok,true);
});

test("a sign-up stores the consent: its moment, the text version and the language shown",async()=>{
  const sql=migrated();
  try {
    await new WaitlistService(mailDatabase(sql)).signup(valid(),5_000);
    const [row]=rows(sql);
    assert.equal(rows(sql).length,1);
    assert.equal(row.email_normalized,"ada@example.test");
    assert.equal(row.kind,"company");
    assert.equal(row.company_name,"Acme Works");
    assert.equal(row.locale,"cs");
    assert.equal(row.consent_text_version,WAITLIST_CONSENT_VERSION);
    assert.equal(row.consented_at,5_000);
    assert.equal(row.status,"pending");
    assert.equal(row.confirmed_at,null);
    // Nothing is a recipient before the double opt-in.
    assert.equal(await confirmedWaitlistCount(mailDatabase(sql)),0);
    const audit=sql.prepare("SELECT action,details_json AS details FROM audit_events WHERE action='waitlist.signup'").all() as {action:string;details:string}[];
    assert.equal(audit.length,1);
    // The audit event names no address and no company.
    assert.ok(!audit[0].details.includes("example.test")&&!audit[0].details.includes("Acme"));
  } finally { sql.close(); }
});

test("the sign-up is idempotent on the normalized address and never rewrites an existing row",async()=>{
  const sql=migrated();
  try {
    const service=new WaitlistService(mailDatabase(sql));
    await service.signup(valid(),5_000);
    const first=rows(sql)[0];
    // Same address in another spelling, with other details, a minute later.
    await service.signup(valid({email:"ADA@example.TEST",kind:"individual",consent:true,locale:"de"}),65_000);
    await service.signup(valid({email:" ada@example.test",kind:"company",companyName:"Someone Else",consent:true}),125_000);
    assert.equal(rows(sql).length,1);
    const after=rows(sql)[0];
    for(const column of ["id","email","kind","company_name","locale","consent_text_version","consented_at","unsubscribe_token","created_at"])
      assert.equal(after[column],first[column],column);
    // Inside the day, no new confirmation is asked for either.
    assert.equal(after.confirm_requested_at,5_000);
    // After a day the same request asks for one fresh confirmation, and only that.
    await service.signup(valid(),5_000+WAITLIST_RESEND_INTERVAL_MS);
    const later=rows(sql)[0];
    assert.equal(later.confirm_requested_at,5_000+WAITLIST_RESEND_INTERVAL_MS);
    assert.equal(later.consented_at,5_000);
    assert.equal(later.kind,"company");
    assert.equal(later.company_name,"Acme Works");
  } finally { sql.close(); }
});

test("no enumeration: the call returns the same value and writes the same kind of change for every state",async()=>{
  const sql=migrated();
  try {
    const service=new WaitlistService(mailDatabase(sql));
    const outcomes:unknown[]=[];
    // new, pending, confirmed, unsubscribed
    outcomes.push(await service.signup(valid(),1_000));
    outcomes.push(await service.signup(valid(),2_000));
    const row=rows(sql)[0];
    sql.prepare("UPDATE waitlist_signups SET status='confirmed',confirmed_at=3000 WHERE id=?").run(row.id as string);
    outcomes.push(await service.signup(valid(),3_000+WAITLIST_RESEND_INTERVAL_MS));
    sql.prepare("UPDATE waitlist_signups SET status='unsubscribed',unsubscribed_at=4000 WHERE id=?").run(row.id as string);
    outcomes.push(await service.signup(valid(),9_000));
    assert.deepEqual(outcomes,[undefined,undefined,undefined,undefined]);
    // A confirmed address stays confirmed; a stranger's request cannot downgrade it.
    sql.prepare("UPDATE waitlist_signups SET status='confirmed',unsubscribed_at=NULL WHERE id=?").run(row.id as string);
    await service.signup(valid(),9_000+2*WAITLIST_RESEND_INTERVAL_MS);
    assert.equal(rows(sql)[0].status,"confirmed");
  } finally { sql.close(); }
});

test("double opt-in: only the mailed secret confirms, once, and only before it expires",async()=>{
  const sql=migrated();
  try {
    const db=mailDatabase(sql);
    const service=new WaitlistService(db);
    await service.signup(valid(),1_000);
    const id=rows(sql)[0].id as string;
    // Pretend the projector minted a secret.
    const secret="s".repeat(43);
    sql.prepare("UPDATE waitlist_signups SET confirm_token_hash=?,confirm_expires_at=? WHERE id=?")
      .run(await waitlistSecretHash(secret),10_000,id);
    for(const bad of [undefined,null,"",42,"nodot",`${id}.`,`.${secret}`,`${id}.wrong`,`other.${secret}`,`${id}.${secret}.x`])
      assert.deepEqual(await service.confirm(bad,2_000),{status:"invalid"},String(bad));
    assert.equal(rows(sql)[0].status,"pending");
    // Expired: refused and still pending.
    assert.deepEqual(await service.confirm(`${id}.${secret}`,10_000),{status:"invalid"});
    assert.equal(rows(sql)[0].status,"pending");
    const result=await service.confirm(`${id}.${secret}`,9_000);
    assert.equal(result.status,"confirmed");
    const row=rows(sql)[0];
    assert.equal(row.status,"confirmed");
    assert.equal(row.confirmed_at,9_000);
    assert.equal(row.confirm_token_hash,null);
    if(result.status==="confirmed")assert.equal(result.unsubscribeToken,row.unsubscribe_token);
    // Single use.
    assert.deepEqual(await service.confirm(`${id}.${secret}`,9_100),{status:"invalid"});
    assert.equal(await confirmedWaitlistCount(db),1);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='waitlist.confirmed'").get()!.n,1);
  } finally { sql.close(); }
});

test("unsubscribe works with the row's own token, is idempotent, and an old confirmation cannot undo it",async()=>{
  const sql=migrated();
  try {
    const db=mailDatabase(sql);
    const service=new WaitlistService(db);
    await service.signup(valid(),1_000);
    const row=rows(sql)[0];
    const secret="c".repeat(43);
    sql.prepare("UPDATE waitlist_signups SET confirm_token_hash=?,confirm_expires_at=? WHERE id=?")
      .run(await waitlistSecretHash(secret),99_999,row.id as string);
    sql.prepare(`INSERT INTO waitlist_mail_outbox(id,signup_id,requested_at,purpose,recipient_email,locale,delivery_key,
      envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,state,attempts,created_at,updated_at)
      VALUES ('o',?,1000,'newsletter_confirmation','ada@example.test','cs','k:1','v','k','n','c','pending',0,1,1)`).run(row.id as string);
    for(const bad of [undefined,null,"",7,"short","x".repeat(65),"has space "+"a".repeat(40),"a".repeat(43)])
      assert.deepEqual(await service.unsubscribe(bad,2_000),{status:"invalid"},String(bad));
    assert.deepEqual(await service.unsubscribe(row.unsubscribe_token,3_000),{status:"unsubscribed"});
    const after=rows(sql)[0];
    assert.equal(after.status,"unsubscribed");
    assert.equal(after.unsubscribed_at,3_000);
    assert.equal(after.confirm_token_hash,null);
    // Mail that was still waiting is cancelled with it.
    assert.equal((sql.prepare("SELECT state FROM waitlist_mail_outbox WHERE id='o'").get() as {state:string}).state,"cancelled");
    // Second click: still a success, nothing rewritten.
    assert.deepEqual(await service.unsubscribe(row.unsubscribe_token,4_000),{status:"unsubscribed"});
    assert.equal(rows(sql)[0].unsubscribed_at,3_000);
    // The old confirmation link no longer works.
    assert.deepEqual(await service.confirm(`${row.id}.${secret}`,5_000),{status:"invalid"});
    assert.equal(rows(sql)[0].status,"unsubscribed");
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='waitlist.unsubscribed'").get()!.n,1);
    assert.equal(waitlistUnsubscribePath(row.unsubscribe_token as string),`/waitlist/unsubscribe?token=${row.unsubscribe_token}`);
    assert.throws(()=>waitlistUnsubscribePath("bad"));
  } finally { sql.close(); }
});

test("an unsubscribed address that asks again becomes pending again, at most once a day, never confirmed",async()=>{
  const sql=migrated();
  try {
    const service=new WaitlistService(mailDatabase(sql));
    await service.signup(valid(),1_000);
    const row=rows(sql)[0];
    await service.unsubscribe(row.unsubscribe_token,2_000);
    // Inside the day: ignored (and the caller cannot tell).
    await service.signup(valid({...GOOD,kind:"individual"}),3_000);
    assert.equal(rows(sql)[0].status,"unsubscribed");
    await service.signup(valid({...GOOD,kind:"individual"}),1_000+WAITLIST_RESEND_INTERVAL_MS);
    const again=rows(sql)[0];
    assert.equal(again.status,"pending");
    assert.equal(again.unsubscribed_at,null);
    // The stored consent is untouched; the stranger's values are held pending.
    assert.equal(again.kind,row.kind);
    assert.equal(again.company_name,row.company_name);
    assert.equal(again.consented_at,1_000);
    assert.equal(again.pending_kind,"individual");
    assert.equal(again.pending_company_name,null);
    assert.equal(again.pending_consented_at,1_000+WAITLIST_RESEND_INTERVAL_MS);
    assert.equal(again.confirm_requested_at,1_000+WAITLIST_RESEND_INTERVAL_MS);
    assert.equal(again.unsubscribe_token,row.unsubscribe_token);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='waitlist.resubscribe_requested'").get()!.n,1);
  } finally { sql.close(); }
});

test("a stranger re-requesting an unsubscribed address changes no stored consent until the token is confirmed",async()=>{
  const sql=migrated();
  try {
    const db=mailDatabase(sql);
    const service=new WaitlistService(db);
    await service.signup(valid({...GOOD,kind:"company",companyName:"Acme",locale:"cs"}),1_000);
    const original=rows(sql)[0];
    await service.unsubscribe(original.unsubscribe_token,2_000);
    const later=1_000+WAITLIST_RESEND_INTERVAL_MS;
    await service.signup(valid({...GOOD,kind:"individual",locale:"de"}),later);
    const held=rows(sql)[0];
    for(const field of ["kind","company_name","locale","consent_text_version","consented_at"])
      assert.equal(held[field],original[field],field);
    assert.equal(held.pending_kind,"individual");
    assert.equal(held.pending_locale,"de");
    assert.equal(held.pending_consented_at,later);
    // Still unconfirmed: nothing is a recipient yet.
    assert.equal(held.status,"pending");
    // Only the owner's confirmation applies the held consent, and clears it.
    await projectWaitlistConfirmations(db,PROTECTOR,later+10);
    const outboxRow=sql.prepare("SELECT envelope_version AS version,envelope_key_id AS keyId,envelope_nonce AS nonce,envelope_ciphertext AS ciphertext,id FROM waitlist_mail_outbox").get() as
      {version:string;keyId:string;nonce:string;ciphertext:string;id:string};
    const token=(JSON.parse((await PROTECTOR.open(outboxRow,outboxRow.id))!) as {token:string}).token;
    assert.equal((await service.confirm(token,later+20)).status,"confirmed");
    const done=rows(sql)[0];
    assert.equal(done.kind,"individual");
    assert.equal(done.company_name,null);
    assert.equal(done.locale,"de");
    assert.equal(done.consented_at,later);
    assert.equal(done.pending_kind,null);
    assert.equal(done.pending_consented_at,null);
  } finally { sql.close(); }
});

test("waitlist counts are operator numbers: confirmed ever, ordered by confirmation time",async()=>{
  const sql=migrated();
  try {
    const db=mailDatabase(sql);
    const service=new WaitlistService(db);
    for(let i=0;i<5;i++)await service.signup(valid({...GOOD,email:`p${i}@example.test`}),1_000+i);
    const ids=(sql.prepare("SELECT id FROM waitlist_signups ORDER BY email_normalized").all() as {id:string}[]).map(row=>row.id);
    assert.equal(await nthWaitlistConfirmationAt(db,1),null);
    // Confirmation order is not sign-up order.
    const at=[900,300,500];
    ids.slice(0,3).forEach((id,i)=>sql.prepare("UPDATE waitlist_signups SET status='confirmed',confirmed_at=? WHERE id=?").run(at[i],id));
    assert.equal(await confirmedWaitlistCount(db),3);
    assert.equal(await nthWaitlistConfirmationAt(db,1),300);
    assert.equal(await nthWaitlistConfirmationAt(db,3),900);
    assert.equal(await nthWaitlistConfirmationAt(db,4),null);
    assert.equal(await nthWaitlistConfirmationAt(db,0),null);
    // An unsubscribe does not un-confirm history: "at least N confirmed" stays true.
    sql.prepare("UPDATE waitlist_signups SET status='unsubscribed',unsubscribed_at=2000 WHERE id=?").run(ids[0]);
    assert.equal(await confirmedWaitlistCount(db),3);
  } finally { sql.close(); }
});

test("the consent wording is pinned to its version, and exists in every language",()=>{
  // Changing the words people tick without changing WAITLIST_CONSENT_VERSION
  // would rewrite what earlier sign-ups agreed to, so the canonical wording is
  // hashed here. Change the text -> bump the version -> update this digest.
  const canonical=`${WAITLIST_CONSENT_VERSION}\n${catalogs.en.waitlistConsent}\n${catalogs.cs.waitlistConsent}`;
  assert.equal(catalogs.cs.waitlistConsent,"Pošlete mi e-mail, až se otevře Founding Ten.");
  assert.equal(catalogs.en.waitlistConsent,"Email me when Founding Ten opens.");
  assert.equal(createHash("sha256").update(canonical).digest("hex"),
    "b51a1e9bb2fd2b5f715b8c4305416ca3fd8b852571b03d652acad524fe8525df");
  for(const [locale] of locales) {
    const text=catalogs[locale].waitlistConsent;
    assert.ok(text.trim().length>8,locale);
    assert.ok(text.includes("Founding Ten"),locale);
    // Every language has its own wording, not the English fallback.
    if(locale!=="en")assert.notEqual(text,en.waitlistConsent,locale);
  }
});

test("public waitlist copy is complete, honest and never shows a count",()=>{
  const keys=Object.keys(en).filter(key=>key.startsWith("waitlist")) as (keyof typeof en)[];
  assert.ok(keys.length>=20);
  for(const [locale] of locales)
    for(const key of keys) {
      const text=catalogs[locale][key];
      assert.ok(text.trim().length>0,`${locale}/${key}`);
      // No number may sit in the waitlist copy: there is no public count.
      if(key!=="waitlistPolicy"&&key!=="waitlistConsent")
        assert.ok(!/\b\d{2,}\b/.test(text),`${locale}/${key} must not state a count`);
    }
  // Neither a promise of a place nor a price is made in the copy.
  for(const key of ["waitlistDesc","waitlistThanks"] as const)
    assert.match(en[key],key==="waitlistDesc"?/reserves nothing/:/confirm/);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import type { Database, Statement } from "../lib/preseason/repository.ts";
import { countOutbound, looksLikeBot, outboundLast30Days, outboundTarget } from "../lib/business/outbound.ts";

/** Outbound visits: only the company's own stored links, aggregate counts only, bots not counted. */
function migrated() {
  const sql=new DatabaseSync(":memory:");
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync(`drizzle/${file}`,"utf8"));
  return sql;
}
function adapter(sql:DatabaseSync):Database {
  function prepare(query:string,values:SQLInputValue[]=[]):Statement {
    return {bind(...args:unknown[]) { return prepare(query,args as SQLInputValue[]); },
      async first<T>() { return (sql.prepare(query).get(...values)??null) as T|null; },
      async all<T>() { return {results:sql.prepare(query).all(...values) as T[]}; }};
  }
  return {prepare,async batch<T>(statements:Statement[]) { const out=[];for(const s of statements)out.push(await s.all<T>());return out; }};
}
const DAY=86_400_000, NOW=Date.UTC(2026,9,26,12);

test("a link index reaches only the company's own saved link; an unknown slug, index or hidden profile reaches nothing",async()=>{
  const sql=migrated();const db=adapter(sql);
  sql.prepare("INSERT INTO accounts(id,provider,subject,email,created_at) VALUES ('owner','password','owner','o@acme.test',1)").run();
  sql.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at,verification)
    VALUES ('co','acme','Acme','Acme s.r.o.','CZ1','acme.test','CZ','Retail','',1,'verified')`).run();
  sql.prepare(`INSERT INTO company_profiles(company_id,why_here,about,links_json,updated_at,updated_by) VALUES ('co','','',?,1,'owner')`)
    .run(JSON.stringify([{network:"website",url:"https://acme.test/"}]));
  assert.deepEqual(await outboundTarget(db,"acme",0),{companyId:"co",url:"https://acme.test/"});
  for(const [slug,index] of [["acme",1],["acme",-1],["nobody",0],["../evil",0]] as const)
    assert.equal(await outboundTarget(db,slug,index),null,`${slug}/${index}`);
  sql.prepare("UPDATE company_profiles SET hidden_at=1,hidden_by='r',hidden_reason='x' WHERE company_id='co'").run();
  assert.equal(await outboundTarget(db,"acme",0),null,"a hidden profile has no links");
});

test("visits are counted per day and summed over 30 days; link checkers are not visits",async()=>{
  const sql=migrated();const db=adapter(sql);
  for(const at of [NOW,NOW,NOW-DAY,NOW-40*DAY])await countOutbound(db,"co",at);
  assert.equal(await outboundLast30Days(db,"co",NOW),3);
  assert.deepEqual(sql.prepare("SELECT * FROM outbound_clicks ORDER BY day").all().map(r=>({...r})).length,3);
  assert.equal(looksLikeBot("Mozilla/5.0 (iPhone) Safari"),false);
  for(const ua of [null,"facebookexternalhit/1.1","LinkedInBot/1.0","WhatsApp/2.23","curl/8"])assert.equal(looksLikeBot(ua),true,String(ua));
});

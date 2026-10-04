import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { SITE, storyMetadata } from "../lib/i18n/metadata.ts";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=(file:string)=>fs.readFileSync(path.join(root,file),"utf8");
const KEYS=["storyNav","storyTitle","storyLede","storyPreseasonTitle","storyPreseason","storyGamesTitle","storyGames","storyFoundingTitle","storyFounding","storyRulesTitle","storyRule1","storyRule2","storyRule3","storyRule4"] as const;

test("the story is told in every language, and shared by both worlds",()=>{
  for(const [locale,t] of Object.entries(catalogs)){
    for(const key of KEYS)assert.ok(t[key]?.trim(),`${locale}.${key}`);
    const meta=storyMetadata(t);
    assert.equal(meta.title,`${SITE} — ${t.storyNav}`);
    assert.ok(!meta.title.includes(t.businessNav)&&!meta.title.includes(t.peopleNav),`${locale}: names neither world`);
    assert.equal(meta.description,t.storyLede);
  }
  assert.equal(catalogs.cs.storyTitle,"Jeden svět. Jedno pódium.");
  assert.equal(catalogs.en.storyTitle,"One world. One podium.");
});

test("the story says what the pre-season sells and what can never be bought",()=>{
  const en=catalogs.en, cs=catalogs.cs;
  assert.match(en.storyPreseason,/visibility, not a verdict on quality/);
  assert.match(en.storyPreseason,/Only confirmed support counts, and a refund takes it away again/);
  assert.match(en.storyGames,/a result cannot be bought/);
  assert.match(en.storyFounding,/never their place on the board/);
  assert.match(en.storyLede,/two boards: one for companies, one for individuals/);
  assert.match(cs.storyPreseason,/viditelnost, ne hodnocení kvality/);
  assert.match(cs.storyRule4,/koupit nedají/);
});

test("the story is reached from the homepage's motto and every footer, and ends at the two doors",()=>{
  assert.ok(read("app/page.tsx").includes(`<SiteLink href="/story" className="hero-motto">{t.ambition}</SiteLink>`));
  assert.ok(read("components/site-footer.tsx").includes(`<SiteLink href="/story">{t.storyNav}</SiteLink>`));
  const page=read("app/story/page.tsx");
  assert.match(page,/return storyMetadata\(t\);/);
  assert.match(page,/<WorldDoor world="business" href="\/"/);
  assert.match(page,/<WorldDoor world="person" href="\/people"/);
});

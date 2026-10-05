import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalogs } from "../lib/i18n/catalogs.ts";

/**
 * The voice the founder approved on 2026-09-23, "the quiet club": few words,
 * never shouting, dry wit aimed at the world and never at the visitor, and
 * honesty as part of the style. What can be checked mechanically is checked
 * here, so the voice survives the next edit:
 *
 * - nothing on the marketing surface shouts: no exclamation marks, in any
 *   language;
 * - nothing borrows the language of gambling (MASTER_PLAN §14.5): the wit
 *   may say a position can be bought, never that anything can be won by
 *   chance or bet on;
 * - Czech speaks to the visitor as "ty" throughout the marketing surface, as
 *   the founder's own "Kam patříš?" does;
 * - the one witty line about money sits in front of the sponsored
 *   disclosures, never in place of them.
 */
const VOICE=["hero","discover","preparing","ambition","explore","empty","emptyDesc","gamesRule","joinTitle",
  "joinDesc","peopleHero","peopleEmpty","peopleOpening","disclosureLead","chooseTitle","chooseBusinessDesc",
  "choosePersonDesc","chooseLater","heroEyebrow","homeTitleA","homeTitleB","homeLede","claim","seeBoard",
  "foundingTitle","foundingLeft","foundingThen","foundingFull","foundingNow","foundingRule","emptyNote","emptyClaim","chooseBusinessDescSoon","chooseBusinessDescBare","foundingTitleShort","foundingTitleSoon",
  "foundingTitleBare","foundingSoon"] as const;
/** Legal and policy wording stays sober and is not held to the voice. */
const LEGAL=new Set(["disclosure","peopleDisclosure","prices","draft","draftDesc","termsText","privacyText",
  "adsText","eligibilityText","refundsText","verificationText","closed","closedDesc"]);

test("nothing on the marketing surface shouts, in any language",()=>{
  for(const [locale,catalog] of Object.entries(catalogs))
    for(const key of VOICE)assert.doesNotMatch(catalog[key],/[!¡！]/,`${locale}/${key}`);
});

test("the wit never borrows the language of gambling",()=>{
  const english=/\b(bets?|betting|wagers?|stakes?|jackpots?|lotter(y|ies)|odds|casinos?|gambl\w*|win big)\b/i;
  const czech=/(sázk|vsaď|vsadit|jackpot|loteri|kasin|hazard)/i;
  for(const [key,value] of Object.entries(catalogs.en))assert.doesNotMatch(value,english,`en/${key}`);
  for(const [key,value] of Object.entries(catalogs.cs))assert.doesNotMatch(value,czech,`cs/${key}`);
});

test("Czech speaks to the visitor as ty across the marketing surface",()=>{
  const formal=/\b(Vaše|Vaši|Váš|vaše|váš|vás|Vás|vám|Vám|vámi|můžete|budete|jste|Mějte|Zkuste|Prohlédněte|Představte|Buďte|Ověřte|Zvolte|Vstupte|Založte|otevřete|projděte|uvidíte|zvolte)\b/;
  for(const [key,value] of Object.entries(catalogs.cs)) {
    if(LEGAL.has(key))continue;
    assert.doesNotMatch(value,formal,`cs/${key}: "${value}"`);
  }
  assert.equal(catalogs.cs.chooseTitle,"Kam patříš?");
});

test("the line about money stands in front of each sponsored disclosure, never instead of it",()=>{
  for(const [locale,catalog] of Object.entries(catalogs)) {
    assert.ok(catalog.disclosureLead.length<120,`${locale}: a lead, not a paragraph`);
    assert.notEqual(catalog.disclosureLead,catalog.disclosure);
  }
  const board=readFileSync("components/sponsored-board.tsx","utf8");
  const people=readFileSync("app/people/page.tsx","utf8");
  assert.ok(board.indexOf("{t.disclosureLead}")>=0&&board.indexOf("{t.disclosureLead}")<board.indexOf("{t.disclosure}"));
  assert.ok(people.indexOf("{t.disclosureLead}")>=0&&people.indexOf("{t.disclosureLead}")<people.indexOf("{t.peopleDisclosure}"));
});

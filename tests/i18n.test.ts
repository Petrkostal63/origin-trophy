import test from "node:test";
import assert from "node:assert/strict";
import { catalogs } from "../lib/i18n/catalogs.ts";
import { en } from "../lib/i18n/en.ts";
import { chooseLocale, locales, isLocale } from "../lib/i18n/locales.ts";
import { parseCatalog } from "../lib/i18n/parse.ts";

test("all 20 language catalogs cover every public UI and draft-policy message",()=>{
  assert.equal(locales.length,20);
  const expected=Object.keys(en).sort();
  for(const [locale] of locales){
    assert.deepEqual(Object.keys(catalogs[locale]).sort(),expected,locale);
    for(const key of expected as (keyof typeof en)[]){
      const value=catalogs[locale][key];
      assert.ok(value.trim().length>0,locale+"/"+key);
      assert.ok(!/[\uFFFD]/.test(value),locale+"/"+key);
    }
    for(const key of ["disclosure","closedDesc","prices","verificationText","refundsText"] as const){
      assert.ok(catalogs[locale][key].length>10,locale+"/"+key);
      if(locale!=="en")assert.notEqual(catalogs[locale][key],en[key],locale+"/"+key);
    }
    assert.ok(new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"}).format(25));
  }
});
test("explicit preference wins; negotiation respects supported regions, quality and invalid input",()=>{
  assert.equal(chooseLocale("cs","de-DE"),"cs");
  assert.equal(chooseLocale(undefined,"fr-CA,cs;q=0.8"),"fr");
  assert.equal(chooseLocale(undefined,"xx,pt-BR;q=0.7,de;q=0.9"),"de");
  assert.equal(chooseLocale("invalid","ar-SA"),"ar");
  assert.equal(chooseLocale(undefined,"cs;q=0,en;q=1"),"en");
  assert.equal(chooseLocale(undefined,"ja;q=nope,ko;q=0.8"),"ko");
  assert.equal(chooseLocale(undefined,"xx"),"en");
  assert.equal(isLocale("<script>"),false);
  assert.throws(()=>parseCatalog("bad","language: Test"));
  assert.throws(()=>parseCatalog("bad","language: Test\nlanguage: Duplicate"));
});
test("homepage launch note no longer claims registration opens later in any catalog",()=>{
  // Account sign-up and Business applications are open; only payment remains closed.
  const staleClauses:Record<string,string>={
    en:"Registration and payments are not open", cs:"Registrace ani platby zatím nejsou otevřené",
    de:"Anmeldung öffnet später", fr:"Inscriptions à venir", es:"Inscripciones próximamente",
    pt:"Inscrições em breve", it:"Iscrizioni prossimamente", nl:"Registratie opent later",
    pl:"Rejestracja otworzy się później", uk:"Реєстрація відкриється пізніше", ru:"Регистрация откроется позже",
    tr:"Kayıt daha sonra açılacak", id:"Pendaftaran dibuka nanti", vi:"Đăng ký sẽ mở sau",
    zh:"注册稍后开放", ja:"登録は後日開始", ko:"등록은 추후 시작",
    ar:"التسجيل يفتح لاحقاً", hi:"पंजीकरण बाद में खुलेगा", bn:"নিবন্ধন পরে খুলবে",
  };
  assert.deepEqual(Object.keys(staleClauses).sort(),locales.map(([locale])=>locale).sort());
  for(const [locale] of locales){
    const note=catalogs[locale].preparing;
    assert.ok(!note.includes(staleClauses[locale]),locale);
    assert.ok(!note.includes("·"),locale+": hero note should be a single launch-preparation clause");
  }
});
test("the founding-entry description no longer says registration is still being prepared",()=>{
  // The homepage now shows joinDesc. Only the Czech copy ever carried the claim;
  // every other catalog was already a single sentence about sponsored visibility.
  assert.ok(!catalogs.cs.joinDesc.includes("registraci teprve připravujeme"));
  assert.ok(!catalogs.cs.joinDesc.includes("Níže najdete plánovaný postup"));
  for(const [locale] of locales)
    assert.ok(!/regist/i.test(catalogs[locale].joinDesc),locale+": joinDesc must not describe registration status");
});

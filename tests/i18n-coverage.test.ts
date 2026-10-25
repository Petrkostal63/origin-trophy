import { test } from "node:test";
import assert from "node:assert/strict";
import { locales } from "../lib/i18n/locales.ts";
import { humanCheckCopy } from "../lib/i18n/human-check.ts";
import { socialCopy } from "../lib/i18n/social-copy.ts";
import { profileCopy } from "../lib/i18n/profile-copy.ts";
import { reviewCopy } from "../lib/i18n/review.ts";
import { reentryCopy } from "../lib/i18n/reentry.ts";
import { topupCapCopy } from "../lib/i18n/topup-caps.ts";
import { overviewCopy } from "../lib/i18n/overview.ts";
import { launchAdminCopy } from "../lib/i18n/launch-admin.ts";
import { howCopy } from "../lib/i18n/how-it-works.ts";
import type { Locale } from "../lib/i18n/locales.ts";

/**
 * Every copy file that used to stop at Czech and English now covers all twenty
 * site languages (founder decision 2026-10-25): every key is present and
 * non-empty, and every {n}/{date} placeholder of the English survives.
 */
const copies:Record<string,(locale:string)=>object>={humanCheckCopy,socialCopy,profileCopy,reviewCopy,reentryCopy,topupCapCopy,overviewCopy,launchAdminCopy,
  howCopy:(locale:string)=>howCopy(locale as Locale).copy};
const flat=(value:unknown,prefix=""):[string,string][]=>typeof value==="string"?[[prefix,value]]
  :Object.entries(value as object).flatMap(([key,inner])=>flat(inner,prefix?`${prefix}.${key}`:key));

for(const [name,copy] of Object.entries(copies))
  test(`${name} covers every site language with every key and placeholder`,()=>{
    const en=new Map(flat(copy("en")));
    for(const [locale] of locales) {
      const strings=new Map(flat(copy(locale)));
      assert.deepEqual([...strings.keys()].sort(),[...en.keys()].sort(),`${name} ${locale}`);
      for(const [key,text] of strings) {
        assert.ok(text.trim().length>0,`${name} ${locale} ${key} is empty`);
        for(const placeholder of en.get(key)!.match(/\{(n|date)\}/g)??[])
          assert.ok(text.includes(placeholder),`${name} ${locale} ${key} lost ${placeholder}`);
      }
    }
  });

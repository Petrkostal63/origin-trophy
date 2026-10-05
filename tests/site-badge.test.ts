import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { siteBadge } from "../lib/site-badge.ts";
import { OT_MARK } from "../lib/brand-mark.ts";
import { catalogs } from "../lib/i18n/catalogs.ts";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=(file:string)=>fs.readFileSync(path.join(root,file),"utf8");

test("the badge carries the house's own ring, exactly as the brand file draws it",()=>{
  const svg=read("public/brand/ot-mark.svg");
  assert.ok(svg.includes(`<path d="${OT_MARK.path}"`));
  assert.ok(svg.includes(`<circle cx="${OT_MARK.centre.cx}" cy="${OT_MARK.centre.cy}" r="${OT_MARK.centre.r}" fill="${OT_MARK.centre.fill}"/>`));
  for(const [offset,colour] of OT_MARK.stops)assert.ok(svg.includes(`<stop offset="${offset}" stop-color="${colour}"/>`));
});

test("the badge says the place is sponsored, in the chosen language, and is never a seal",()=>{
  for(const [locale,t] of Object.entries(catalogs)){
    const badge=siteBadge({rank:3,label:t.position,rtl:locale==="ar"});
    assert.ok(badge.includes(">#3</tspan>"),locale);
    assert.ok(badge.includes(t.position.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")),locale);
  }
  assert.match(siteBadge({rank:3,label:catalogs.cs.position}),/Sponzorovaná pozice <tspan[^>]*>#3<\/tspan>/);
  const badge=siteBadge({rank:12,label:"Sponsored position"});
  assert.doesNotMatch(badge,/laurel|★|☆|crown|<image|xlink:href|href=|<script|on[a-z]+=/i,"a plain label: nothing fetched, nothing run, no award imagery");
  assert.equal((badge.match(/url\(/g)??[]).length,1,"only the ring's own gradient");
  // Untrusted-looking text is escaped; a longer label makes a wider badge.
  assert.ok(siteBadge({rank:1,label:"<b>x</b> & \"y\""}).includes("&lt;b&gt;x&lt;/b&gt; &amp; &quot;y&quot;"));
  const width=(svg:string)=>Number(svg.match(/width="(\d+)"/)![1]);
  assert.ok(width(siteBadge({rank:1,label:"Gesponserte Position im Weltranking der Unternehmen"}))>width(siteBadge({rank:1,label:"Sponsored"})));
  assert.match(siteBadge({rank:3,label:catalogs.ar.position,rtl:true}),/direction="rtl"/);
});

test("only a company on the board has a badge, embeddable anywhere, refreshed hourly; the profile offers it",()=>{
  const route=read("app/api/badge/[slug]/route.ts");
  assert.match(route,/if\(!company\)return new Response\("Company not found",\{status:404/);
  assert.match(route,/"Cache-Control":"public, max-age=3600"/);
  assert.match(route,/"Cross-Origin-Resource-Policy":"cross-origin"/);
  assert.match(route,/"Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox"/);
  assert.match(route,/const locale=isLocale\(lang\)\?lang:"en";/);
  assert.ok(read("app/companies/[slug]/page.tsx").includes("alt:`Origin Trophy — ${t.position} #${company.rank}`"));
  for(const [locale,t] of Object.entries(catalogs))for(const key of ["badgeTitle","badgeHelp","badgeCopy","badgeCopied"] as const)assert.ok(t[key]?.trim(),`${locale}.${key}`);
});

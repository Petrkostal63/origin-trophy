import test from "node:test";
import assert from "node:assert/strict";
import { publicBusinessSeo } from "../lib/business/profile-seo.ts";
import type { PublicBusinessProfile } from "../lib/business/public-profile.ts";

const profile=(overrides:Partial<PublicBusinessProfile>={}):PublicBusinessProfile=>({
  id:"company-1",
  slug:"acme-works",
  name:"Acme Works",
  country:"CZ",
  sector:"Manufacturing",
  summary:"We make things that last.",
  website:"https://acme.example",
  ...overrides,
});

test("public Business SEO uses stable profile facts, not sponsored rank state",()=>{
  const seo=publicBusinessSeo(profile());
  assert.equal(seo.title,"Acme Works — Origin Trophy");
  assert.equal(seo.description,"We make things that last.");
  assert.equal(seo.canonical,"https://origintrophy.com/companies/acme-works");
  assert.doesNotMatch(JSON.stringify(seo),/rank|support|#\d|paid/i);
});

test("an empty summary falls back to factual identity only",()=>{
  const seo=publicBusinessSeo(profile({summary:""}));
  assert.equal(seo.description,"Acme Works · CZ · Manufacturing — Origin Trophy");
});

test("metadata descriptions are compacted instead of publishing the full 1200-character profile copy",()=>{
  const summary=("Origin Trophy profile summary with useful company context. ").repeat(20).trim();
  const seo=publicBusinessSeo(profile({summary}));
  assert.ok(seo.description.length<=180);
  assert.ok(seo.description.endsWith("…"));
  assert.ok(summary.startsWith(seo.description.slice(0,-1)));
});

test("canonical URL encodes the profile slug rather than interpolating raw path data",()=>{
  const seo=publicBusinessSeo(profile({slug:"acme works"}));
  assert.equal(seo.canonical,"https://origintrophy.com/companies/acme%20works");
});

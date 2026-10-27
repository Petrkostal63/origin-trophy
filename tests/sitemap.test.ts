import test from "node:test";
import assert from "node:assert/strict";
import { robotsTxt, sitemapXml } from "../lib/sitemap.ts";

test("sitemap lists public pages, board countries and board companies only", () => {
  const xml=sitemapXml("https://x.test",[{slug:"a&b",country:"CZ"},{slug:"c",country:"CZ"}]);
  assert.match(xml,/<loc>https:\/\/x.test\/rankings\?country=CZ<\/loc>/);
  assert.equal(xml.match(/country=CZ/g)?.length,1);
  assert.match(xml,/companies\/a%26b/);
  assert.doesNotMatch(xml,/admin|account|operator/);
});

test("robots disallows private areas and points at the sitemap", () => {
  const text=robotsTxt("https://x.test");
  assert.match(text,/Disallow: \/admin/);
  assert.match(text,/Disallow: \/account/);
  assert.match(text,/Sitemap: https:\/\/x.test\/sitemap.xml/);
});

test("every listed policy is a real policy page", async () => {
  const { POLICY_SLUGS }=await import("../lib/legal/policies.ts");
  const { PUBLIC_PATHS }=await import("../lib/sitemap.ts");
  const listed=PUBLIC_PATHS.filter(path=>path.startsWith("/policies")).map(path=>path.split("/")[2]);
  assert.ok(!PUBLIC_PATHS.includes("/policies"),"no index page exists");
  for(const slug of listed)assert.ok(["terms","privacy",...POLICY_SLUGS].includes(slug as never),slug);
});

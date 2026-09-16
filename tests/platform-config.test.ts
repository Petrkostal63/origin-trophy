import {test} from "node:test";
import assert from "node:assert/strict";
import {readRuntimeConfig,safeTestRuntime} from "../lib/platform/config.ts";

test("runtime configuration is fail-closed and has a safe test profile",()=>{
  assert.equal(safeTestRuntime.RANKING_MODE,"test");
  assert.equal(safeTestRuntime.PAYOUTS_ENABLED,false);
  assert.equal(safeTestRuntime.PEOPLE_ENABLED,false);
  assert.equal(safeTestRuntime.GAMES_COMPETITIVE_ENABLED,false);
  assert.throws(()=>readRuntimeConfig({APP_ENV:"production",APP_BASE_URL:"http://origintrophy.com",RANKING_MODE:"live"}));
  assert.throws(()=>readRuntimeConfig({APP_ENV:"production",APP_BASE_URL:"https://evil.example",RANKING_MODE:"live"}));
  assert.throws(()=>readRuntimeConfig({APP_ENV:"production",APP_BASE_URL:"https://origintrophy.com",RANKING_MODE:"test"}));
  assert.throws(()=>readRuntimeConfig({PEOPLE_ENABLED:"true"}));
  const production=readRuntimeConfig({APP_ENV:"production",APP_BASE_URL:"https://origintrophy.com",RANKING_MODE:"live"});
  assert.equal(production.CAMPAIGN_ID,"preseason");
  assert.equal(production.RANKING_CURRENCY,"EUR");
});

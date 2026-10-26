import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseBrandAssetStore } from "../lib/business/brand-storage.ts";
import type { Database, Statement } from "../lib/preseason/repository.ts";

/**
 * D1 returns a BLOB column as a plain array of byte values (found in the local
 * end-to-end run of 2026-10-26: every stored logo answered 503). The store must
 * read that shape as the same bytes, and refuse anything that is not bytes.
 */
function database(bytes:unknown):Database {
  const statement:Statement={bind:()=>statement,
    async first<T>() { return {contentType:"image/png",byteSize:3,checksum:"c",bytes} as T; },
    async all<T>() { return {results:[] as T[]}; }};
  return {prepare:()=>statement,async batch() { return []; }};
}

test("a D1 byte array reads back as the stored bytes",async()=>{
  const object=await new DatabaseBrandAssetStore(database([1,2,255])).get("k");
  assert.deepEqual(object?.bytes,new Uint8Array([1,2,255]));
});

test("node:sqlite views still read; anything that is not bytes is refused",async()=>{
  assert.deepEqual((await new DatabaseBrandAssetStore(database(new Uint8Array([7]))).get("k"))?.bytes,new Uint8Array([7]));
  for(const bad of [[1,256],[1,-1],[1.5],["1"],"abc",null])
    assert.equal(await new DatabaseBrandAssetStore(database(bad)).get("k"),null,JSON.stringify(bad));
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { SHARE_WIDTH, SHARE_HEIGHT, shareCardPng } from "../lib/share-download.ts";

// The browser boundary is deliberately mocked here. These tests exercise the
// rasteriser's resource/error contract, not browser image-decoding fidelity.
for (const failure of ["none", "image", "context", "encode"] as const) {
  test(`4K download releases its SVG object URL (${failure})`, async t => {
    const revoked: string[] = []; let drawn = false;
    t.mock.method(URL, "createObjectURL", () => "blob:card-test");
    t.mock.method(URL, "revokeObjectURL", (url: string) => { revoked.push(url); });
    const descriptors = ["Image", "document"].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
    const canvas = {
      width: 0, height: 0,
      getContext: () => failure === "context" ? null : { drawImage(_image: unknown, x: number, y: number, w: number, h: number) {
        drawn = true; assert.deepEqual([x, y, w, h], [0, 0, 3840, 2016]);
      } },
      toBlob(callback: (blob: Blob | null) => void, type: string) { assert.equal(type, "image/png"); callback(failure === "encode" ? null : new Blob(["png"], { type })); },
    };
    Object.defineProperty(globalThis, "Image", { configurable: true, value: class {
      onload?: () => void; onerror?: () => void;
      set src(_value: string) { queueMicrotask(() => failure === "image" ? this.onerror?.() : this.onload?.()); }
    } });
    Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: (tag: string) => { assert.equal(tag, "canvas"); return canvas; } } });
    try {
      const work = shareCardPng(new Blob(["svg"], { type: "image/svg+xml" }));
      if (failure === "none") {
        assert.equal((await work).type, "image/png"); assert.equal(drawn, true);
        assert.equal(canvas.width, SHARE_WIDTH); assert.equal(canvas.height, SHARE_HEIGHT);
      } else { await assert.rejects(work, /^Error: share_(image|canvas|export)_unavailable$/); }
      assert.deepEqual(revoked, ["blob:card-test"]);
    } finally {
      for (const [key, descriptor] of descriptors) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else Reflect.deleteProperty(globalThis, key);
      }
    }
  });
}

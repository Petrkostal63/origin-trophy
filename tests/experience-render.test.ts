import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build } from "esbuild";
import { writeFile, unlink } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";

test("server rendering needs no browser APIs: trophy fallback is decorative, sound starts off, the original trophy render is available without WebGL", async () => {
  const output = await build({ stdin: { contents: 'export {TrophyArtifact} from "./components/trophy-artifact"; export {InterfaceSound} from "./components/interface-sound";',
    resolveDir: process.cwd(), loader: "tsx" }, bundle: true, write: false, format: "esm", platform: "node", target: "es2022", jsx: "automatic",
    external: ["react", "react-dom", "three"], tsconfig: "tsconfig.json" });
  const file = path.resolve(`.experience-test-${process.pid}.mjs`);
  await writeFile(file, output.outputFiles[0].text);
  try {
    const { TrophyArtifact, InterfaceSound } = await import(pathToFileURL(file).href);
    const html = renderToStaticMarkup(createElement("div", null, createElement(TrophyArtifact), createElement(TrophyArtifact),
      createElement(InterfaceSound, { label: "Zvuky rozhraní", unavailable: "Nedostupné" })));
    assert.equal((html.match(/class="artifact-render"/g) || []).length, 2);
    assert.doesNotMatch(html, /<canvas|<audio|<iframe|trophy-ready/);
    assert.match(html, /class="trophy-artifact" aria-hidden="true"/);
    assert.match(html, /aria-label="Zvuky rozhraní" aria-pressed="false"/);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal((html.match(/src="\/brand\/trophy-origin-v2.webp"/g)||[]).length,2);
  } finally { await unlink(file); }
});

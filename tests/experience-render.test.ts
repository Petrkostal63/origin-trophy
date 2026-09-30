import { worldLabels } from "../lib/i18n/experience.ts";
import { locales } from "../lib/i18n/locales.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build } from "esbuild";
import { writeFile, unlink } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";

test("server rendering needs no browser APIs: trophy fallback is decorative, sound starts off, the original trophy render is available without WebGL", async () => {
  const output = await build({ stdin: { contents: 'export {TrophyArtifact} from "./components/trophy-artifact"; export {InterfaceSound} from "./components/interface-sound"; export {OrbitalPlanet} from "./components/orbital-planet"; export {WorldHorizons} from "./components/world-horizons";',
    resolveDir: process.cwd(), loader: "tsx" }, bundle: true, write: false, format: "esm", platform: "node", target: "es2022", jsx: "automatic",
    external: ["react", "react-dom", "three"], tsconfig: "tsconfig.json" });
  const file = path.resolve(`.experience-test-${process.pid}.mjs`);
  await writeFile(file, output.outputFiles[0].text);
  try {
    const { TrophyArtifact, InterfaceSound, OrbitalPlanet, WorldHorizons } = await import(pathToFileURL(file).href);
    const html = renderToStaticMarkup(createElement("div", null, createElement(TrophyArtifact), createElement(TrophyArtifact),
      createElement(InterfaceSound, { label: "Zvuky rozhraní", unavailable: "Nedostupné" })));
    assert.equal((html.match(/class="artifact-render"/g) || []).length, 2);
    assert.doesNotMatch(html, /<canvas|<audio|<iframe|trophy-ready/);
    assert.match(html, /class="trophy-artifact" aria-hidden="true"/);
    assert.match(html, /aria-label="Zvuky rozhraní" aria-pressed="false"/);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal((html.match(/src="\/brand\/trophy-origin-v2.webp"/g)||[]).length,2);
    // The no-JS/reduced-motion first render has a decorative fallback and no
    // non-functional motion button. Future worlds never impersonate links.
    const planet=renderToStaticMarkup(createElement(OrbitalPlanet,{pause:"Pause",resume:"Resume"}));
    assert.match(planet,/class="planet-fallback" aria-hidden="true"/);
    assert.doesNotMatch(planet,/<button|<canvas|planet-ready/);
    for(const [locale] of locales){
      const worlds=renderToStaticMarkup(createElement(WorldHorizons,{locale}));
      assert.equal((worlds.match(/<li>/g)||[]).length,3);
      assert.doesNotMatch(worlds,/<button|<a[ >]|tabindex|<canvas/);
      for(const label of worldLabels[locale])assert.ok(label.trim(),locale);
      assert.ok(worlds.includes(worldLabels[locale][5]),locale);
    }
  } finally { await unlink(file); }
});

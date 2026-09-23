// Reproducible geographic backdrop; no invented company locations or activity.
import { writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const source = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson";
const response = await fetch(source);
if (!response.ok) throw new Error(`Natural Earth download failed: ${response.status}`);
const raw = await response.text();
const data = JSON.parse(raw);
const project = ([longitude, latitude]) => `${((longitude + 180) * 3).toFixed(2)},${((90 - latitude) * 3).toFixed(2)}`;
const paths = data.features.filter(f => f.properties.ADM0_A3 !== "ATA").map(f => {
  const polygons = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  return `<path d="${polygons.flatMap(p => p.map(r => `M${r.map(project).join("L")}Z`)).join("")}"/>`;
});
const sha = createHash("sha256").update(raw).digest("hex");
const write = (file, note, group) => writeFile(new URL(`../public/brand/${file}`, import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 450"><!-- ${note}Natural Earth 1:110m; equirectangular; Antarctica omitted; source SHA256 ${sha} --><g ${group}>${paths.join("")}</g></svg>\n`);
await write("world-map.svg", "", `fill="#111214" stroke="#727477" stroke-width=".6" stroke-linejoin="round"`);
// The same borders, stroke only. The hero masks its moving light with this
// file, so the light can only ever travel along real borders as a whole; it
// never marks a place, a company or an event.
await write("world-borders.svg", "Borders only, the hero's light mask; ", `fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"`);
console.log(`Generated ${paths.length} geographic features from Natural Earth.`);

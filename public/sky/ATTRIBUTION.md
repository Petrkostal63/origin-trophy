# The real sky — sources, licences and how each file was made

Every file in this directory is rebuilt from its original source by
`scripts/generate-sky-assets.mjs`, which refuses to run unless each source
matches the SHA-256 recorded there. Nothing is served from a third party at
runtime: visitors' browsers never contact NASA, CDS or anyone else.

## Stars — `stars.bin` (50,432 bytes)

- **Source:** Yale Bright Star Catalogue, 5th revised edition (Hoffleit &
  Warren, 1991), CDS catalogue V/50, `catalog.gz` (573,921 bytes).
  https://cdsarc.cds.unistra.fr/ftp/V/50/
- **Licence:** public domain.
- **SHA-256 of source:** `3dc44b1e90be8fbe5bcc7656032560f51275f985c7e3f783c9028e1838ec7bed`
- **Made by:** every star to visual magnitude 6.5 with a position (8,404), six
  bytes each: J2000 right ascension and declination, magnitude, B-V colour.
- **Checked:** Sirius, Vega, Polaris, Betelgeuse and Antares decode to within
  0.01 deg of the catalogue (`tests/sky-stars.test.ts`).

## City lights — `earth-night-4k.webp` (273,776 bytes, 4096 × 2048)

- **Source:** NASA Earth Observatory, *Black Marble 2016*, global 3 km mosaic,
  `BlackMarble_2016_3km.jpg` (8,106,233 bytes, 13500 × 6750).
  https://earthobservatory.nasa.gov/features/NightLights
- **Credit:** NASA Earth Observatory images by Joshua Stevens, using Suomi NPP
  VIIRS data from Miguel Román, NASA's Goddard Space Flight Center.
- **Licence:** NASA imagery, not copyrighted; used without NASA branding or
  endorsement.
- **SHA-256 of source:** `230aac448ae68c358be433dd518888cccb3a85ccf66f7b44326441c324ad6725`
- **Note:** the map carries a blue base of moonlit land, ocean and ice under
  the lights; the renderer keeps only the warm light above it.

## Day side — `earth-day-4k.webp` (2,156,908 bytes, 4096 × 2048)

- **Source:** NASA Blue Marble composite, documented in `public/brand/ATTRIBUTION.md`
  (the 4096 × 2048 derivative, SHA-256
  `2f953224c131dd58fc712909b9d65e5ec58c03124467eedc08470cf67b9fc4ec`).
- **Credit:** NASA Goddard Space Flight Center; Reto Stöckli; Robert Simmon.
- **Licence:** NASA imagery, not copyrighted.
- The 2048 × 1024 `public/brand/earth-blue-marble.webp` is shown first and this
  replaces it once decoded.

## Moon — `moon-1k.webp` (81,786 bytes, 1024 × 512)

- **Source:** NASA Scientific Visualization Studio, *CGI Moon Kit* (SVS 4720),
  LRO colour map `lroc_color_poles_2k.tif` (3,339,438 bytes, 2048 × 1024).
  https://svs.gsfc.nasa.gov/4720
- **Credit:** NASA's Scientific Visualization Studio; LRO/LROC team.
- **Licence:** NASA imagery, not copyrighted.
- **SHA-256 of source:** `13b797422e8c4b8607ff2b2623ac3a046a6da0132d567c2d272d92fad7052c4a`

## Mars — `mars-1k.webp` (75,830 bytes, 1024 × 512)

- **Source:** Solar System Scope, `2k_mars.jpg` (750,547 bytes, 2048 × 1024),
  based on NASA elevation and imagery data.
  https://www.solarsystemscope.com/textures/
- **Licence:** Creative Commons Attribution 4.0 International (CC BY 4.0).
  **Attribution required:** "Mars texture: Solar System Scope, CC BY 4.0."
- **SHA-256 of source:** `2d187f3e77a98eaa8cea5f4cc722f633c122ef170b9e94ace6b5fb6cbc3f8e01`

## Milky Way — `milky-way-2k.webp` (7,574 bytes, 2048 × 1024)

- **Source:** Solar System Scope, `8k_stars_milky_way.jpg` (1,905,513 bytes,
  8192 × 4096). https://www.solarsystemscope.com/textures/
- **Licence:** Creative Commons Attribution 4.0 International (CC BY 4.0).
  **Attribution required:** "Milky Way texture: Solar System Scope, CC BY 4.0."
- **SHA-256 of source:** `1fd005ddd6d53364cc5106e0121b83fd3bca236b1503f6b51f5501d9d51eafaf`
- **Made by:** a 9-pixel median at full resolution removes the baked-in stars
  (the catalogue draws them, sharper), then a resize and a soft blur leave only
  the diffuse band.
- **Orientation was measured, not assumed:** Galactic coordinates, centre at
  the middle, longitude increasing leftwards, north at the bottom. The 500
  brightest catalogue stars matched point sources in the image 498 times in that
  orientation and 32-38 times in each of the other three.

## Derived images - `moon-orb.webp`, `mars-orb.webp`, `world-night.webp`

Made from the maps above by `scripts/generate-sky-derivatives.mjs`, which
checks each input against its SHA-256 before it runs. Same sources, credits
and licences as the maps they come from; the Mars globe is a further
modification of the CC BY 4.0 texture and is covered by the same credit.

- `moon-orb.webp` (180 x 180): the Moon’s near side, an orthographic view of
  `moon-1k.webp`.
- `mars-orb.webp` (180 x 180): Mars seen from slightly above its equator, from
  `mars-1k.webp`.
- `world-night.webp` (1620 x 675): `earth-night-4k.webp` cropped to 90 N - 60 S,
  the exact frame of `public/brand/world-map.svg`, so the borders drawn over
  it fall on the coastlines; the dark ocean is made transparent, so the map
  lies on the page instead of in a box.

## Attribution on the site

The two CC BY 4.0 textures require visible credit. It is in the site footer on
every page (`components/site-footer.tsx`): the source names, the licence with a
link, and that the textures were modified.

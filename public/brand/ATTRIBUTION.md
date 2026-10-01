# Geographic backdrop

world-map.svg is generated from Natural Earth 1:110m Admin 0 Countries:
https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson

Natural Earth data is public domain: https://www.naturalearthdata.com/about/terms-of-use/
Generated with scripts/generate-world-map.mjs using an equirectangular projection;
Antarctica omitted for this decorative framing. Input SHA-256 is embedded in the SVG.
Boundaries are geographic context, not company locations or an endorsement of territorial claims.
The map deliberately contains no simulated activity.

world-borders.svg is the same boundaries, stroke only, written by the same script from the
same input. The homepage uses it as a mask for a slow light that crosses all borders at once:
an ambient effect, never a marker on a country, a company or an event.

# NASA Blue Marble Earth (September 30 design follow-up)

Source: https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/
Credit: NASA Goddard Space Flight Center; Reto Stöckli; Robert Simmon.
Satellite-derived composite published in 2002, not live imagery or weather.
NASA media guidance: https://www.nasa.gov/nasa-brand-center/images-and-media/
No NASA logo or endorsement is used. Assets are served locally, without visitor
requests to NASA or a third-party image service.

- earth-blue-marble.webp (402002 bytes)
  Source: https://assets.science.nasa.gov/dynamicimage/assets/science/esd/eo/content-feature/bluemarble/images/land_ocean_ice_cloud_2048.jpg?w=2048&h=1024&fit=clip
  Conversion: 2048 × 1024, WebP quality 82; full equirectangular image, no recolouring
  SHA-256: 096a568394f5d6c73bc3cebec238d4b3f2fc5b894f0143adf27b0338ac3b1b48
- earth-blue-marble-globe.webp (141016 bytes)
  Source: https://assets.science.nasa.gov/dynamicimage/assets/science/esd/eo/content-feature/bluemarble/images/globe_east_2048.jpg
  Conversion: 1280 × 1280 source resized to 900 × 900, WebP quality 86; no recolouring
  SHA-256: e37066aa53be90b700ebee0efd9cdb956af216f127445b487cc163cb202c9e20

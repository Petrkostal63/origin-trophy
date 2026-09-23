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

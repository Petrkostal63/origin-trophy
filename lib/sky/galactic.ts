import type { Vec3 } from "./ephemeris.ts";

/**
 * Equatorial (J2000/ICRS) to Galactic coordinates, the Hipparcos rotation
 * (ESA 1997, vol. 1 sec. 1.5.3). The rows are the Galactic axes written in ICRS.
 *
 * It is needed because the Milky Way map is drawn in Galactic coordinates, so
 * the scene has to know, for every direction, where it falls on that map.
 * Checked against the Yale catalogue's own Galactic coordinates for all 9,096
 * stars: mean error 14 arcseconds, which is the catalogue's own rounding.
 */
export const EQUATORIAL_TO_GALACTIC=[
  [-0.0548755604,-0.8734370902,-0.4838350155],
  [0.4941094279,-0.4448296300,0.7469822445],
  [-0.8676661490,-0.1980763734,0.4559837762],
] as const;

const DEG=180/Math.PI;

/**
 * A scene-frame direction to Galactic longitude and latitude, degrees. The
 * scene puts the celestial pole on +Y and right ascension towards -Z, so the
 * ICRS vector is (x, -z, y).
 */
export function galacticFromScene([x,y,z]:Vec3):{l:number;b:number} {
  const r=[x,-z,y];
  const [gx,gy,gz]=EQUATORIAL_TO_GALACTIC.map(row=>row[0]*r[0]+row[1]*r[1]+row[2]*r[2]);
  return {l:((Math.atan2(gy,gx)*DEG)%360+360)%360,b:Math.asin(Math.max(-1,Math.min(1,gz)))*DEG};
}

/**
 * Where a Galactic direction lands on public/sky/milky-way-2k.webp, as texture
 * coordinates with v measured down from the top row.
 *
 * Not assumed from a convention: measured. With the Galactic centre at the
 * middle of the image (the band's brightest column, ten times the anticentre),
 * the 500 brightest catalogue stars were matched against point sources in the
 * source image under all four orientations. Longitude increasing leftwards with
 * north at the bottom matched 498 of 500; every other orientation matched 32-38,
 * which is chance. The Magellanic Clouds then sit exactly where this predicts.
 */
export function milkyWayUV({l,b}:{l:number;b:number}):{u:number;v:number} {
  return {u:((((180-l)/360)%1)+1)%1,v:0.5+b/180};
}

/** The same mapping for the fragment shader, which needs it per pixel. */
export const MILKY_WAY_GLSL=`
const mat3 EQ_TO_GAL = mat3(
  ${EQUATORIAL_TO_GALACTIC[0][0]}, ${EQUATORIAL_TO_GALACTIC[1][0]}, ${EQUATORIAL_TO_GALACTIC[2][0]},
  ${EQUATORIAL_TO_GALACTIC[0][1]}, ${EQUATORIAL_TO_GALACTIC[1][1]}, ${EQUATORIAL_TO_GALACTIC[2][1]},
  ${EQUATORIAL_TO_GALACTIC[0][2]}, ${EQUATORIAL_TO_GALACTIC[1][2]}, ${EQUATORIAL_TO_GALACTIC[2][2]});
vec2 milkyWayUV(vec3 d) {
  vec3 g = EQ_TO_GAL * vec3(d.x, -d.z, d.y);
  float l = atan(g.y, g.x);
  float b = asin(clamp(g.z, -1.0, 1.0));
  return vec2(fract(0.5 - l / 6.28318530718), 0.5 + b / 3.14159265359);
}`;

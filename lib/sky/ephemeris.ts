/**
 * Where the Sun, the Moon and Mars actually are, right now.
 *
 * The sky on the homepage is not decoration pretending to be the sky. Every
 * direction in it is computed for the visitor's current moment from published
 * orbital theory, so the lit half of the Earth is the half that is in daylight,
 * the Moon shows the phase it shows tonight, and Mars sits among the stars
 * where a telescope would find it.
 *
 * Accuracy is about half a degree, which is below what anyone can see at the
 * scale the scene is drawn - the Sun and the Moon are each half a degree wide:
 *
 * - Sun: the Astronomical Almanac low-precision series, ~0.01 deg.
 * - Moon: the Almanac low-precision lunar series, ~0.3 deg in longitude.
 * - Mars and the Earth: E. M. Standish's JPL Keplerian elements for 1800-2050,
 *   a few arcminutes over this century.
 *
 * Directions are true; distances are not drawn to scale, because at true scale
 * the Moon would sit sixty Earth-radii away and Mars would be an invisible
 * point. The scene compresses distance and keeps direction.
 *
 * Everything is returned in one frame - equatorial, north celestial pole along
 * +Y, the vernal equinox along +X, right ascension increasing towards -Z - which
 * is the frame three.js's default sphere texture already lives in once it is
 * turned by the sidereal time. Stars in J2000 coordinates drop straight in.
 */

const DEG=Math.PI/180;
const J2000=2451545.0;

export type Vec3=readonly [number,number,number];

/** Julian Date for a timestamp in milliseconds since the Unix epoch (UTC). */
export const julianDate=(ms:number)=>ms/86_400_000+2440587.5;

const wrap360=(deg:number)=>((deg%360)+360)%360;
const wrap180=(deg:number)=>{const w=wrap360(deg);return w>180?w-360:w;};

/** Mean obliquity of the ecliptic, degrees. */
const obliquity=(jd:number)=>23.439-0.0000004*(jd-J2000);

/** A unit vector in the scene frame for a right ascension and declination, radians. */
export function equatorialVector(ra:number,dec:number):Vec3 {
  const c=Math.cos(dec);
  return [c*Math.cos(ra),Math.sin(dec),-c*Math.sin(ra)];
}

/** Ecliptic longitude/latitude (radians) to right ascension/declination (radians). */
function eclipticToEquatorial(lon:number,lat:number,jd:number):{ra:number;dec:number} {
  const e=obliquity(jd)*DEG;
  const sinDec=Math.sin(lat)*Math.cos(e)+Math.cos(lat)*Math.sin(e)*Math.sin(lon);
  const ra=Math.atan2(Math.sin(lon)*Math.cos(e)-Math.tan(lat)*Math.sin(e),Math.cos(lon));
  return {ra,dec:Math.asin(Math.max(-1,Math.min(1,sinDec)))};
}

/**
 * Greenwich mean sidereal time, radians: how far the Earth has turned against
 * the stars. The Earth mesh is rotated about +Y by exactly this.
 */
export function siderealTime(jd:number):number {
  return wrap360(280.46061837+360.98564736629*(jd-J2000))*DEG;
}

export type SunPosition={lon:number;ra:number;dec:number;distanceAu:number;
  /** The point on the Earth with the Sun directly overhead, degrees. */
  subsolar:{lat:number;lon:number}};

export function sun(jd:number):SunPosition {
  const n=jd-J2000;
  const L=280.460+0.9856474*n;
  const g=(357.528+0.9856003*n)*DEG;
  const lon=wrap360(L+1.915*Math.sin(g)+0.020*Math.sin(2*g))*DEG;
  const distanceAu=1.00014-0.01671*Math.cos(g)-0.00014*Math.cos(2*g);
  const {ra,dec}=eclipticToEquatorial(lon,0,jd);
  const subsolarLon=wrap180((ra-siderealTime(jd))/DEG);
  return {lon,ra,dec,distanceAu,subsolar:{lat:dec/DEG,lon:subsolarLon}};
}

export type MoonPosition={lon:number;lat:number;ra:number;dec:number;distanceKm:number;
  /** Fraction of the disc lit as seen from the Earth, 0 = new, 1 = full. */
  illumination:number;
  /** True while the lit fraction is growing - the Moon is waxing. */
  waxing:boolean};

const EARTH_RADIUS_KM=6378.14;

export function moon(jd:number):MoonPosition {
  const T=(jd-J2000)/36525;
  const s=(a:number,b:number)=>Math.sin((a+b*T)*DEG);
  const c=(a:number,b:number)=>Math.cos((a+b*T)*DEG);
  const lonDeg=218.32+481267.881*T
    +6.29*s(135.0,477198.87)-1.27*s(259.3,-413335.36)+0.66*s(235.7,890534.22)
    +0.21*s(269.9,954397.74)-0.19*s(357.5,35999.05)-0.11*s(186.5,966404.03);
  const latDeg=5.13*s(93.3,483202.02)+0.28*s(228.2,960400.89)
    -0.28*s(318.3,6003.15)-0.17*s(217.6,-407332.21);
  const parallax=0.9508+0.0518*c(135.0,477198.87)+0.0095*c(259.3,-413335.36)
    +0.0078*c(235.7,890534.22)+0.0028*c(269.9,954397.74);
  const lon=wrap360(lonDeg)*DEG, lat=latDeg*DEG;
  const {ra,dec}=eclipticToEquatorial(lon,lat,jd);
  // The phase angle is, to well within what can be drawn, the supplement of the
  // Moon's elongation from the Sun.
  const sunLon=sun(jd).lon;
  const elongation=Math.acos(Math.max(-1,Math.min(1,Math.cos(lat)*Math.cos(lon-sunLon))));
  return {lon,lat,ra,dec,distanceKm:EARTH_RADIUS_KM/Math.sin(parallax*DEG),
    illumination:(1-Math.cos(elongation))/2,
    waxing:Math.sin(lon-sunLon)>0};
}

type Elements={a:number;e:number;I:number;L:number;peri:number;node:number};
/** Standish, JPL, "Keplerian Elements for Approximate Positions of the Major Planets", table 1. */
const EARTH_MOON_BARYCENTRE:[Elements,Elements]=[
  {a:1.00000261,e:0.01671123,I:-0.00001531,L:100.46457166,peri:102.93768193,node:0.0},
  {a:0.00000562,e:-0.00004392,I:-0.01294668,L:35999.37244981,peri:0.32327364,node:0.0},
];
const MARS:[Elements,Elements]=[
  {a:1.52371034,e:0.09339410,I:1.84969142,L:-4.55343205,peri:-23.94362959,node:49.55953891},
  {a:0.00001847,e:0.00007882,I:-0.00813131,L:19140.30268499,peri:0.44441088,node:-0.29257343},
];

/** Heliocentric ecliptic position (J2000 ecliptic), astronomical units. */
function heliocentric([at,rate]:[Elements,Elements],T:number):Vec3 {
  const a=at.a+rate.a*T, e=at.e+rate.e*T, I=(at.I+rate.I*T)*DEG;
  const L=at.L+rate.L*T, peri=at.peri+rate.peri*T, node=(at.node+rate.node*T)*DEG;
  const w=(peri-at.node-rate.node*T)*DEG;
  const M=wrap180(L-peri)*DEG;
  let E=M+e*Math.sin(M);
  for(let i=0;i<8;i++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  const x=a*(Math.cos(E)-e), y=a*Math.sqrt(1-e*e)*Math.sin(E);
  const cw=Math.cos(w),sw=Math.sin(w),cn=Math.cos(node),sn=Math.sin(node),ci=Math.cos(I),si=Math.sin(I);
  return [
    (cw*cn-sw*sn*ci)*x+(-sw*cn-cw*sn*ci)*y,
    (cw*sn+sw*cn*ci)*x+(-sw*sn+cw*cn*ci)*y,
    (sw*si)*x+(cw*si)*y,
  ];
}

export type PlanetPosition={lon:number;lat:number;ra:number;dec:number;distanceAu:number};

/**
 * General precession in longitude, degrees per Julian century. The Keplerian
 * elements are referred to the J2000 ecliptic while the Sun, the Moon and the
 * sidereal time are of date, so Mars is carried forward by this to share their
 * frame. Left out, it shows up as a bias that grows by half a degree a century -
 * which the opposition tests caught before this was added.
 */
const PRECESSION_DEG_PER_CENTURY=1.3969713;

/** Mars as seen from the Earth, in the ecliptic of date. */
export function mars(jd:number):PlanetPosition {
  const T=(jd-J2000)/36525;
  const [mx,my,mz]=heliocentric(MARS,T), [ex,ey,ez]=heliocentric(EARTH_MOON_BARYCENTRE,T);
  const x=mx-ex, y=my-ey, z=mz-ez;
  const lon=wrap360(Math.atan2(y,x)/DEG+PRECESSION_DEG_PER_CENTURY*T)*DEG, lat=Math.atan2(z,Math.hypot(x,y));
  const {ra,dec}=eclipticToEquatorial(lon,lat,jd);
  return {lon,lat,ra,dec,distanceAu:Math.hypot(x,y,z)};
}

/** Angular separation between two ecliptic positions, degrees. */
export function separation(a:{lon:number;lat?:number},b:{lon:number;lat?:number}):number {
  const la=a.lat??0, lb=b.lat??0;
  const cos=Math.sin(la)*Math.sin(lb)+Math.cos(la)*Math.cos(lb)*Math.cos(a.lon-b.lon);
  return Math.acos(Math.max(-1,Math.min(1,cos)))/DEG;
}

/** The whole sky for one instant, in the scene frame. */
export function skyAt(ms:number) {
  const jd=julianDate(ms);
  const s=sun(jd), m=moon(jd), p=mars(jd);
  return {
    jd,
    siderealTime:siderealTime(jd),
    sun:{...s,direction:equatorialVector(s.ra,s.dec)},
    moon:{...m,direction:equatorialVector(m.ra,m.dec)},
    mars:{...p,direction:equatorialVector(p.ra,p.dec)},
  };
}

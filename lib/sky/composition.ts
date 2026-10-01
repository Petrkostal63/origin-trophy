import type { Vec3 } from "./ephemeris.ts";

/**
 * Where the camera stands.
 *
 * Every direction in the scene is real; the viewpoint is the one thing chosen,
 * and it is chosen by one rule: frame the Moon. The camera stands roughly
 * opposite the Moon so it hangs in the background beside the Earth, turned just
 * far enough that the Earth does not hide it - and turned towards the
 * terminator, the line between day and night, rather than into full daylight.
 *
 * That last choice is the point of the whole sky. A fully lit Earth is a
 * photograph; the terminator is the present tense. It is where the Sun is
 * rising and setting right now, and the city lights on the far side of it are
 * the ones switched on tonight. Leaning into daylight - the first version -
 * showed a flawless full Earth near every full Moon and no night at all.
 *
 * Everything else then falls where it really is, so the picture changes with
 * the sky: at full Moon the camera is on the Sun's side and the Earth is fully
 * lit; at new Moon it looks at the night side, city lights on, with the Sun
 * behind the planet. The page looks different every day because the sky is.
 *
 * Distances are in Earth radii and compressed for display; sizes and
 * directions are true.
 */

export const EARTH_RADIUS=1;
/** The Moon's true radius in Earth radii. Its distance is what is compressed. */
export const MOON_RADIUS=0.2727;
/** Sixty Earth radii in reality; eleven here, so it stays in the same frame. */
export const MOON_DISPLAY_DISTANCE=11;
/** Mars's true radius in Earth radii. */
export const MARS_RADIUS=0.532;
/** Tens of thousands of Earth radii in reality; far enough here to be clearly beyond the Moon. */
export const MARS_DISPLAY_DISTANCE=64;

export type View={position:Vec3;target:Vec3;up:Vec3};

const add=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const scale=(a:Vec3,s:number):Vec3=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a:Vec3):Vec3=>{const l=Math.hypot(...a);return l>0?scale(a,1/l):[0,1,0];};
/** Angle between two directions, radians, stable for small angles. */
export const angleBetween=(a:Vec3,b:Vec3)=>Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));

/**
 * @param moon unit direction to the Moon, geocentric
 * @param sun unit direction to the Sun
 * @param distance camera distance from the Earth's centre
 * @param halfFov half the field of view along the Earth-Moon line, radians
 * @param portrait on a tall screen, roll the view so the Moon stands above the
 *   Earth instead of beside it - the long axis of the screen is then the one
 *   the pair is laid along. Only the roll changes; every direction stays true.
 * @param centred aim at the Earth itself, so it stands in the middle of the
 *   screen with the Moon above it, rather than the pair sharing the middle.
 *   The camera stands where it would anyway, so the light and every direction
 *   are unchanged; only where the frame points is different.
 */
export function composeView(moon:Vec3,sun:Vec3,distance:number,halfFov:number,portrait=false,centred=false):View {
  const m=norm(moon);
  // The side to swing towards: away from the Sun's direction, with the Moon's
  // part removed, so the camera turns towards the night side and the
  // terminator comes into view. At exact full or new Moon that vanishes, and
  // north stands in for it.
  let u=sub(sun,scale(m,dot(sun,m)));
  if(Math.hypot(...u)<1e-3)u=sub([0,1,0],scale(m,m[1]));
  u=scale(norm(u),-1);

  const moonAt=scale(m,MOON_DISPLAY_DISTANCE);
  const earthRadius=Math.asin(Math.min(1,EARTH_RADIUS/distance));
  const moonRadius=Math.asin(Math.min(1,MOON_RADIUS/Math.max(distance,MOON_DISPLAY_DISTANCE-distance)));
  // Clear of the Earth's limb by a margin, but inside the frame. Aimed at the
  // Earth, the Moon has only half the frame; shared, the pair spans all of it.
  const wanted=Math.min(earthRadius+moonRadius+0.09,centred?halfFov:halfFov*1.55);

  const cameraAt=(beta:number)=>scale(norm(add(scale(m,-Math.cos(beta)),scale(u,Math.sin(beta)))),distance);
  const apparent=(beta:number)=>{const c=cameraAt(beta);return angleBetween(sub([0,0,0],c),sub(moonAt,c));};
  // The Moon's apparent offset from the Earth grows with the swing, so bisect.
  let lo=0, hi=Math.PI*0.45;
  for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(apparent(mid)<wanted)lo=mid;else hi=mid;}
  const position=cameraAt((lo+hi)/2);

  // Aim between the two so both sit in the frame, weighted to the Earth - or,
  // centred, at the Earth alone.
  const toEarth=norm(sub([0,0,0],position)), toMoon=norm(sub(moonAt,position));
  const aim=centred?toEarth:norm(add(scale(toEarth,0.62),scale(toMoon,0.38)));
  const target=add(position,scale(aim,distance));
  // North up, as nearly as the view allows - or, on a tall screen, the Moon up.
  const along=portrait?sub(toMoon,toEarth):[0,1,0] as Vec3;
  const up=norm(sub(along,scale(aim,dot(along,aim))));
  return {position,target,up};
}

/** How far outside the frame a view pushes anything, radians; zero or less means it all fits. */
export function overflow(view:View,moon:Vec3,halfFov:number):number {
  const aim=norm(sub(view.target,view.position));
  const toEarth=sub([0,0,0],view.position), toMoon=sub(scale(norm(moon),MOON_DISPLAY_DISTANCE),view.position);
  const earthEdge=angleBetween(aim,toEarth)+Math.asin(Math.min(1,EARTH_RADIUS/Math.hypot(...toEarth)));
  const moonEdge=angleBetween(aim,toMoon)+Math.asin(Math.min(1,MOON_RADIUS/Math.hypot(...toMoon)));
  return Math.max(earthEdge,moonEdge)-halfFov;
}

/**
 * The nearest camera distance at which the Earth and the Moon both fit.
 * A narrow screen pulls the camera back; nothing is cropped away.
 *
 * On a portrait screen pass `across`, the half field of view across the
 * screen: the pair is then laid along the tall axis, and only the Earth's own
 * width has to fit across. Without it the pair had to fit across a phone's
 * narrow width, which pushed the Earth small and into the text.
 *
 * `centred` stands the Earth in the middle of the screen (see composeView);
 * the camera then pulls back until the Moon fits above it.
 */
export function framedView(moon:Vec3,sun:Vec3,halfFov:number,nearest=4.6,across?:number,centred=false):View&{distance:number} {
  const portrait=across!==undefined;
  const fits=(view:View,distance:number)=>overflow(view,moon,halfFov*0.94)<=0
    &&(!portrait||Math.asin(Math.min(1,EARTH_RADIUS/distance))<=across*0.92);
  let distance=nearest;
  for(let i=0;i<40;i++) {
    const view=composeView(moon,sun,distance,halfFov,portrait,centred);
    if(fits(view,distance))return {...view,distance};
    distance*=1.08;
  }
  return {...composeView(moon,sun,distance,halfFov,portrait,centred),distance};
}

/**
 * The origin: the first seconds of the arrival, from a single point of light
 * to the real sky.
 *
 * Origin Trophy is named for a beginning, so the arrival starts at the
 * beginning of everything - a point, a flash, a galaxy forming - and then flies
 * into the real sky of this moment, down to the real Earth, while the count
 * falls from eight billion to one. It is an artistic metaphor, stated as such
 * in the design direction; everything after the dive is real.
 *
 * It lives inside the same six-point-four seconds the arrival already had:
 * a longer opening is a longer wait, and people skip waits.
 *
 * Every function here is pure and takes seconds since the arrival began, so
 * the sequence can be tested without a GPU and scrubbed without a clock.
 */

export const ORIGIN={
  /** The singularity: a single gold point. */
  bang:0.55,
  /** The flash is brightest here. */
  flashPeak:0.68,
  /** Streaks of light fly out and are gone by here. */
  streaksEnd:1.6,
  /** The cloud settles into a spiral galaxy between these. */
  settleStart:1.0,
  settleEnd:2.3,
  /** The camera dives into the galaxy between these... */
  diveStart:2.4,
  diveEnd:3.4,
  /** ...and the real sky and the Earth take over from here. */
  realSky:2.8,
} as const;

const clamp=(v:number)=>Math.min(1,Math.max(0,v));
/** Hermite smoothstep, as GLSL's. */
export const smoothstep=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};

export type OriginState={
  /** 0 before the bang, 1 after: particles leave the singularity. */
  burst:number;
  /** How far the cloud has settled into the galaxy, 0..1. */
  settle:number;
  /** Brightness of the flash, 0..1, peaking once. */
  flash:number;
  /** Brightness of the light streaks, 0..1. */
  streaks:number;
  /** How far into the dive, 0..1: the galaxy rushes towards the camera. */
  dive:number;
  /** Opacity of the whole origin, 0..1; gone after the dive. */
  visible:number;
  /** How much of the real sky - stars, Milky Way, Sun - is showing, 0..1. */
  sky:number;
  /** Whether the Earth, the Moon and Mars are drawn yet. */
  bodies:boolean;
};

/** The state of the origin at `t` seconds; Infinity (or anything past it) is the real sky alone. */
export function originState(t:number):OriginState {
  const time=Number.isFinite(t)?Math.max(0,t):Infinity;
  if(time===Infinity)return {burst:1,settle:1,flash:0,streaks:0,dive:1,visible:0,sky:1,bodies:true};
  const flash=time<ORIGIN.bang?0:time<ORIGIN.flashPeak
    ?smoothstep(ORIGIN.bang,ORIGIN.flashPeak,time)
    :Math.exp(-(time-ORIGIN.flashPeak)*3.4);
  return {
    burst:smoothstep(ORIGIN.bang,ORIGIN.bang+0.06,time),
    settle:smoothstep(ORIGIN.settleStart,ORIGIN.settleEnd,time),
    flash,
    streaks:time<ORIGIN.bang?0:1-smoothstep(ORIGIN.bang+0.3,ORIGIN.streaksEnd,time),
    dive:smoothstep(ORIGIN.diveStart,ORIGIN.diveEnd,time),
    visible:1-smoothstep(ORIGIN.diveEnd-0.35,ORIGIN.diveEnd,time),
    sky:smoothstep(ORIGIN.realSky-0.2,ORIGIN.diveEnd,time),
    bodies:time>=ORIGIN.realSky,
  };
}

export const GALAXY={
  /** Spiral arms. */
  branches:4,
  /** How tightly the arms wind: 1/tan of an 18 degree pitch, as in real spirals. */
  wind:1/Math.tan(18*Math.PI/180),
  /** Where the arms begin, as a fraction of the disc's radius. */
  start:0.05,
  /** Share of the particles in the central bulge rather than the arms. */
  bulge:0.12,
} as const;

/** Angle an arm's spine has wound through at radius `r` - a logarithmic spiral, the shape real galaxies have. */
export const armAngle=(r:number)=>Math.log(Math.max(r,GALAXY.start)/GALAXY.start)*GALAXY.wind;

/**
 * A spiral galaxy as positions within a unit disc, three floats a particle.
 *
 * Logarithmic arms from a few branches, with scatter that tightens towards
 * the plane and grows with a power curve, so the arms are crisp near their
 * spines and dissolve at the edges; and a small bright bulge at the centre.
 * Deterministic for a seed, so the galaxy is the same shape on every visit.
 */
export function galaxyLayout(count:number,seed=0x0719):Float32Array {
  let state=seed>>>0||1;
  const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
  const gauss=()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(2*Math.PI*random());
  const SCATTER=0.16, POWER=2.8;
  const out=new Float32Array(count*3);
  for(let i=0;i<count;i++) {
    if(random()<GALAXY.bulge) {
      out[i*3]=gauss()*0.075; out[i*3+1]=gauss()*0.05; out[i*3+2]=gauss()*0.075;
      continue;
    }
    const r=GALAXY.start+(1-GALAXY.start)*Math.pow(random(),1.5);
    const a=(i%GALAXY.branches)/GALAXY.branches*Math.PI*2+armAngle(r);
    const off=(axis:number)=>Math.pow(random(),POWER)*(random()<0.5?-1:1)*SCATTER*(0.12+r)*axis;
    out[i*3]=Math.cos(a)*r+off(1);
    out[i*3+1]=off(0.3);
    out[i*3+2]=Math.sin(a)*r+off(1);
  }
  return out;
}

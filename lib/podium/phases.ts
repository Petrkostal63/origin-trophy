/**
 * Concept A's timeline (app/preview/podium): how far through the scroll the
 * visitor is decides what the podium shows. Pure numbers, shared by the
 * WebGL scene and the HTML labels so both always agree.
 *
 * Order of the rise: second place, then first, then third - the order the
 * ceremony reads left to right. Then a light sweeps across, then the names.
 */
export const clamp01=(x:number)=>Math.min(1,Math.max(0,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t);};

/** Visual left-to-right order of the pedestals, by rank. */
export const PODIUM_ORDER=[2,1,3] as const;
/** Pedestal heights in scene units, by rank. */
export const PODIUM_HEIGHT:Record<number,number>={1:2.1,2:1.5,3:1.1};

/** When each rank starts and ends rising, as fractions of the whole scroll. */
const RISE:Record<number,[number,number]>={2:[.04,.3],1:[.14,.42],3:[.24,.5]};

export type PodiumFrame={
  /** 0 = below the floor, 1 = fully risen, by rank. */
  rise:Record<number,number>;
  /** Light sweep position, -1 (left, off) to 1 (right, past); 0 is centre. */
  sweep:number;
  /** How visible the names/data on the blocks are, 0-1. */
  labels:number;
  /** How visible the final call to action is, 0-1. */
  action:number;
};

export function podiumFrame(progress:number):PodiumFrame {
  const p=clamp01(progress);
  const rise:Record<number,number>={};
  for(const rank of PODIUM_ORDER){ const [a,b]=RISE[rank]; rise[rank]=smooth(a,b,p); }
  return {rise,sweep:-1+2*smooth(.48,.7,p),labels:smooth(.66,.8,p),action:smooth(.84,.95,p)};
}

/** The composed final frame: used for reduced motion, no WebGL and no JavaScript. */
export const FINAL_FRAME=podiumFrame(1);

/**
 * Progress through a tall section whose stage sticks to the viewport: 0 when
 * its top reaches the top of the viewport, 1 when its bottom reaches the bottom.
 */
export function scrollProgress(top:number,height:number,viewport:number):number {
  const travel=height-viewport;
  return travel<=0?1:clamp01(-top/travel);
}

/** The three places in visual order; a place with no company stays empty (null). */
export function podiumPlaces<T extends {rank:number}>(rows:readonly T[]):{rank:number;row:T|null}[] {
  return PODIUM_ORDER.map(rank=>({rank,row:rows.find(row=>row.rank===rank)??null}));
}

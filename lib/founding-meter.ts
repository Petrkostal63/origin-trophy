/** A decoration only; the adjacent text retains the exact confirmed counts. */
export function foundingMeter(limit:number,taken:number):boolean[] {
  if(!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(taken)||taken<0||taken>limit)return [];
  const segments=Math.min(limit,40);
  const filled=Math.round(taken/limit*segments);
  return Array.from({length:segments},(_,index)=>index<filled);
}

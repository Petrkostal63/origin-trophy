import type { BoardRow } from "./rules.ts";

/**
 * The board seen by country or by sector: one standing per group, from the
 * same confirmed rows as the board itself. A group with more confirmed
 * support stands higher; at equal support, the group whose leader stands
 * higher on the board. Nothing is estimated: an empty board has no standings.
 */
export type Standing={key:string;label:string;count:number;supportMinor:number;leader:BoardRow};

/**
 * Sectors are written by the companies themselves, so one sector arrives as
 * "Steel", "steel" and " Steel ": they are one group under a folded key -
 * composed, trimmed, single-spaced, lower-cased. The board's sector filter
 * matches by the same key (app/rankings/page.tsx).
 */
export function sectorKey(text:string):string {
  return text.normalize("NFC").trim().replace(/\s+/g," ").toLowerCase();
}

/**
 * One standing per key. Its label is the spelling most of its companies used
 * (the best-placed company's on a tie), so the group is shown as written.
 */
class UnsafeStandingSupport extends Error {
  constructor(){super("Standing support cannot be represented exactly");}
}

export function standings(rows:readonly BoardRow[],key:(row:BoardRow)=>string,label:(row:BoardRow)=>string=key):Standing[] {
  const groups=new Map<string,Standing&{spellings:Map<string,number>}>();
  for(const row of [...rows].sort((a,b)=>a.rank-b.rank)){
    if(!Number.isSafeInteger(row.supportMinor)||row.supportMinor<0)throw new UnsafeStandingSupport();
    const name=key(row), shown=label(row);
    const group=groups.get(name);
    if(group&&row.supportMinor>Number.MAX_SAFE_INTEGER-group.supportMinor)throw new UnsafeStandingSupport();
    if(group){ group.count+=1; group.supportMinor+=row.supportMinor; group.spellings.set(shown,(group.spellings.get(shown)??0)+1); }
    else groups.set(name,{key:name,label:shown,count:1,supportMinor:row.supportMinor,leader:row,spellings:new Map([[shown,1]])});
  }
  return [...groups.values()].map(({spellings,...group})=>{
    let best=group.label, most=spellings.get(best)??0;
    for(const [spelling,uses] of spellings)if(uses>most){ best=spelling; most=uses; }
    return {...group,label:best};
  }).sort((a,b)=>b.supportMinor-a.supportMinor||a.leader.rank-b.leader.rank);
}

/** A precision failure is unavailable, never an empty or approximately ordered board. */
export function standingsResult(rows:readonly BoardRow[],key:(row:BoardRow)=>string,label:(row:BoardRow)=>string=key):
  {state:"ready";items:Standing[]}|{state:"unavailable";items:[]} {
  try {return {state:"ready",items:standings(rows,key,label)};}
  catch(error){
    if(!(error instanceof UnsafeStandingSupport))throw error;
    return {state:"unavailable",items:[]};
  }
}

/**
 * The visitor's own country, to name on the countries page only when it has no
 * company on the board yet - a true statement from the board, for this
 * response only. Null when there is nothing to say: no readable country, or one
 * already on the board.
 */
export function missingCountry(items:readonly Standing[],visitorCode:string|null):string|null {
  return visitorCode&&!items.some(item=>item.key===visitorCode)?visitorCode:null;
}

/**
 * Where a company stands around itself: its place among its country's and its
 * sector's companies, its neighbours on the board, and the difference in
 * confirmed support to the one above. Facts from the board - never a promise
 * of what a payment would change, since the board's own rules decide that.
 */
export type Surroundings={
  countryPlace:number; countryCount:number;
  sectorPlace:number; sectorCount:number;
  above:BoardRow|null; below:BoardRow|null; gapMinor:number|null;
};

export function surroundings(rows:readonly BoardRow[],company:BoardRow):Surroundings {
  const board=[...rows].sort((a,b)=>a.rank-b.rank);
  const at=board.findIndex(row=>row.id===company.id);
  const country=board.filter(row=>row.country===company.country);
  const sector=board.filter(row=>sectorKey(row.sector)===sectorKey(company.sector));
  const above=at>0?board[at-1]:null;
  const below=at>=0&&at<board.length-1?board[at+1]:null;
  return {
    countryPlace:country.findIndex(row=>row.id===company.id)+1, countryCount:country.length,
    sectorPlace:sector.findIndex(row=>row.id===company.id)+1, sectorCount:sector.length,
    above, below, gapMinor:above?Math.max(0,above.supportMinor-company.supportMinor):null,
  };
}

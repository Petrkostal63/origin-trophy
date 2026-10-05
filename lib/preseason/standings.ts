import type { BoardRow } from "./rules.ts";

/**
 * The board seen by country or by sector: one standing per group, from the
 * same confirmed rows as the board itself. A group with more confirmed
 * support stands higher; at equal support, the group whose leader stands
 * higher on the board. Nothing is estimated: an empty board has no standings.
 */
export type Standing={key:string;count:number;supportMinor:number;leader:BoardRow};

export function standings(rows:readonly BoardRow[],key:(row:BoardRow)=>string):Standing[] {
  const groups=new Map<string,Standing>();
  for(const row of [...rows].sort((a,b)=>a.rank-b.rank)){
    const name=key(row);
    const group=groups.get(name);
    if(group){ group.count+=1; group.supportMinor+=row.supportMinor; }
    else groups.set(name,{key:name,count:1,supportMinor:row.supportMinor,leader:row});
  }
  return [...groups.values()].sort((a,b)=>b.supportMinor-a.supportMinor||a.leader.rank-b.leader.rank);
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
  const sector=board.filter(row=>row.sector===company.sector);
  const above=at>0?board[at-1]:null;
  const below=at>=0&&at<board.length-1?board[at+1]:null;
  return {
    countryPlace:country.findIndex(row=>row.id===company.id)+1, countryCount:country.length,
    sectorPlace:sector.findIndex(row=>row.id===company.id)+1, sectorCount:sector.length,
    above, below, gapMinor:above?Math.max(0,above.supportMinor-company.supportMinor):null,
  };
}

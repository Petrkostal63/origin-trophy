/**
 * What one page of the public board shows (founder request, 2026-10-14: with
 * hundreds of companies the board must not be one endless table). Pure, so
 * the page and the tests agree on it: a name search, pages of PAGE_SIZE, the
 * page a company's own row is on, and the names in the Founding Ten seats.
 *
 * Nothing here ranks: the rows arrive ranked by confirmed support
 * (lib/preseason/rules.ts) and keep their board rank whatever is searched or
 * paged, so a search result never reads as a different position.
 */
export const PAGE_SIZE=50;
export const MAX_QUERY=80;

/** A search as typed, trimmed and bounded; empty means no search. */
export function cleanQuery(value:string|undefined):string {
  return (value??"").normalize("NFC").trim().replace(/\s+/g," ").slice(0,MAX_QUERY);
}

/** Case- and accent-insensitive, so "kovarna" finds "Kovárna". */
export function foldName(value:string):string {
  return value.normalize("NFD").replace(/\p{M}/gu,"").toLocaleLowerCase("en");
}

export function matchesQuery(name:string,query:string):boolean {
  return !query||foldName(name).includes(foldName(query));
}

/** A requested page number, bounded to the pages there are (1-based). */
export function pageNumber(value:string|undefined,pages:number):number {
  const n=Number.parseInt(value??"",10);
  return Number.isSafeInteger(n)?Math.min(Math.max(n,1),Math.max(pages,1)):1;
}

export type BoardPage<T>={rows:T[];page:number;pages:number;total:number};

export function paginate<T>(rows:readonly T[],requested:string|undefined,size=PAGE_SIZE):BoardPage<T> {
  const pages=Math.max(1,Math.ceil(rows.length/size));
  const page=pageNumber(requested,pages);
  return {rows:rows.slice((page-1)*size,page*size),page,pages,total:rows.length};
}

/** The page of the unfiltered board a rank is on. */
export function pageOfRank(rank:number,size=PAGE_SIZE):number {
  return Math.max(1,Math.ceil(rank/size));
}

/**
 * The name in each taken Founding Ten seat, in seat order. A holder that is not
 * on the public board - its credit was refunded, or it is not eligible - leaves
 * its seat unnamed rather than naming a company the board does not show.
 */
export function seatNames(holders:readonly {ordinal:number;companyId:string}[],
  board:readonly {id:string;name:string;slug:string}[]):({name:string;slug:string}|null)[] {
  const shown=new Map(board.map(row=>[row.id,row]));
  return [...holders].sort((a,b)=>a.ordinal-b.ordinal).map(holder=>{
    const row=shown.get(holder.companyId);
    return row?{name:row.name,slug:row.slug}:null;
  });
}

/**
 * What a company must add to pass the one directly above it: equal totals keep
 * the earlier one ahead, so one minor unit more than the difference. Null for
 * #1, or when the row above is not the next rank (a page boundary or a filter).
 */
export function passGap(above:{rank:number;supportMinor:number}|null|undefined,row:{rank:number;supportMinor:number}):number|null {
  if(!above||above.rank!==row.rank-1)return null;
  return Math.max(1,above.supportMinor-row.supportMinor+1);
}

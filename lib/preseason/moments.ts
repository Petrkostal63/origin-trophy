import type { BoardRow } from "./rules.ts";
import type { ShareMoment } from "./share.ts";
import { surroundings } from "./standings.ts";

export type MomentKind="leader"|"founding"|"country"|"sector";
/** The strongest true milestone first. */
export const AUTO_MOMENTS:readonly MomentKind[]=["leader","founding","country","sector"];

/**
 * The first of `wanted` that the live board backs right now, or null: #1 on
 * the board, a confirmed Founding Ten seat, first in its country, first in its
 * sector. Shared by the share card and the website badge so they never
 * disagree. `seat` looks up the company's Founding Ten ordinal, if any.
 */
export async function resolveMoment(rows:readonly BoardRow[],company:BoardRow,wanted:readonly MomentKind[],
  seat:()=>Promise<number|null>,countryName:(code:string)=>string):Promise<ShareMoment|null> {
  const around=surroundings(rows,company);
  for(const kind of wanted) {
    if(kind==="leader"&&company.rank===1)return {kind:"leader"};
    if(kind==="country"&&around.countryPlace===1)return {kind:"country",name:countryName(company.country)};
    if(kind==="sector"&&around.sectorPlace===1)return {kind:"sector",name:company.sector};
    if(kind==="founding") {
      const ordinal=await seat().catch(()=>null);
      if(ordinal!==null)return {kind:"founding",ordinal,limit:10};
    }
  }
  return null;
}

export function parseMoments(value:string|null):MomentKind[] {
  if(value==="auto")return [...AUTO_MOMENTS];
  return (AUTO_MOMENTS as readonly string[]).includes(value??"")?[value as MomentKind]:[];
}

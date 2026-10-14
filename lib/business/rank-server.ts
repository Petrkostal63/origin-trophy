import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { repository } from "../preseason/runtime.ts";

export type RankRow={rank:number;name:string;country:string;supportMinor:number;own:boolean};
export type RankView={rank:number;total:number;supportMinor:number;foundingOrdinal:number|null;foundingTen:boolean;
  test:boolean;rows:RankRow[]};

/**
 * Where the viewer's own company stands, for the reveal after its entry is
 * confirmed (components/rank-reveal.tsx). The caller passes a company the
 * viewer already owns (the application page reads it from their own draft).
 *
 * The board is read in the mode the company's entry was confirmed in: a test
 * payment is shown against the test board and labelled as such, never against
 * the public one. Rows are the real neighbours - the company above, the
 * company itself and the one below - and nothing is invented. Null whenever
 * the company is not on the board (yet), so no reveal is shown.
 */
export async function readRankFor(companyId:string):Promise<RankView|null> {
  try {
    const db=(env as {DB?:D1Database}).DB as unknown as Database|undefined;
    if(!db)return null;
    const entry=await db.prepare("SELECT mode,ordinal,founding_ten AS foundingTen FROM founding_entries WHERE company_id=? AND campaign_id='preseason'")
      .bind(companyId).first<{mode:"test"|"live";ordinal:number;foundingTen:number}>();
    if(!entry)return null;
    const board=await repository().board({campaignId:"preseason",mode:entry.mode,currency:"EUR"});
    const own=board.find(row=>row.id===companyId);
    if(!own)return null;
    const rows=board.filter(row=>Math.abs(row.rank-own.rank)<=1)
      .map(row=>({rank:row.rank,name:row.name,country:row.country,supportMinor:row.supportMinor,own:row.id===companyId}));
    return {rank:own.rank,total:board.length,supportMinor:own.supportMinor,foundingOrdinal:entry.ordinal,
      foundingTen:entry.foundingTen===1,test:entry.mode==="test",rows};
  } catch { return null; }
}

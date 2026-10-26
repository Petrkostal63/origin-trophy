import { cache } from "react";
import { env } from "cloudflare:workers";
import { PreseasonRepository, type Database } from "./repository.ts";
import { campaignOpen, launchPricing, tiersOf, type EntryTier } from "./rules.ts";

export function repository():PreseasonRepository {
  const db=(env as {DB?:D1Database}).DB;
  if(!db)throw new Error("Preseason persistence is unavailable");
  return new PreseasonRepository(db as unknown as Database);
}
/** The live board, read once per request however many parts of a page ask for it. */
export const publicBoard=cache(async()=>{
  try {
    return {state:"ready" as const,rows:await repository().board({campaignId:"preseason",mode:"live",currency:"EUR"})};
  } catch {
    console.error("preseason_board_unavailable");
    return {state:"unavailable" as const,rows:[]};
  }
});
/**
 * The active pre-season pricing, or the launch pricing before any is stored -
 * read once per request however many parts of the page need it.
 */
const activePricing=cache(async()=>(await repository().pricing("preseason"))??launchPricing);
/**
 * The Founding Ten places still open in the live campaign, from confirmed
 * founding entries only (MASTER_PLAN 2.4: the launch UI may show them, and
 * only truthfully). The limit is the active pricing's, or the launch pricing
 * before any is stored. Null when it cannot be read, and while the campaign
 * is closed: then no count is shown rather than places nobody can take.
 */
export async function foundingPlaces():Promise<{limit:number;taken:number;open:number;tiers:readonly {throughOrdinal:number|null;minimumMinor:number}[]}|null> {
  try {
    const repo=repository();
    const [pricing,taken]=await Promise.all([activePricing(),repo.foundingTenTaken({campaignId:"preseason",mode:"live"})]);
    if(!campaignOpen(pricing,Date.now()))return null;
    const limit=pricing.foundingBadgeLimit;
    const counted=Math.min(limit,taken);
    return {limit,taken:counted,open:limit-counted,tiers:pricing.tiers.map(({throughOrdinal,minimumMinor})=>({throughOrdinal,minimumMinor}))};
  } catch {
    console.error("founding_places_unavailable");
    return null;
  }
}
/**
 * The entry tiers of the live pre-season campaign, as ordinals and minimum
 * amounts, for showing what the first places cost. Read from the active
 * pricing (or the launch pricing before any is stored), so the page shows the
 * same numbers checkout will quote. Null when the pricing cannot be read, and
 * while the campaign is closed (`campaignOpen`, the window `quoteEntry` enforces).
 */
export async function entryTiers():Promise<EntryTier[]|null> {
  try {
    const pricing=await activePricing();
    return campaignOpen(pricing,Date.now())?tiersOf(pricing):null;
  } catch {
    console.error("entry_tiers_unavailable");
    return null;
  }
}

/** The Founding Ten seat holders of the live campaign, or none when they cannot be read. */
export async function foundingHolders():Promise<{ordinal:number;companyId:string}[]> {
  try { return await repository().foundingTenHolders({campaignId:"preseason",mode:"live"}); }
  catch { console.error("founding_holders_unavailable"); return []; }
}

/** Confirmed live entry ordinals, for the price tiers' open places; empty when they cannot be read. */
export async function liveEntryOrdinals():Promise<number[]> {
  try { return await repository().entryOrdinals({campaignId:"preseason",mode:"live"}); }
  catch { console.error("entry_ordinals_unavailable"); return []; }
}

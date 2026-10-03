import { env } from "cloudflare:workers";
import { PreseasonRepository, type Database } from "./repository.ts";
import { launchPricing, tiersOf, type EntryTier } from "./rules.ts";

export function repository():PreseasonRepository {
  const db=(env as {DB?:D1Database}).DB;
  if(!db)throw new Error("Preseason persistence is unavailable");
  return new PreseasonRepository(db as unknown as Database);
}
export async function publicBoard() {
  try {
    return {state:"ready" as const,rows:await repository().board({campaignId:"preseason",mode:"live",currency:"EUR"})};
  } catch {
    console.error("preseason_board_unavailable");
    return {state:"unavailable" as const,rows:[]};
  }
}
/**
 * The Founding Ten places still open in the live campaign, from confirmed
 * founding entries only (MASTER_PLAN 2.4: the launch UI may show them, and
 * only truthfully). The limit is the active pricing's, or the launch pricing
 * before any is stored. Null when it cannot be read: then no count is shown
 * rather than a guessed one.
 */
export async function foundingPlaces():Promise<{limit:number;taken:number;open:number}|null> {
  try {
    const repo=repository();
    const [pricing,taken]=await Promise.all([repo.pricing("preseason"),repo.foundingTenTaken({campaignId:"preseason",mode:"live"})]);
    const limit=(pricing??launchPricing).foundingBadgeLimit;
    return {limit,taken:Math.min(limit,taken),open:Math.max(0,limit-taken)};
  } catch {
    console.error("founding_places_unavailable");
    return null;
  }
}
/**
 * The entry tiers of the live pre-season campaign, as ordinals and minimum
 * amounts, for showing what the first places cost. Read from the active
 * pricing (or the launch pricing before any is stored), so the page shows the
 * same numbers checkout will quote. Null when the pricing cannot be read.
 */
export async function entryTiers():Promise<EntryTier[]|null> {
  try {
    return tiersOf((await repository().pricing("preseason"))??launchPricing);
  } catch {
    console.error("entry_tiers_unavailable");
    return null;
  }
}

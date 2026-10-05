import { env } from "cloudflare:workers";
import { PreseasonRepository, type Database } from "./repository.ts";
import { launchPricing } from "./rules.ts";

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
export async function foundingPlaces():Promise<{limit:number;taken:number;open:number;tiers:readonly {throughOrdinal:number|null;minimumMinor:number}[]}|null> {
  try {
    const repo=repository();
    const [pricing,taken]=await Promise.all([repo.pricing("preseason"),repo.foundingTenTaken({campaignId:"preseason",mode:"live"})]);
    const active=pricing??launchPricing;
    const limit=active.foundingBadgeLimit;
    const counted=Math.min(limit,taken);
    return {limit,taken:counted,open:limit-counted,tiers:active.tiers.map(({throughOrdinal,minimumMinor})=>({throughOrdinal,minimumMinor}))};
  } catch {
    console.error("founding_places_unavailable");
    return null;
  }
}

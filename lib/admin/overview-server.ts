import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { OverviewService, type Overview } from "./overview.ts";

export type OverviewResult={state:"ok";overview:Overview}|{state:"forbidden"|"unavailable"};

/** Caller identity must already have come from the reviewed session service. */
export async function readOverviewFor(accountId:string,now=Date.now()):Promise<OverviewResult> {
  const db=(env as {DB?:D1Database}).DB;
  if(!db)return {state:"unavailable"};
  try {
    return {state:"ok",overview:await new OverviewService(db as unknown as Database).read(accountId,now)};
  } catch(error) {
    const message=error instanceof Error?error.message:"";
    // The same two refusals the review queue distinguishes: anything else is
    // a fault, and a fault must not read as "you may not".
    return {state:message==="Platform access denied"||message==="Verified work-email identity required"
      ?"forbidden":"unavailable"};
  }
}

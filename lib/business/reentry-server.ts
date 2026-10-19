import { deploymentMode } from "./checkout-runtime.ts";
import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { CompanyReentryService, type BlockedCompany } from "./reentry.ts";

export type BlockedQueue={state:"ok";companies:BlockedCompany[]}|{state:"forbidden"|"unavailable"};

/** Caller identity must already have come from the reviewed session service; the operator role is re-checked here and again on every write. */
export async function readBlockedCompaniesFor(accountId:string):Promise<BlockedQueue> {
  const db=(env as {DB?:D1Database}).DB;
  if(!db)return {state:"unavailable"};
  try {
    return {state:"ok",companies:await new CompanyReentryService(db as unknown as Database,deploymentMode()).blocked(accountId)};
  } catch(error) {
    const message=error instanceof Error?error.message:"";
    return {state:message==="Platform access denied"||message==="Verified work-email identity required"?"forbidden":"unavailable"};
  }
}

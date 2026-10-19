import { deploymentMode } from "./checkout-runtime.ts";
import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { TopupCapService, type CapCompany } from "./topup-cap.ts";

export type CapQueue={state:"ok";companies:CapCompany[]}|{state:"forbidden"|"unavailable"};

/** Caller identity must already have come from the reviewed session service; the operator role is re-checked here and again on every write. */
export async function readCapCompaniesFor(accountId:string):Promise<CapQueue> {
  const db=(env as {DB?:D1Database}).DB;
  if(!db)return {state:"unavailable"};
  try {
    return {state:"ok",companies:await new TopupCapService(db as unknown as Database,deploymentMode()).nearCap(accountId,Date.now())};
  } catch(error) {
    const message=error instanceof Error?error.message:"";
    return {state:message==="Platform access denied"||message==="Verified work-email identity required"?"forbidden":"unavailable"};
  }
}

import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { BusinessOnboardingService, type BusinessDraftView } from "./onboarding.ts";
import { BrandAssetService, type BrandAssetStatus } from "./brand-assets.ts";
import { DatabaseBrandAssetStore } from "./brand-storage.ts";
import { BusinessPaymentStepService, type PaymentStepView } from "./payment-step.ts";

/**
 * Server-component read of the draft, so a page can render the resumed form on
 * the first paint instead of flashing an empty one and filling it in afterwards.
 *
 * It is a read and nothing else. Every write still goes through the API routes
 * and their own authorization, and the caller must already have resolved the
 * viewer through the reviewed session path - this takes an account id, never a
 * value from the request.
 */
export async function readDraftFor(accountId:string):Promise<BusinessDraftView|null> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return null;
  try {
    return await new BusinessOnboardingService(config.DB as unknown as Database).read(accountId);
  } catch { return null; }
}

/**
 * The same kind of read for the company's brand state, so the panel paints with
 * what the server already knows instead of appearing empty and then filling in.
 *
 * It is authorized, not just scoped: the service checks company membership for
 * this account exactly as the API route does, so passing a company id this
 * account has nothing to do with returns null rather than somebody else's
 * pending logo.
 */
export async function readBrandAssetFor(accountId:string,companyId:string):Promise<BrandAssetStatus|null> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return null;
  const db=config.DB as unknown as Database;
  try {
    const result=await new BrandAssetService(db,new DatabaseBrandAssetStore(db))
      .status(accountId,companyId);
    return result.status==="ok"?result.value:null;
  } catch { return null; }
}

/**
 * The same kind of read for the payment step, so the panel paints the real
 * server-derived state on the first paint rather than announcing a future step
 * it has not asked the server about.
 *
 * Authorized, not merely scoped: the service applies the company gate for this
 * account exactly as the API route does, so a company id this account has
 * nothing to do with returns null rather than somebody else's approval state.
 * It is a read and nothing else - no order, no support record and no provider
 * event can come out of it.
 */
export async function readPaymentStepFor(accountId:string,companyId:string):Promise<PaymentStepView|null> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return null;
  try {
    const result=await new BusinessPaymentStepService(config.DB as unknown as Database)
      .readiness(accountId,companyId);
    return result.status==="ok"?result.value:null;
  } catch { return null; }
}

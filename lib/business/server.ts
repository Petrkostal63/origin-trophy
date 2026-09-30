import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { BusinessOnboardingService, type BusinessDraftView } from "./onboarding.ts";
import { BrandAssetService, type BrandAssetStatus, type PublicBrandLogo } from "./brand-assets.ts";
import { DatabaseBrandAssetStore } from "./brand-storage.ts";
import { BusinessPaymentStepService, type PaymentStepView } from "./payment-step.ts";
import { PublicBusinessProfileService, type PublicBusinessProfile } from "./public-profile.ts";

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



export type PublicBusinessProfileRead=
  |{state:"ready";profile:PublicBusinessProfile|null}
  |{state:"unavailable";profile:null};

/**
 * Public Business profile identity is not the sponsored ranking.
 *
 * Approval publishes the Business participant. Paid support may later add a
 * sponsored position, but the absence of payment must not turn an approved
 * public profile into a 404.
 */
export async function readPublicBusinessProfile(slug:string):Promise<PublicBusinessProfileRead> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return {state:"unavailable",profile:null};
  try {
    const profile=await new PublicBusinessProfileService(config.DB as unknown as Database).read(slug);
    return {state:"ready",profile};
  } catch {
    console.error("public_business_profile_unavailable");
    return {state:"unavailable",profile:null};
  }
}

/**
 * The public profile's read of a company's logo.
 *
 * Unlike the three reads above it takes no account id, because it answers the
 * same for everybody: `publicLogo` returns the APPROVED asset, with its bytes
 * verified through the same boundary the content route uses, or nothing. There
 * is no viewer whose identity could widen or narrow it, and no pending,
 * rejected, superseded or legacy asset it can return to anyone.
 *
 * It fails to "no logo" rather than to an error page. A company profile is a
 * real page about a real company whose name, country, sector and sponsored
 * position are already on screen; a database or object store that cannot answer
 * a question about its logo must not take that page down, and must not guess
 * either. Every failure - no binding, a query that threw, bytes that are gone
 * or no longer hash to what was approved - lands on the same honest answer: no
 * logo is shown.
 */
export async function readPublicLogoFor(companyId:string):Promise<PublicBrandLogo|null> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return null;
  const db=config.DB as unknown as Database;
  try { return await new BrandAssetService(db,new DatabaseBrandAssetStore(db)).publicLogo(companyId); }
  catch { console.error("public_brand_logo_unavailable");return null; }
}

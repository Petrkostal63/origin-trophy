import { checkoutProvider, deploymentMode } from "./checkout-runtime.ts";
import { publicBoard } from "../preseason/runtime.ts";
import { outboundLast30Days } from "./outbound.ts";
import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { BusinessOnboardingService, type BusinessDraftView } from "./onboarding.ts";
import { BrandAssetService, type BrandAssetStatus, type PublicBrandLogo } from "./brand-assets.ts";
import { DatabaseBrandAssetStore } from "./brand-storage.ts";
import { CompanyProfileService, type CompanyProfile, type PublicCompanyProfile } from "./profile.ts";
import { BusinessPaymentStepService, type PaymentStepView } from "./payment-step.ts";
import { newOrderId, BusinessCheckoutService, type EntryQuote } from "./checkout.ts";
import { BusinessTopupService, type TopupQuote } from "./topup.ts";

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
  const config=env as {DB?:D1Database;APP_BASE_URL?:string};
  if(!config.DB)return null;
  try {
    // The same facts as /api/business/payment-step: a checkout can open here,
    // in this deployment's mode (independent review of #162, finding 1).
    const result=await new BusinessPaymentStepService(config.DB as unknown as Database)
      .readiness(accountId,companyId,checkoutProvider(new URL(config.APP_BASE_URL??"http://localhost:5173").origin)!==null,deploymentMode());
    return result.status==="ok"?result.value:null;
  } catch { return null; }
}

/**
 * The entry price the company would pay now, for its own payment panel, or null
 * when it cannot be read or the member may not see it. A read only.
 */
export async function readEntryQuoteFor(accountId:string,companyId:string):Promise<EntryQuote|null> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return null;
  try {
    const result=await new BusinessCheckoutService(config.DB as unknown as Database,newOrderId,deploymentMode()).quote(accountId,companyId,Date.now());
    return result.status==="ok"?result.value:null;
  } catch { return null; }
}

/**
 * The top-up terms and the company's standing, for its own payment panel, or
 * null when they cannot be read or the member may not see them. A read only.
 */
export async function readTopupQuoteFor(accountId:string,companyId:string):Promise<TopupQuote|null> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return null;
  try {
    const result=await new BusinessTopupService(config.DB as unknown as Database,newOrderId,deploymentMode()).quote(accountId,companyId,Date.now());
    return result.status==="ok"?result.value:null;
  } catch { return null; }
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

/**
 * The approved logos of the companies a board page shows, by company id: each
 * read through readPublicLogoFor, so a board never shows more than a profile
 * would, and a company without an approved logo is simply absent.
 */
export async function readPublicLogosFor(companyIds:readonly string[]):Promise<Record<string,PublicBrandLogo>> {
  const logos=await Promise.all(companyIds.map(async id=>[id,await readPublicLogoFor(id)] as const));
  return Object.fromEntries(logos.filter((entry):entry is readonly [string,PublicBrandLogo]=>entry[1]!==null));
}

/** The company profile editor's initial state for a representative, or null. */
export async function readCompanyProfileFor(accountId:string,companyId:string):Promise<{profile:CompanyProfile;verified:boolean;slug:string|null;listed:boolean}|null> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return null;
  try {
    const result=await new CompanyProfileService(config.DB as unknown as Database).read(accountId,companyId);
    if(result.status!=="ok")return null;
    // The public page exists only for a company on the public board; until then the profile is saved but not shown.
    const listed=result.slug!==null&&await publicBoard()
      .then(board=>board.state!=="unavailable"&&board.rows.some(row=>row.slug===result.slug)).catch(()=>false);
    return {...result,listed};
  } catch { return null; }
}

/** Whether this account may moderate company profiles. */
export async function isProfileReviewer(accountId:string):Promise<boolean> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return false;
  try { return await new CompanyProfileService(config.DB as unknown as Database).isReviewer(accountId); }
  catch { return false; }
}

/** What a visitor sees of a company's own profile; empty when it cannot be read. */
export async function readPublicCompanyProfile(companyId:string):Promise<PublicCompanyProfile> {
  const empty:PublicCompanyProfile={whyHere:"",about:"",links:[],entry:null,hidden:false,basis:"domain"};
  const config=env as {DB?:D1Database};
  if(!config.DB)return empty;
  try { return await new CompanyProfileService(config.DB as unknown as Database).publicProfile(companyId); }
  catch { console.error("company_profile_unavailable"); return empty; }
}

/**
 * The best sponsored position a company has reached on the live board, from
 * its recorded `highest_rank_reached` events (lib/preseason/rank-events.ts).
 * Null when none is recorded or it cannot be read.
 */
export async function readBestRankFor(companyId:string):Promise<number|null> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return null;
  try {
    const row=await (config.DB as unknown as Database).prepare(`SELECT MIN(CAST(json_extract(e.payload_json,'$.rank') AS INTEGER)) AS best
      FROM participant_events e JOIN ranking_universes u ON u.id=e.universe_id
      JOIN business_participants bp ON bp.participant_id=e.participant_id
      WHERE bp.company_id=? AND u.mode='live' AND e.kind='highest_rank_reached'`).bind(companyId).first<{best:number|null}>();
    return row?.best==null?null:Number(row.best);
  } catch { return null; }
}

/** Visits the company's public links received through its listing in the last 30 days (lib/business/outbound.ts). */
export async function readOutboundFor(companyId:string):Promise<number|null> {
  const config=env as {DB?:D1Database};
  if(!config.DB)return null;
  try { return await outboundLast30Days(config.DB as unknown as Database,companyId,Date.now()); }
  catch { return null; }
}

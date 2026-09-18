import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { BusinessOnboardingService, type BusinessDraftView } from "./onboarding.ts";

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

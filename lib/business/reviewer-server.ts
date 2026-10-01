import { CompanyWorkflow } from "../preseason/company-workflow.ts";
import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { BusinessReviewService, type ReviewedApplication } from "./review.ts";
export type ReviewerQueue={state:"ok";applications:ReviewedApplication[]}
  |{state:"forbidden"|"unavailable"};

/** Caller identity must already have come from the reviewed session service. */
export async function readReviewerQueueFor(accountId:string):Promise<ReviewerQueue> {
  const db=(env as {DB?:D1Database}).DB;
  if(!db)return {state:"unavailable"};
  try {
    return {state:"ok",applications:await new BusinessReviewService(db as unknown as Database).queue(accountId)};
  } catch(error) {
    const message=error instanceof Error?error.message:"";
    return {state:message==="Platform access denied"||message==="Verified work-email identity required"
      ?"forbidden":"unavailable"};
  }
}

/** Visibility only; writes still re-check the same platform role atomically. */
export async function canReviewFor(accountId:string):Promise<boolean> {
  const db=(env as {DB?:D1Database}).DB;
  if(!db)return false;
  try {
    await new CompanyWorkflow(db as unknown as Database).platformAccess(accountId,"reviewer");
    return true;
  } catch {return false;}
}

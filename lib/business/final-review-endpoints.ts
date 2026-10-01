import {MutationPermissionError} from "../auth/mutation-database.ts";
import { AuthorizationService } from "../auth/guards.ts";
import { authError, authResponse, authorizationResponse, guardMutation, guardRate,
  readField, readJsonBody, type AuthContext } from "../auth/http.ts";
import { BusinessReviewService } from "./review.ts";

/** Final decisions use the existing atomic company transition, not a state setter. */
export async function handleFinalBusinessReview(request:Request,context:AuthContext,
  decision:"accepted"|"rejected"):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  let account;
  try { account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"businessReview",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const companyId=readField(body,"companyId");
  if(!companyId||companyId.length>200||!Number.isSafeInteger(body.expectedRevision)
    ||(body.expectedRevision as number)<0)return authError("invalid_request",400);
  try {
    const result=await new BusinessReviewService(context.db).finalize(
      account.accountId,companyId,body.expectedRevision as number,decision,body.notes,body.checks,context.now());
    if(result.status==="decided")return authResponse(result,200);
    if(result.reason==="forbidden"||result.reason==="own_company")return authError(result.reason,403);
    if(result.reason==="revision_conflict")return authError(result.reason,409);
    if(result.reason==="not_found")return authError(result.reason,404);
    return authResponse({error:"review_failed",reason:result.reason},400);
  } catch(error) {
    if(error instanceof MutationPermissionError)return authError("unauthorized",403);
    return authError("review_unavailable",503);
  }
}

import { AuthorizationService } from "../auth/guards.ts";
import { authError, authResponse, authorizationResponse, guardMutation, guardRate,
  mutationHandler, readJsonBody, type AuthContext } from "../auth/http.ts";
import { CompanyReentryService } from "./reentry.ts";

/**
 * The operator's re-entry surface (lost bank disputes). Both routes authorize on
 * the server against the platform operator role - the page that calls them
 * decides nothing - and a refusal never says more than "forbidden".
 */
export async function handleBlockedCompanies(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  let account;
  try { account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  try { return authResponse({companies:await new CompanyReentryService(context.db,context.checkoutMode??"test").blocked(account.accountId)},200); }
  catch(error) {
    // An account without a proved work mailbox is refused the same way as one without the role.
    const message=error instanceof Error?error.message:"";
    return message==="Platform access denied"||message==="Verified work-email identity required"?authError("forbidden",403):authError("unavailable",503);
  }
}

async function guardedHandleApproveReentry(request:Request,context:AuthContext):Promise<Response> {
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
  const result=await new CompanyReentryService(context.db,context.checkoutMode??"test")
    .approve(account.accountId,body.companyId,body.disputeOrderId,body.note,context.now());
  if(result.status!=="rejected")return authResponse({status:result.status,disputeOrderId:result.disputeOrderId},200);
  const code={forbidden:403,own_company:403,not_found:404,invalid_request:400}[result.reason];
  return authError(result.reason,code);
}

export const handleApproveReentry=mutationHandler(guardedHandleApproveReentry);

import { AuthorizationService } from "../auth/guards.ts";
import { authError, authResponse, authorizationResponse, guardMutation, guardRate,
  mutationHandler, readJsonBody, type AuthContext } from "../auth/http.ts";
import { TopupCapService } from "./topup-cap.ts";

/**
 * The operator's top-up cap surface. Both routes authorize on the server
 * against the platform operator role - the page that calls them decides
 * nothing - and a refusal never says more than "forbidden".
 */
export async function handleCapCompanies(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  let account;
  try { account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  try { return authResponse({companies:await new TopupCapService(context.db,context.checkoutMode??"test").nearCap(account.accountId,context.now())},200); }
  catch(error) {
    const message=error instanceof Error?error.message:"";
    return message==="Platform access denied"||message==="Verified work-email identity required"?authError("forbidden",403):authError("unavailable",503);
  }
}

async function guardedHandleGrantCapException(request:Request,context:AuthContext):Promise<Response> {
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
  const result=await new TopupCapService(context.db,context.checkoutMode??"test").grant(account.accountId,
    {companyId:body.companyId,cap:body.cap,hours:body.hours,note:body.note,requestId:body.requestId},context.now());
  if(result.status!=="rejected")return authResponse({status:result.status,exceptionId:result.exceptionId},result.status==="granted"?201:200);
  const code={forbidden:403,own_company:403,not_found:404,invalid_request:400}[result.reason];
  return authError(result.reason,code);
}

export const handleGrantCapException=mutationHandler(guardedHandleGrantCapException);

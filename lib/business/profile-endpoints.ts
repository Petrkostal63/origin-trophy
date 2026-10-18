import { AuthorizationService } from "../auth/guards.ts";
import { authError, authResponse, authorizationResponse, guardMutation, guardRate, mutationHandler,
  readField, readJsonBody, type AuthContext } from "../auth/http.ts";
import { CompanyProfileService } from "./profile.ts";

/** The company profile editor's two routes (lib/business/profile.ts). */
export async function handleReadCompanyProfile(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET, POST"});
  let account;
  try { account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const companyId=new URL(request.url).searchParams.get("companyId")??"";
  if(!companyId||companyId.length>200)return authError("invalid_request",400);
  const result=await new CompanyProfileService(context.db).read(account.accountId,companyId);
  return result.status==="ok"?authResponse(result,200):authError("forbidden",403);
}

async function guardedHandleSaveCompanyProfile(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  let account;
  try { account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"companyProfileSave",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request,16_384);
  if(!body)return authError("invalid_request",400);
  const companyId=readField(body,"companyId");
  if(!companyId||companyId.length>200)return authError("invalid_request",400);
  const result=await new CompanyProfileService(context.db).save(account.accountId,companyId,
    {whyHere:body.whyHere,about:body.about,links:body.links},context.now());
  if(result.status==="saved")return authResponse(result,200);
  if(result.reason==="forbidden")return authError("forbidden",403);
  return authResponse({error:"profile_rejected",reason:result.reason},400);
}
export const handleSaveCompanyProfile=mutationHandler(guardedHandleSaveCompanyProfile);

/** A reviewer hides a company profile, or restores it (lib/business/profile.ts setHidden). */
async function guardedHandleCompanyProfileVisibility(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  let account;
  try { account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"businessReview",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request,4096);
  if(!body)return authError("invalid_request",400);
  const companyId=readField(body,"companyId");
  if(!companyId||companyId.length>200||typeof body.hidden!=="boolean")return authError("invalid_request",400);
  const result=await new CompanyProfileService(context.db).setHidden(account.accountId,companyId,body.hidden,
    readField(body,"reason"),context.now());
  if(result.status==="done")return authResponse(result,200);
  if(result.reason==="forbidden")return authError("forbidden",403);
  if(result.reason==="not_found")return authError("not_found",404);
  return authResponse({error:"profile_rejected",reason:result.reason},400);
}
export const handleCompanyProfileVisibility=mutationHandler(guardedHandleCompanyProfileVisibility);

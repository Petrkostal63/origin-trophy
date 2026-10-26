import { MutationPermissionError } from "../auth/mutation-database.ts";
import { AuthorizationService } from "../auth/guards.ts";
import { authError, authResponse, authorizationResponse, guardMutation, guardRate, mutationHandler,
  readJsonBody, type AuthContext } from "../auth/http.ts";
import { NameReservationService } from "./name-reservation.ts";
import { PersonProfileService, PUBLIC_NAMES_PER_DAY } from "./profile.ts";

/**
 * The People name reservation endpoint. Reading needs a signed-in account;
 * reserving also needs a verified e-mail and passes the same gate as every
 * other mutation (method, Origin, session-bound CSRF, then a per-account rate
 * limit). Refusals name their reason so the form can say what to change.
 */
export async function handleReadReservation(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET, POST"});
  let account;
  try { account=await new AuthorizationService(context.db).requireActiveAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  return authResponse({reservation:await new NameReservationService(context.db).read(account.accountId)},200);
}

async function reserve(request:Request,context:AuthContext):Promise<Response> {
  const guarded=await guardMutation(request,context);
  if(guarded instanceof Response)return guarded;
  context=guarded;
  let account;
  try { account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"peopleNameReservation",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  try {
    const result=await new NameReservationService(context.db)
      .reserve(account.accountId,{displayName:body.displayName,adult:body.adult},context.now(),crypto.randomUUID());
    if(result.status==="reserved")return authResponse({status:"reserved",reservation:result.reservation},201);
    return authError(result.reason,result.reason==="name_taken"||result.reason==="already_reserved"?409:400);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    return authError("reservation_unavailable",503,{"Retry-After":"60"});
  }
}

export const handleReserveName=mutationHandler(reserve);

/**
 * People profile: the owner reads and submits their own; reviewers read the
 * queue and decide. Same mutation gate as above; reviewer rights are checked
 * here and again inside the decision's write (lib/people/profile.ts).
 */
export async function handleReadPersonProfile(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET, POST"});
  let account;
  try { account=await new AuthorizationService(context.db).requireActiveAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  return authResponse({profile:await new PersonProfileService(context.db).read(account.accountId)},200);
}

async function submitProfile(request:Request,context:AuthContext):Promise<Response> {
  const guarded=await guardMutation(request,context);
  if(guarded instanceof Response)return guarded;
  context=guarded;
  let account;
  try { account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"peopleProfile",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  try {
    const result=await new PersonProfileService(context.db).submit(account.accountId,
      {country:body.country,category:body.category,adult:body.adult,self:body.self},context.now());
    if(result.status==="submitted")return authResponse({status:"submitted",profile:result.profile},200);
    return authError(result.reason,result.reason==="approved_locked"?409:400);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    return authError("profile_unavailable",503,{"Retry-After":"60"});
  }
}
export const handleSubmitPersonProfile=mutationHandler(submitProfile);

async function reviewer(request:Request,context:AuthContext) {
  const account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now());
  const role=await context.db.prepare("SELECT 1 AS ok FROM platform_roles WHERE account_id=? AND role='reviewer'").bind(account.accountId).first();
  return role?account:null;
}

export async function handlePersonProfileQueue(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  let account;
  try { account=await reviewer(request,context); }
  catch(error) { return authorizationResponse(error); }
  if(!account)return authError("forbidden",403);
  const service=new PersonProfileService(context.db);
  return authResponse({profiles:await service.queue(account.accountId),approvedToday:await service.approvedToday(context.now()),cap:PUBLIC_NAMES_PER_DAY},200);
}

async function decideProfile(request:Request,context:AuthContext):Promise<Response> {
  const guarded=await guardMutation(request,context);
  if(guarded instanceof Response)return guarded;
  context=guarded;
  let account;
  try { account=await reviewer(request,context); }
  catch(error) { return authorizationResponse(error); }
  if(!account)return authError("forbidden",403);
  const limited=await guardRate(context,"peopleReview",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  try {
    const result=await new PersonProfileService(context.db).decide(account.accountId,
      {accountId:body.accountId,revision:body.revision,decision:body.decision,reason:body.reason},context.now());
    if(result.status==="decided")return authResponse(result,200);
    return authError(result.reason,({forbidden:403,not_found:404,revision_conflict:409,not_reviewable:409,name_released:409,daily_cap:429} as Record<string,number>)[result.reason]??400);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    return authError("review_unavailable",503,{"Retry-After":"60"});
  }
}
export const handleDecidePersonProfile=mutationHandler(decideProfile);

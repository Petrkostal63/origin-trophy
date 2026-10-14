import { MutationPermissionError } from "../auth/mutation-database.ts";
import { AuthorizationService } from "../auth/guards.ts";
import { authError, authResponse, authorizationResponse, guardMutation, guardRate, mutationHandler,
  readJsonBody, type AuthContext } from "../auth/http.ts";
import { NameReservationService } from "./name-reservation.ts";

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

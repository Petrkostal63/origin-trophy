import { AuthorizationService } from "../auth/guards.ts";
import { authError, authResponse, authorizationResponse, guardMutation, guardRate,
  mutationHandler, readJsonBody, type AuthContext } from "../auth/http.ts";
import { FailedMailService } from "./resend-failed.ts";

/**
 * POST /api/operator/mail/resend: put one failed application mail back to
 * pending. Authorized on the server against the operator role, CSRF-guarded
 * and rate-limited like the other operator actions; a refusal says no more
 * than its code.
 */
async function guardedHandleResendMail(request:Request,context:AuthContext):Promise<Response> {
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
  const result=await new FailedMailService(context.db).resend(account.accountId,body.outboxId,body.reason,context.now());
  if(result.status==="requeued")return authResponse({status:"requeued"},200);
  return authError(result.reason,{forbidden:403,not_found:404,invalid_request:400}[result.reason]);
}

export const handleResendMail=mutationHandler(guardedHandleResendMail);

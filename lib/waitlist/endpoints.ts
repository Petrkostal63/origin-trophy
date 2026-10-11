import { MutationPermissionError } from "../auth/mutation-database.ts";
import { authError, authResponse, clientIdentity, guardMutation, guardRate, mutationHandler,
  readField, readJsonBody, type AuthContext } from "../auth/http.ts";
import { validateWaitlistSignup, WaitlistService } from "./service.ts";

/**
 * Public mutations of the launch waitlist, behind the same gate every other
 * public mutation passes: method, Origin, session-bound CSRF token, then a
 * persistent rate limit. None of them needs an account, and none of them says
 * anything about whether an address is already on the list.
 */

/**
 * Sign-up. Order matters: the client budget is spent first, then the body is
 * validated (a refused body does not cost the address its budget), then the
 * per-address budget is spent, whether or not the address exists. The answer to
 * a valid request is always the same 202.
 */
async function signup(request:Request,context:AuthContext):Promise<Response> {
  const guarded=await guardMutation(request,context);
  if(guarded instanceof Response)return guarded;
  context=guarded;
  const limited=await guardRate(context,"waitlistSignup",clientIdentity(request));
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const checked=validateWaitlistSignup(body);
  if(!checked.ok)return authError(checked.error,400);
  const perAddress=await guardRate(context,"waitlistSignupPerEmail",checked.value.emailNormalized);
  if(perAddress)return perAddress;
  try {
    await new WaitlistService(context.db).signup(checked.value,context.now());
    return authResponse({status:"accepted"},202);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    // Account-independent: the same failure for every address.
    return authError("waitlist_unavailable",503,{"Retry-After":"60"});
  }
}

/** The double opt-in click. One refusal for every kind of bad token. */
async function confirm(request:Request,context:AuthContext):Promise<Response> {
  const guarded=await guardMutation(request,context);
  if(guarded instanceof Response)return guarded;
  context=guarded;
  const limited=await guardRate(context,"waitlistToken",clientIdentity(request));
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  try {
    const result=await new WaitlistService(context.db).confirm(readField(body,"token"),context.now());
    return result.status==="confirmed"
      ?authResponse({status:"confirmed",unsubscribeToken:result.unsubscribeToken},200)
      :authError("invalid_token",400);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    return authError("waitlist_unavailable",503,{"Retry-After":"60"});
  }
}

/** Unsubscribe. Idempotent: the same link twice is still a success. */
async function unsubscribe(request:Request,context:AuthContext):Promise<Response> {
  const guarded=await guardMutation(request,context);
  if(guarded instanceof Response)return guarded;
  context=guarded;
  const limited=await guardRate(context,"waitlistToken",clientIdentity(request));
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  try {
    const result=await new WaitlistService(context.db).unsubscribe(readField(body,"token"),context.now());
    return result.status==="unsubscribed"?authResponse({status:"unsubscribed"},200):authError("invalid_token",400);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    return authError("waitlist_unavailable",503,{"Retry-After":"60"});
  }
}

export const handleWaitlistSignup=mutationHandler(signup);
export const handleWaitlistConfirm=mutationHandler(confirm);
export const handleWaitlistUnsubscribe=mutationHandler(unsubscribe);

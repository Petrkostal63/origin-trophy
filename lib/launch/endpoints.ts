import { AuthorizationService } from "../auth/guards.ts";
import { MutationPermissionError } from "../auth/mutation-database.ts";
import { authError, authResponse, authorizationResponse, guardMutation, guardRate, mutationHandler,
  type AuthContext } from "../auth/http.ts";
import { canAdminister } from "../auth/roles.ts";
import { LaunchMilestoneService } from "./milestone-service.ts";

/**
 * The operator's milestone sync: records every milestone the real counts have
 * reached (idempotent, audited) and returns the reached ones with their posts.
 *
 * It is a POST because it writes, so it passes the same gate as every mutation:
 * method, Origin, session-bound CSRF. Then the server decides who may: an active
 * account whose platform role is `admin`, read from the session resolution and
 * never from anything the client says. The page that calls it is only a view;
 * a signed-out visitor and an ordinary account get the same refusal here.
 */
async function sync(request:Request,context:AuthContext):Promise<Response> {
  const guarded=await guardMutation(request,context);
  if(guarded instanceof Response)return guarded;
  context=guarded;
  let account;
  try { account=await new AuthorizationService(context.db).requireActiveAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  if(!canAdminister(account.platformRole))return authError("unauthorized",403);
  const limited=await guardRate(context,"launchMilestones",account.accountId);
  if(limited)return limited;
  try {
    return authResponse(await new LaunchMilestoneService(context.db).sync(account.accountId,context.now()),200);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    return authError("milestones_unavailable",503,{"Retry-After":"30"});
  }
}

export const handleMilestoneSync=mutationHandler(sync);

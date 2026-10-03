import { AuthorizationService } from "./guards.ts";
import { MutationPermissionError } from "./mutation-database.ts";
import { isLocale } from "../i18n/locales.ts";
import { authError, authResponse, authorizationResponse, guardMutation, guardRate,
  mutationHandler, readJsonBody, type AuthContext } from "./http.ts";

async function updateLocale(request:Request,context:AuthContext):Promise<Response> {
  const guarded=await guardMutation(request,context);
  if(guarded instanceof Response)return guarded;
  context=guarded; // Preserve the request-local, atomic session/role capability.
  let account;
  try {account=await new AuthorizationService(context.db).requireActiveAccount(request,context.now());}
  catch(error) {return authorizationResponse(error);}
  const limited=await guardRate(context,"localePreference",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body||!isLocale(body.locale))return authError("invalid_locale",400);
  try {
    // Only the cryptographically resolved caller's account; no identity in the body.
    const updated=await context.db.prepare(`UPDATE accounts SET preferred_locale=?
      WHERE id=? AND disabled_at IS NULL AND lifecycle_state='active' RETURNING id`)
      .bind(body.locale,account.accountId).all<{id:string}>();
    return updated.results.length===1?authResponse({status:"updated",locale:body.locale},200)
      :authError("unauthorized",403);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    return authError("locale_unavailable",503);
  }
}
export const handleUpdatePreferredLocale=mutationHandler(updateLocale);

import { chooseLocale } from "../i18n/locales.ts";
import { readCookie } from "./http.ts";
import { MutationPermissionError } from "./mutation-database.ts";
import { AccountService, MAX_RESET_REQUEST_AGE_MS } from "./accounts.ts";
import { AuthorizationService } from "./guards.ts";
import { AccountLifecycleService } from "./lifecycle.ts";
import { NOTIFICATION_CATEGORIES, NotificationPreferenceService } from "./notifications.ts";
import { SESSION_LIFETIME_MS } from "./session.ts";
import { clearedSessionCookie, sessionCookie } from "./cookies.ts";
import { CsrfProtection, csrfCookie, ANONYMOUS_BINDING } from "./csrf.ts";
import {
  authError, authResponse, authorizationResponse, capabilityUnavailable, clientIdentity, verificationMailDeferred,
  guardMutation, mutationHandler, guardRate, readField, readJsonBody, type AuthContext,
} from "./http.ts";

/**
 * The HTTP boundary. Every handler does the same four things and nothing more:
 * parse the request, enforce method/CSRF/rate limits, call the reviewed service,
 * translate the result. No password hashing, token minting, session issuing or
 * reset bookkeeping is reimplemented here - all of that stays in the P0.2A and
 * P0.2B services that already passed review.
 */
const services=(context:AuthContext)=>({
  accounts:new AccountService(context.db,context.iterations,context.protector),
  authorization:new AuthorizationService(context.db),
  lifecycle:new AccountLifecycleService(context.db,context.iterations),
  notifications:new NotificationPreferenceService(context.db),
});

/** Safe, non-mutating: hands out the CSRF token the client echoes back. */
export async function handleCsrfToken(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  const { authorization }=services(context);
  let identity;
  // Same treatment as guardMutation: a session store that cannot answer is a
  // controlled 503, not an exception escaping into whatever the framework does
  // with it, and not a quiet downgrade to an anonymous binding that would then
  // disagree with the mutation side.
  try { identity=await authorization.optionalSession(request,context.now()); }
  catch { return authError("session_unavailable",503,{"Retry-After":"30"}); }
  const token=await context.csrf.issue(identity?.sessionId??ANONYMOUS_BINDING);
  return authResponse({token},200,{"Set-Cookie":csrfCookie(token,context.secureCookies)});
}

async function guardedhandleSignUp(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const limited=await guardRate(context,"signUp",clientIdentity(request));
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  // The human check (Turnstile) comes before any account work, so a bot learns
  // nothing about which addresses exist and creates nothing.
  if(context.humanCheck) {
    const ip=request.headers.get("cf-connecting-ip");
    if(!await context.humanCheck(readField(body,"turnstileToken"),ip&&ip.length<=64?ip:null))
      return authError("human_check_failed",400);
  }
  // Refused before any account-dependent work, on a static server fact, exactly
  // like the reset and resend routes: "verification_pending" must never be
  // promised, and no account created, when there is no queue to carry the mail.
  if(!context.verificationScheduler)return capabilityUnavailable();
  const { accounts }=services(context);
  let result;
  try {
    // Neutral by construction: the service returns the same result whether or
    // not the address was taken. A new account's verification request goes to
    // the queue after the account commits; an existing address schedules nothing.
    result=await accounts.signUp({email:readField(body,"email"),password:readField(body,"password"),
      locale:chooseLocale(readCookie(request,"ot-language")??undefined,request.headers.get("accept-language")??"")},
      context.now(),undefined,context.verificationScheduler);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    return authError("invalid_request",400);
  }
  // A queue that refused the request after the account committed is a distinct
  // 503: the copy must send the person to resend, not to sign up again.
  if(result.status==="verification_mail_deferred")return verificationMailDeferred();
  // The address already has an account (founder request, 2026-10-18): its
  // owner is told by mail with a link to sign in or set a new password. Never a
  // verification link: an unverified account may have been registered by
  // someone else with a password they know, and verifying it would hand that
  // person the account. Completing the reset proves the mailbox, replaces the
  // password, ends every session and verifies the address. The response
  // is unchanged, so nobody else learns that the account exists. Throttled per
  // address, silently, so sign-up cannot be used to flood someone's inbox.
  if(result.existing) {
    try {
      const address=readField(body,"email").trim().toLowerCase();
      if(!await guardRate(context,"existingAccountNotice",address)) {
        await accounts.requestPasswordReset(address,context.now(),context.resetScheduler);
      }
    } catch { /* the notice is a courtesy; the neutral answer stands either way */ }
  }
  return authResponse({status:"verification_pending"},202);
}

async function guardedhandleSignIn(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const limited=await guardRate(context,"signIn",clientIdentity(request));
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  // Two counters, because one address is the thing an attacker attacks and one
  // source is the thing they spread out. The limit above is per source, which a
  // botnet defeats by using many; this one is per identifier, which caps the
  // guesses any single account can receive no matter how many sources try. It is
  // consumed for every identifier, existing or not, and its refusal is the same
  // 429 either way, so it cannot be used to ask whether an account exists.
  const identifier=readField(body,"email").trim().toLowerCase();
  const perAccount=await guardRate(context,"signInPerAccount",identifier);
  if(perAccount)return perAccount;
  const { accounts }=services(context);
  const result=await accounts.signIn({email:readField(body,"email"),password:readField(body,"password"),
    totpCode:readField(body,"totpCode")},context.now());
  // Named separately from a rejection: it is only ever reached with a correct
  // password, and the person needs to be told a code is wanted.
  if(result.status==="second_factor_required")
    return authError("second_factor_required",401);
  if(result.status!=="authenticated")return authError("invalid_credentials",401);
  // The session identity changed, so the CSRF token is re-bound to it; a token
  // minted while anonymous must not keep working against the new session.
  const rotated=await context.csrf.issue(result.sessionId);
  return new Response(JSON.stringify({status:"authenticated"}),{status:200,headers:[
    ["Content-Type","application/json; charset=utf-8"],
    ["Cache-Control","no-store, private"],
    ["X-Content-Type-Options","nosniff"],
    ["Set-Cookie",sessionCookie(
      {APP_ENV:context.secureCookies?"production":"development",APP_BASE_URL:context.appOrigin},
      result.token,Math.floor(SESSION_LIFETIME_MS/1000))],
    ["Set-Cookie",csrfCookie(rotated,context.secureCookies)],
  ]});
}

/** Revokes the server-side session; clearing the cookie alone would prove nothing. */
export async function handleSignOut(request:Request,context:AuthContext):Promise<Response> {
  // The one mutation a read-only role may make: a session that cannot be ended
  // would be left live on whatever machine the guest credential was used on.
  const blocked=await guardMutation(request,context,{guestMay:"sign-out"});
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { accounts,authorization }=services(context);
  const identity=await authorization.optionalSession(request,context.now());
  if(identity)await accounts.signOut(identity,context.now());
  const cookieEnv={APP_ENV:context.secureCookies?"production":"development",APP_BASE_URL:context.appOrigin};
  return new Response(JSON.stringify({status:"signed_out"}),{status:200,headers:[
    ["Content-Type","application/json; charset=utf-8"],
    ["Cache-Control","no-store, private"],
    ["Set-Cookie",clearedSessionCookie(cookieEnv)],
    ["Set-Cookie",csrfCookie(await context.csrf.issue(ANONYMOUS_BINDING),context.secureCookies)],
  ]});
}

async function guardedhandleRequestEmailVerification(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { accounts,authorization }=services(context);
  let account;
  try { account=await authorization.requireActiveAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"verificationRequest",account.accountId);
  if(limited)return limited;
  // Nothing is minted on this path at all now: the request is only scheduled.
  // An unconfigured queue, or one that refuses the request, both become the same
  // generic 503, so 202 means the request is durably accepted and nothing else.
  if(!context.verificationScheduler)return capabilityUnavailable();
  const result=await accounts.requestEmailVerification(account.accountId,context.now(),context.verificationScheduler);
  if(result.status==="delivery_unavailable")return capabilityUnavailable();
  return authResponse({status:"verification_sent"},202);
}

async function guardedhandleVerifyEmail(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const limited=await guardRate(context,"verificationConsume",clientIdentity(request));
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const { accounts }=services(context);
  const result=await accounts.verifyEmail(readField(body,"token"),context.now());
  return result.status==="verified"
    ?authResponse({status:"verified"},200)
    :authError("verification_failed",400);
}

async function guardedhandlePasswordResetRequest(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const body=await readJsonBody(request);
  // The limit is keyed on the client address only. Keying it on the mailbox as
  // well would make a known address run out of attempts on a different schedule
  // from an unknown one, which is the enumeration signal the neutral response
  // exists to remove.
  const limited=await guardRate(context,"passwordResetRequest",clientIdentity(request));
  if(limited)return limited;
  // Refused before any account-dependent work, on a purely static server fact,
  // so the answer is identical for every address and reveals nothing. Returning
  // 202 with no durable queue behind it would tell someone their reset was on
  // its way when nothing had been scheduled at all.
  if(!context.resetScheduler)return capabilityUnavailable();
  if(!body)return authResponse({status:"reset_requested"},202);
  const { accounts }=services(context);
  const result=await accounts.requestPasswordReset(readField(body,"email"),context.now(),context.resetScheduler);
  // A queue that exists but failed is the same answer to the caller as a queue
  // that was never configured: the same generic 503, carrying nothing about the
  // provider, the address or the account.
  if(result.status==="delivery_unavailable")return capabilityUnavailable();
  return authResponse({status:"reset_requested"},202);
}

async function guardedhandlePasswordResetComplete(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const limited=await guardRate(context,"passwordResetComplete",clientIdentity(request));
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const { accounts }=services(context);
  const result=await accounts.completePasswordReset(readField(body,"token"),readField(body,"password"),context.now());
  return result.status==="reset"
    ?authResponse({status:"reset"},200)
    :authError("reset_failed",400);
}

async function guardedhandlePasswordChange(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { accounts,authorization }=services(context);
  let account;
  try { account=await authorization.requireActiveAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"passwordChange",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const result=await accounts.changePassword(account,readField(body,"currentPassword"),
    readField(body,"newPassword"),context.now());
  if(result.status!=="changed")return authError("password_change_failed",400);
  // Every session was revoked, including this one, so the browser is left with
  // no stale credential and a fresh anonymous CSRF token.
  return deauthenticatedResponse({status:"changed"},context);
}

/**
 * The response for an operation that revoked every session, including the
 * caller's own: the session cookie is cleared and the CSRF token is re-bound to
 * the anonymous identity, so the browser is left with nothing stale.
 */
async function deauthenticatedResponse(body:unknown,context:AuthContext):Promise<Response> {
  const cookieEnv={APP_ENV:context.secureCookies?"production":"development",APP_BASE_URL:context.appOrigin};
  return new Response(JSON.stringify(body),{status:200,headers:[
    ["Content-Type","application/json; charset=utf-8"],
    ["Cache-Control","no-store, private"],
    ["Set-Cookie",clearedSessionCookie(cookieEnv)],
    ["Set-Cookie",csrfCookie(await context.csrf.issue(ANONYMOUS_BINDING),context.secureCookies)],
  ]});
}

/**
 * Reads the person's own notification preferences. Safe method, so no CSRF
 * token is required, but it still needs an authenticated active account: these
 * are account facts, not public ones, and authResponse marks them no-store.
 *
 * The category registry travels with the answer so a client never has to
 * hard-code which categories exist or which of them it may offer a switch for.
 */
export async function handleReadNotificationPreferences(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET, POST"});
  const { authorization,notifications }=services(context);
  let account;
  try { account=await authorization.requireActiveAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  return authResponse({preferences:await notifications.resolve(account.accountId),
    categories:NOTIFICATION_CATEGORIES},200);
}

async function guardedhandleUpdateNotificationPreferences(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { authorization,notifications }=services(context);
  let account;
  try { account=await authorization.requireActiveAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"notificationPreferences",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const result=await notifications.update(account.accountId,body.preferences,context.now());
  if(result.status==="updated")
    return authResponse({status:"updated",preferences:result.preferences},200);
  // The reasons are reported rather than collapsed: the caller is authenticated
  // and asking about their own account, so there is nothing to withhold, and
  // "you cannot switch security mail off" is the one answer a preferences form
  // genuinely has to be able to show.
  if(result.reason==="account_unavailable")return authError("unauthorized",403);
  return authError(result.reason,400);
}

/**
 * Self-service deactivation. Requires the current password as well as the
 * session, because it revokes every session the account has: a stolen cookie
 * must not be enough to lock the real owner out.
 */
async function guardedhandleAccountDeactivate(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { authorization,lifecycle }=services(context);
  let account;
  try { account=await authorization.requireActiveAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"accountLifecycle",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const result=await lifecycle.deactivate(account,readField(body,"currentPassword"),context.now());
  if(result.status!=="deactivated")return authError("deactivation_failed",400);
  return deauthenticatedResponse({status:"deactivated"},context);
}

/**
 * Reactivation cannot be authenticated: both user-initiated states are disabled,
 * so there is no resolvable session. It therefore takes credentials, is rate
 * limited on the client address exactly like sign-in, and answers with the same
 * single rejection for every failure - a suspended account, which self-service
 * must never lift, and a deletion request past its grace period included.
 *
 * This is also how a pending deletion request is withdrawn; there is no separate
 * authenticated route for that, because the request revoked the session it would
 * have needed.
 *
 * No session is issued here. Success restores the account and the person signs
 * in through the reviewed sign-in path.
 */
async function guardedhandleAccountReactivate(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const limited=await guardRate(context,"accountReactivate",clientIdentity(request));
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const { lifecycle }=services(context);
  const result=await lifecycle.reactivate(
    {email:readField(body,"email"),password:readField(body,"password")},context.now());
  if(result.status!=="reactivated")return authError("invalid_credentials",401);
  return authResponse({status:"reactivated"},200);
}

/**
 * Records a deletion request and takes the account out of service at the same
 * time: sessions are revoked, so this ends the caller's own session and clears
 * the cookie exactly like a deactivation.
 *
 * Nothing is erased. The response carries the end of the grace period, because
 * that is the deadline the person has to act on if they change their mind, and
 * withdrawal goes through the reactivation route rather than an authenticated
 * one - there is no authenticated session left to use.
 */
async function guardedhandleAccountDeletionRequest(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { authorization,lifecycle }=services(context);
  let account;
  try { account=await authorization.requireActiveAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"accountLifecycle",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const result=await lifecycle.requestDeletion(account,readField(body,"currentPassword"),context.now());
  if(result.status!=="deletion_requested")return authError("deletion_request_failed",400);
  return deauthenticatedResponse({status:"deletion_requested",
    deletionRequestedAt:result.deletionRequestedAt,gracePeriodEndsAt:result.gracePeriodEndsAt,
    erasure:"deferred"},context);
}

export { CsrfProtection, MAX_RESET_REQUEST_AGE_MS };

export const handleSignUp=mutationHandler(guardedhandleSignUp);
export const handleSignIn=mutationHandler(guardedhandleSignIn);
export const handleRequestEmailVerification=mutationHandler(guardedhandleRequestEmailVerification);
export const handleVerifyEmail=mutationHandler(guardedhandleVerifyEmail);
export const handlePasswordResetRequest=mutationHandler(guardedhandlePasswordResetRequest);
export const handlePasswordResetComplete=mutationHandler(guardedhandlePasswordResetComplete);
export const handlePasswordChange=mutationHandler(guardedhandlePasswordChange);
export const handleUpdateNotificationPreferences=mutationHandler(guardedhandleUpdateNotificationPreferences);
export const handleAccountDeactivate=mutationHandler(guardedhandleAccountDeactivate);
export const handleAccountReactivate=mutationHandler(guardedhandleAccountReactivate);
export const handleAccountDeletionRequest=mutationHandler(guardedhandleAccountDeletionRequest);

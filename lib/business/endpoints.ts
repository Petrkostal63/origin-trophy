import { AuthorizationService } from "../auth/guards.ts";
import {
  authError, authResponse, authorizationResponse, capabilityUnavailable, clientIdentity,
  guardMutation, guardRate, readField, readJsonBody, type AuthContext,
} from "../auth/http.ts";
import { BusinessOnboardingService, BUSINESS_DRAFT_FIELDS, REQUIRED_BUSINESS_DRAFT_FIELDS } from "./onboarding.ts";
import { BusinessSubmissionService } from "./submission.ts";

/**
 * The Business onboarding HTTP boundary.
 *
 * It reuses the reviewed P0.2C envelope without exception: POST only, Origin
 * checked, session-bound CSRF, persistent rate limiting, and identity taken
 * solely from the session cookie. No route here reads an identity header.
 *
 * The gate is deliberately layered, because the two email facts are different:
 *
 *   authenticated          - a resolvable session, so a disabled or deactivated
 *                            account is already refused by the reviewed guard;
 *   verified account email - requireVerifiedAccount, the generic P0.2 fact;
 *   verified work email    - the Business standing this slice creates, checked
 *                            by the service against the draft, never here.
 *
 * Consuming a claim token is the one unauthenticated route, exactly like generic
 * email verification: the token is the proof, and requiring a session as well
 * would break the ordinary "open the link on your phone" case.
 */
const services=(context:AuthContext)=>({
  authorization:new AuthorizationService(context.db),
  onboarding:new BusinessOnboardingService(context.db),
});

/** The shape the client needs to render the form without duplicating the rules. */
const draftContract={fields:BUSINESS_DRAFT_FIELDS,required:REQUIRED_BUSINESS_DRAFT_FIELDS};

export async function handleReadBusinessDraft(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET, POST"});
  const { authorization,onboarding }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const draft=await onboarding.read(account.accountId);
  return authResponse({draft,contract:draftContract},200);
}

export async function handleSaveBusinessDraft(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked)return blocked;
  const { authorization,onboarding }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"businessDraftSave",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const expected=body.expectedRevision;
  if(expected!==undefined&&expected!==null&&!Number.isSafeInteger(expected))
    return authError("invalid_request",400);
  const result=await onboarding.save(account.accountId,body.fields,
    typeof expected==="number"?expected:null,context.now());
  if(result.status==="saved")return authResponse({status:"saved",draft:result.draft},200);
  if(result.reason==="revision_conflict")
    // 409 rather than 400: the client should reload and re-apply, which is a
    // different remedy from "your input was wrong".
    return authError("revision_conflict",409);
  if(result.reason==="account_unavailable")return authError("unauthorized",403);
  // 409 as well, and for the same reason: the form is refused because the server
  // state moved on, not because the input was wrong. Submitted is permanent,
  // though, so the client says so rather than offering a reload.
  if(result.reason==="already_submitted")return authError("already_submitted",409);
  if(result.reason==="invalid_field")
    return authResponse({error:"invalid_field",field:result.field},400);
  return authError("invalid_request",400);
}

/**
 * Submission. The heaviest write in the flow - it creates a company, a
 * participant, a membership and an application - so it sits behind the same
 * envelope as every other mutation plus its own small budget.
 *
 * The gate is the same layered one: a live session, a verified ACCOUNT email
 * here, and the verified WORK email checked by the service against the draft.
 * Neither email fact ever stands in for the other.
 */
export async function handleSubmitBusinessApplication(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked)return blocked;
  const { authorization }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"businessSubmit",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const expected=body.expectedRevision;
  if(expected!==undefined&&expected!==null&&!Number.isSafeInteger(expected))
    return authError("invalid_request",400);
  const result=await new BusinessSubmissionService(context.db)
    .submit(account.accountId,typeof expected==="number"?expected:null,context.now());
  if(result.status==="submitted")
    return authResponse({status:"submitted",companyId:result.companyId,draft:result.draft},201);
  // Not an error. A retried submission of the same application is that same
  // application, and the client shows the person what already happened.
  if(result.status==="already_submitted")
    return authResponse({status:"already_submitted",companyId:result.companyId,draft:result.draft},200);
  if(result.reason==="account_unavailable")return authError("unauthorized",403);
  if(result.reason==="revision_conflict")return authError("revision_conflict",409);
  return authResponse({error:"submission_failed",reason:result.reason},400);
}

export async function handleRequestWorkEmailVerification(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked)return blocked;
  const { authorization,onboarding }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"workEmailVerificationRequest",account.accountId);
  if(limited)return limited;
  // Refused on a static server fact before anything is minted, exactly like the
  // reset and verification routes: a 202 with no durable queue behind it would
  // tell somebody their claim mail is on the way when nothing was scheduled.
  if(!context.workEmailScheduler)return capabilityUnavailable();
  const result=await onboarding.requestWorkEmailVerification(account.accountId,context.now(),
    context.workEmailScheduler);
  if(result.status==="verification_sent")return authResponse({status:"verification_sent"},202);
  if(result.status==="delivery_unavailable")return capabilityUnavailable();
  return authResponse({error:"work_email_verification_failed",reason:result.reason},400);
}

/**
 * Consuming the claim token. Unauthenticated by design, so the link works when
 * it is opened from the work mailbox on another device; the token carries the
 * account binding and the service enforces the rest.
 */
export async function handleVerifyWorkEmail(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked)return blocked;
  const limited=await guardRate(context,"workEmailVerify",clientIdentity(request));
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const { onboarding }=services(context);
  const result=await onboarding.verifyWorkEmail(readField(body,"token"),context.now());
  // One rejection for malformed, unknown, expired, already-used and wrong-purpose
  // alike, matching the reviewed generic verification route.
  return result.status==="verified"
    ?authResponse({status:"verified"},200)
    :authError("work_email_verification_failed",400);
}

export async function handleRequestBusinessManualReview(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked)return blocked;
  const { authorization,onboarding }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"businessManualReview",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const result=await onboarding.requestManualReview(account.accountId,body.reason,context.now());
  if(result.status==="manual_review_requested")
    return authResponse({status:"manual_review_requested",draft:result.draft},200);
  return authResponse({error:"manual_review_failed",reason:result.reason},400);
}

import { AuthorizationService } from "../auth/guards.ts";
import {
  authError, authResponse, authorizationResponse, capabilityUnavailable, clientIdentity,
  guardMutation, mutationHandler, guardRate, readField, readJsonBody, type AuthContext,
} from "../auth/http.ts";
import { BusinessOnboardingService, BUSINESS_DRAFT_FIELDS, REQUIRED_BUSINESS_DRAFT_FIELDS } from "./onboarding.ts";
import {
  BUSINESS_PARTICIPATION_TERMS,
  BUSINESS_PARTICIPATION_TERMS_PATH, BUSINESS_PARTICIPATION_TERMS_STATEMENT,
  BUSINESS_PARTICIPATION_TERMS_VERSION,
} from "./participation-terms.ts";
import { BusinessSubmissionService } from "./submission.ts";
import { isCzechIco, lookupAres, normalizeIco, type AresResult } from "./ares.ts";
import { BusinessReviewService } from "./review.ts";
import { BusinessPaymentStepService } from "./payment-step.ts";
import { newOrderId, BusinessCheckoutService, type CheckoutProvider, type CheckoutRefusal } from "./checkout.ts";
import { BusinessTopupService, type TopupRefusal } from "./topup.ts";
import { BUSINESS_PAYMENT_TERMS_VERSION } from "./payment-terms.ts";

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

/**
 * The shape the client needs to render the form without duplicating the rules.
 *
 * The participation terms travel with it - the exact version a submission must
 * carry, the statement the checkbox is about, and where the full document is
 * published - so the server states them rather than trusting a client to have
 * the same copy. The terms module is the one source of all three.
 */
const draftContract={fields:BUSINESS_DRAFT_FIELDS,required:REQUIRED_BUSINESS_DRAFT_FIELDS,
  terms:{version:BUSINESS_PARTICIPATION_TERMS_VERSION,
    statement:BUSINESS_PARTICIPATION_TERMS_STATEMENT,
    summary:BUSINESS_PARTICIPATION_TERMS.summary,
    path:BUSINESS_PARTICIPATION_TERMS_PATH}};

/**
 * The ARES autofill for a Czech applicant (lib/business/ares.ts): a verified
 * account asks for one IČO and gets the register's name and address, or
 * not_found / unavailable. Read-only; it writes nothing and decides nothing.
 */
export async function handleAresLookup(request:Request,context:AuthContext,
  lookup:(ico:string)=>Promise<AresResult>=lookupAres):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  const { authorization }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const ico=normalizeIco(new URL(request.url).searchParams.get("ico")??"");
  if(!isCzechIco(ico))return authResponse({status:"invalid"},200);
  const limited=await guardRate(context,"aresLookup",account.accountId);
  if(limited)return limited;
  return authResponse(await lookup(ico),200);
}

export async function handleReadBusinessDraft(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET, POST"});
  const { authorization,onboarding }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const draft=await onboarding.read(account.accountId);
  return authResponse({draft,contract:draftContract},200);
}

async function guardedhandleSaveBusinessDraft(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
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
  // 409 as well: the input was fine, the server state forbids it. The client
  // says what can be done about it, which is different from every other refusal.
  if(result.reason==="claim_locked")return authError("claim_locked",409);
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
 *
 * The acceptance of the participation terms is passed through EXACTLY as the
 * body carried it - no coercion, no default, no `Boolean(...)` - because the
 * service's whole guard is that only literal `true` and the literal current
 * version pass. The account it is recorded against is never read from the body:
 * it is the one the session resolved to, above.
 */
async function guardedhandleSubmitBusinessApplication(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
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
    .submit(account.accountId,typeof expected==="number"?expected:null,
      {accepted:body.termsAccepted,version:body.termsVersion},context.now());
  if(result.status==="submitted")
    return authResponse({status:"submitted",companyId:result.companyId,draft:result.draft},201);
  // 200 rather than 201: a resubmission corrects the business that already
  // exists, it does not create a second one.
  if(result.status==="resubmitted")
    return authResponse({status:"resubmitted",companyId:result.companyId,draft:result.draft},200);
  // Not an error. A retried submission of the same application is that same
  // application, and the client shows the person what already happened.
  if(result.status==="already_submitted")
    return authResponse({status:"already_submitted",companyId:result.companyId,draft:result.draft},200);
  if(result.reason==="account_unavailable")return authError("unauthorized",403);
  if(result.reason==="revision_conflict")return authError("revision_conflict",409);
  // 409 rather than 400, and the same remedy as any other stale page: the input
  // was not wrong, the document moved. The body still names the current version
  // so the client can say which terms have to be read again.
  if(result.reason==="terms_version_stale")
    return authResponse({error:"terms_version_stale",reason:result.reason,
      termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION},409);
  return authResponse({error:"submission_failed",reason:result.reason},400);
}

/**
 * The payment step, as the applicant's own screen reads it.
 *
 * GET only, and that is the whole point of this slice: the unlock is a
 * server-derived state, not an action. There is deliberately no POST here - no
 * checkout exists, and a route that accepted one would be a control that takes
 * money through a boundary nobody has reviewed. Anything but GET is 405.
 *
 * The company is derived from the account's own application rather than taken
 * from the request, exactly as the brand-asset read does, and the service then
 * authorizes that company against real membership anyway - so this is
 * convenience for the screen and not the thing that protects anything. Before
 * submission there is no company for a payment step to belong to, which is a
 * state the screen renders rather than an error.
 */
export async function handleReadPaymentStep(request:Request,context:AuthContext,providerConfigured=false):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  const { authorization,onboarding }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const companyId=(await onboarding.read(account.accountId))?.companyId??null;
  if(companyId===null)return authResponse({companyId:null,payment:null},200);
  const result=await new BusinessPaymentStepService(context.db)
    .readiness(account.accountId,companyId,providerConfigured,context.checkoutMode??"test");
  if(result.status==="rejected")return authError("forbidden",403);
  return authResponse({companyId,payment:result.value},200);
}

/** How each refusal of a checkout reaches the browser. */
const checkoutStatus:Record<CheckoutRefusal,number>={
  forbidden:403,invalid_request:400,terms_required:400,terms_version_stale:409,
  amount_below_minimum:400,amount_too_large:400,entered:409,pricing_missing:409,campaign_closed:409,
  quote_changed:409,provider_unavailable:503,too_many_attempts:429,payment_settling:409,reentry_needs_approval:409,
};

/**
 * Starts - or resumes - the company's entry checkout (P0.5, test mode).
 *
 * The same envelope as every other Business write: POST, Origin, the
 * session-bound CSRF token, a verified account, a persistent rate limit, and
 * the identity taken from the session alone. The company, the amount and the
 * terms come from the body and are then decided by `BusinessCheckoutService`
 * against durable state - who may pay, the active price, the tier's places.
 * The browser is sent to the provider with the returned address; nothing here
 * credits anything.
 */
async function guardedhandleStartCheckout(request:Request,context:AuthContext,provider:CheckoutProvider|null):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { authorization }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"businessCheckout",account.accountId);
  if(limited)return limited;
  // No provider here means no checkout can open: said plainly, before anything is written.
  if(!provider)return authError("checkout_unavailable",503);
  // A provider for other money than this deployment's opens nothing.
  if(provider.mode!==(context.checkoutMode??"test"))return authError("checkout_unavailable",503);
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const result=await new BusinessCheckoutService(context.db,newOrderId,provider.mode).start(account.accountId,
    {companyId:body.companyId,amountMinor:body.amountMinor,termsAccepted:body.termsAccepted,termsVersion:body.termsVersion},
    context.now(),provider);
  if(result.status!=="rejected")
    return authResponse({status:result.status,orderId:result.orderId,url:result.url},result.status==="created"?201:200);
  return authResponse({error:result.reason,
    ...(result.quote?{quote:result.quote}:{}),
    ...(result.reason==="terms_version_stale"?{termsVersion:BUSINESS_PAYMENT_TERMS_VERSION}:{})},
    checkoutStatus[result.reason]);
}

export const handleStartCheckout=(provider:CheckoutProvider|null)=>
  mutationHandler((request,context)=>guardedhandleStartCheckout(request,context,provider));

/** How each refusal of a top-up reaches the browser. */
const topupStatus:Record<TopupRefusal,number>={
  forbidden:403,invalid_request:400,terms_required:400,terms_version_stale:409,
  amount_below_minimum:400,amount_too_large:400,no_entry:409,pricing_missing:409,campaign_closed:409,topups_disabled:409,
  quote_changed:409,provider_unavailable:503,too_many_attempts:429,payment_settling:409,dispute_open:409,reentry_needs_approval:409,
  /** An honest conflict with the company's own state, not a rate limit: 3 top-ups per rolling day; an operator can grant an exception. */
  topup_daily_cap:409,
};

/**
 * Starts - or resumes - the company's top-up checkout (P0.5, test mode): the
 * checkout envelope exactly - POST, Origin, CSRF, a verified account, the same
 * persistent rate limit, identity from the session alone - and the service
 * decides who may pay, the amount floor and the daily limit against durable
 * state. Nothing here credits anything.
 */
async function guardedhandleStartTopup(request:Request,context:AuthContext,provider:CheckoutProvider|null):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { authorization }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"businessCheckout",account.accountId);
  if(limited)return limited;
  if(!provider)return authError("checkout_unavailable",503);
  if(provider.mode!==(context.checkoutMode??"test"))return authError("checkout_unavailable",503);
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const result=await new BusinessTopupService(context.db,newOrderId,provider.mode).start(account.accountId,
    {companyId:body.companyId,amountMinor:body.amountMinor,termsAccepted:body.termsAccepted,termsVersion:body.termsVersion},
    context.now(),provider);
  if(result.status!=="rejected")
    return authResponse({status:result.status,orderId:result.orderId,url:result.url,amountMinor:result.amountMinor},result.status==="created"?201:200);
  return authResponse({error:result.reason,
    ...(result.quote?{quote:result.quote}:{}),
    ...(result.reason==="terms_version_stale"?{termsVersion:BUSINESS_PAYMENT_TERMS_VERSION}:{})},
    topupStatus[result.reason]);
}

export const handleStartTopup=(provider:CheckoutProvider|null)=>
  mutationHandler((request,context)=>guardedhandleStartTopup(request,context,provider));

/**
 * The provisional rank effect of a proposed top-up. A read with a body, so it
 * rides the same POST envelope (Origin, CSRF, verified account, rate limit);
 * it writes nothing and any member of the approved company may ask.
 */
async function guardedhandlePreviewTopup(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { authorization }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"businessCheckout",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const result=await new BusinessTopupService(context.db,newOrderId,context.checkoutMode??"test").preview(account.accountId,
    {companyId:body.companyId,amountMinor:body.amountMinor},context.now());
  if(result.status==="ok")return authResponse({status:"ok",effect:result.effect},200);
  return authResponse({error:result.reason,...(result.quote?{quote:result.quote}:{})},topupStatus[result.reason]);
}

export const handlePreviewTopup=mutationHandler(guardedhandlePreviewTopup);

async function guardedhandleRequestWorkEmailVerification(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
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
async function guardedhandleVerifyWorkEmail(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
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

async function guardedhandleRequestBusinessManualReview(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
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

/**
 * The reviewer surface.
 *
 * Every route here is authorized server-side against the platform reviewer role
 * by the service, never by anything the browser sends, and a reviewer may not
 * act on a company they belong to. There is deliberately no reviewer UI in this
 * slice - the admin workspace is later work - so these are the callable surface
 * and nothing in the public site links to them.
 */
function reviewService(context:AuthContext) { return new BusinessReviewService(context.db); }

/** Refusals shared by the reviewer routes, mapped to what the caller can do. */
function reviewRefusal(reason:string):Response {
  if(reason==="forbidden"||reason==="own_company")return authError(reason,403);
  if(reason==="not_found")return authError("not_found",404);
  if(reason==="revision_conflict")return authError("revision_conflict",409);
  return authResponse({error:"review_failed",reason},400);
}

export async function handleReviewQueue(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  const { authorization }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  try { return authResponse({applications:await reviewService(context).queue(account.accountId)},200); }
  catch { return authError("forbidden",403); }
}

async function guardedhandleStartReview(request:Request,context:AuthContext):Promise<Response> {
  return reviewDecision(request,context,"start");
}

async function guardedhandleRequestApplicationChanges(request:Request,context:AuthContext):Promise<Response> {
  return reviewDecision(request,context,"changes");
}

/**
 * Both reviewer decisions share one envelope, because they share every part of
 * it: the reviewed mutation guard, the verified-account gate, a rate limit
 * keyed on the reviewer, and an exact expected revision so two reviewers working
 * the same queue cannot overwrite each other.
 */
async function reviewDecision(request:Request,context:AuthContext,
  kind:"start"|"changes"):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { authorization }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"businessReview",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const companyId=readField(body,"companyId");
  const expected=body.expectedRevision;
  if(typeof companyId!=="string"||!companyId||!Number.isSafeInteger(expected))
    return authError("invalid_request",400);
  const notes=typeof body.notes==="string"?body.notes:"";
  const service=reviewService(context);
  const result=kind==="start"
    ?await service.startReview(account.accountId,companyId,expected as number,notes,context.now())
    :await service.requestChanges(account.accountId,companyId,expected as number,notes,context.now());
  if(result.status==="rejected")return reviewRefusal(result.reason);
  return authResponse({status:result.status,application:result.application},200);
}

export const handleSaveBusinessDraft=mutationHandler(guardedhandleSaveBusinessDraft);
export const handleSubmitBusinessApplication=mutationHandler(guardedhandleSubmitBusinessApplication);
export const handleRequestWorkEmailVerification=mutationHandler(guardedhandleRequestWorkEmailVerification);
export const handleVerifyWorkEmail=mutationHandler(guardedhandleVerifyWorkEmail);
export const handleRequestBusinessManualReview=mutationHandler(guardedhandleRequestBusinessManualReview);

export const handleStartReview=mutationHandler(guardedhandleStartReview);
export const handleRequestApplicationChanges=mutationHandler(guardedhandleRequestApplicationChanges);

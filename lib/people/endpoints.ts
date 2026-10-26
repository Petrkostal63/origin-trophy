import { MutationPermissionError } from "../auth/mutation-database.ts";
import { AuthorizationService } from "../auth/guards.ts";
import { authError, authResponse, authorizationResponse, guardMutation, guardRate, mutationHandler,
  readJsonBody, type AuthContext } from "../auth/http.ts";
import { NameReservationService } from "./name-reservation.ts";
import { PersonProfileService, PUBLIC_NAMES_PER_DAY } from "./profile.ts";
import { PersonPortraitService } from "./portrait.ts";
import { PersonCheckoutService, type PersonCheckoutProvider, type PersonCheckoutRefusal } from "./checkout.ts";
import { PERSON_PAYMENT_TERMS_VERSION } from "./payment-terms.ts";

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

/**
 * People portraits (lib/people/portrait.ts): upload by the entry's owner, the
 * picture itself for whoever may see it, and the reviewer's queue and decision.
 */
const MAX_PORTRAIT_BODY_BYTES=384*1024;

async function uploadPortrait(request:Request,context:AuthContext):Promise<Response> {
  const guarded=await guardMutation(request,context);
  if(guarded instanceof Response)return guarded;
  context=guarded;
  let account;
  try { account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"peoplePortrait",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request,MAX_PORTRAIT_BODY_BYTES);
  if(!body)return Number(request.headers.get("content-length")??"0")>MAX_PORTRAIT_BODY_BYTES
    ?authError("too_large",413):authError("invalid_request",400);
  try {
    const result=await new PersonPortraitService(context.db).upload(account.accountId,{image:body.image,rights:body.rights},context.now());
    if(result.status==="uploaded")return authResponse(result,200);
    return authError(result.reason,result.reason==="too_large"?413:400);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    return authError("portrait_unavailable",503,{"Retry-After":"60"});
  }
}
export const handleUploadPersonPortrait=mutationHandler(uploadPortrait);

export async function handlePersonPortraitContent(request:Request,context:AuthContext,portraitId:string):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  let viewerId:string|null=null;
  try { viewerId=(await new AuthorizationService(context.db).optionalSession(request,context.now()))?.accountId??null; }
  catch { viewerId=null; }
  let content;
  try { content=await new PersonPortraitService(context.db).content(portraitId,viewerId); }
  catch { return authError("portrait_unavailable",503,{"Retry-After":"60"}); }
  if(!content)return authError("not_found",404);
  const etag=`"${content.checksum}"`;
  const headers:Record<string,string>={"Content-Type":content.mimeType,"Content-Length":String(content.byteSize),
    "Content-Disposition":"inline","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox",
    "Referrer-Policy":"no-referrer","ETag":etag,
    // Revalidated on every view (review of 8a932a9): a withdrawn entry's photo must not linger in a shared cache.
    "Cache-Control":content.publiclyVisible?"no-cache":"no-store, private"};
  if(request.headers.get("if-none-match")===etag)return new Response(null,{status:304,headers});
  const body=content.bytes.buffer.slice(content.bytes.byteOffset,content.bytes.byteOffset+content.bytes.byteLength) as ArrayBuffer;
  return new Response(body,{status:200,headers});
}

export async function handlePersonPortraitQueue(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  let account;
  try { account=await reviewer(request,context); }
  catch(error) { return authorizationResponse(error); }
  if(!account)return authError("forbidden",403);
  return authResponse({portraits:await new PersonPortraitService(context.db).queue(account.accountId)},200);
}

async function decidePortrait(request:Request,context:AuthContext):Promise<Response> {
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
    const result=await new PersonPortraitService(context.db).decide(account.accountId,
      {portraitId:body.portraitId,checksum:body.checksum,decision:body.decision,reason:body.reason},context.now());
    if(result.status==="decided")return authResponse(result,200);
    return authError(result.reason,({forbidden:403,not_found:404,not_reviewable:409,portrait_replaced:409} as Record<string,number>)[result.reason]??400);
  } catch(error) {
    if(error instanceof MutationPermissionError)throw error;
    return authError("review_unavailable",503,{"Retry-After":"60"});
  }
}
export const handleDecidePersonPortrait=mutationHandler(decidePortrait);

/** People checkout (lib/people/checkout.ts): the same envelope as company checkout; nothing here credits anything. */
const personCheckoutStatus:Record<PersonCheckoutRefusal,number>={invalid_request:400,terms_required:400,terms_version_stale:409,
  not_eligible:403,amount_below_minimum:400,amount_too_large:400,too_many_attempts:429,dispute_open:409,pricing_missing:409,provider_unavailable:503};

async function startPersonCheckout(request:Request,context:AuthContext,provider:PersonCheckoutProvider|null):Promise<Response> {
  const guarded=await guardMutation(request,context);
  if(guarded instanceof Response)return guarded;
  context=guarded;
  let account;
  try { account=await new AuthorizationService(context.db).requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"businessCheckout",account.accountId);
  if(limited)return limited;
  if(!provider||provider.mode!==context.checkoutMode)return authError("checkout_unavailable",503);
  const body=await readJsonBody(request);
  if(!body)return authError("invalid_request",400);
  const result=await new PersonCheckoutService(context.db,()=>crypto.randomUUID(),provider.mode).start(account.accountId,
    {amountMinor:body.amountMinor,termsAccepted:body.termsAccepted,termsVersion:body.termsVersion},context.now(),provider);
  if(result.status!=="rejected")return authResponse(result,result.status==="created"?201:200);
  return authResponse({error:result.reason,...(result.reason==="terms_version_stale"?{termsVersion:PERSON_PAYMENT_TERMS_VERSION}:{})},
    personCheckoutStatus[result.reason]);
}
export const handleStartPersonCheckout=(provider:PersonCheckoutProvider|null)=>
  mutationHandler((request,context)=>startPersonCheckout(request,context,provider));

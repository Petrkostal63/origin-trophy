import { AuthorizationService } from "../auth/guards.ts";
import {
  authError, authResponse, authorizationResponse, guardMutation, mutationHandler, guardRate, readField,
  readJsonBody, type AuthContext,
} from "../auth/http.ts";
import { BusinessOnboardingService } from "./onboarding.ts";
import {
  BrandAssetReviewService, BrandAssetService, BRAND_ASSET_LIMITS,
  BRAND_ASSET_PERMISSION_STATEMENT, BRAND_ASSET_PERMISSION_VERSION,
  type BrandAssetContent,
} from "./brand-assets.ts";
import { DatabaseBrandAssetStore } from "./brand-storage.ts";
import { MAX_BRAND_ASSET_BYTES } from "./brand-image.ts";

/**
 * The brand-asset HTTP boundary.
 *
 * Every mutation carries the reviewed P0.2C envelope unchanged - POST only,
 * Origin checked, session-bound CSRF, persistent rate limiting, identity taken
 * solely from the session cookie - and the company the write is for is
 * authorized by the service against real membership, never against anything the
 * browser asserts.
 *
 * One route here is deliberately readable by anyone: the bytes of an APPROVED
 * asset. That is what approval means, and it is the only asset state any
 * unauthenticated caller can reach. Pending, rejected and superseded assets are
 * answered as if they did not exist.
 */

/**
 * The upload ceiling for the one route that carries an image.
 *
 * 256 KiB of image is about 350 KiB of base64, and the rest is the small JSON
 * envelope around it. The service enforces the real limit on the decoded bytes;
 * this only stops a caller from making us read an arbitrarily large request
 * before we get there.
 */
export const MAX_BRAND_UPLOAD_BODY_BYTES=384*1024;

const services=(context:AuthContext)=>({
  authorization:new AuthorizationService(context.db),
  assets:new BrandAssetService(context.db,new DatabaseBrandAssetStore(context.db)),
});

/** What the client needs to render the panel without duplicating any rule. */
const brandContract={
  permissionVersion:BRAND_ASSET_PERMISSION_VERSION,
  permissionStatement:BRAND_ASSET_PERMISSION_STATEMENT,
  limits:BRAND_ASSET_LIMITS,
};

/**
 * The company this account's application became, or null.
 *
 * A brand asset belongs to a company, and there is no company until the
 * application has been submitted, so this is read from the account's own draft
 * rather than taken from the request. The submit route still authorizes the
 * company id it is given, on membership, so this is convenience for the screen
 * and not the thing that protects anything.
 */
async function ownCompanyId(context:AuthContext,accountId:string):Promise<string|null> {
  const draft=await new BusinessOnboardingService(context.db).read(accountId);
  return draft?.companyId??null;
}

export async function handleReadBrandAsset(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET, POST"});
  const { authorization,assets }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const companyId=await ownCompanyId(context,account.accountId);
  // Not an error: before submission there is no company to attach a logo to, and
  // the screen says exactly that rather than offering a control that would fail.
  if(companyId===null)
    return authResponse({companyId:null,brand:null,contract:brandContract},200);
  const result=await assets.status(account.accountId,companyId);
  if(result.status==="rejected")return authError("forbidden",403);
  return authResponse({companyId,brand:result.value,contract:brandContract},200);
}

async function guardedhandleSubmitBrandAsset(request:Request,context:AuthContext):Promise<Response> {
  const blocked=await guardMutation(request,context);
  if(blocked instanceof Response)return blocked;
  context=blocked;
  const { authorization,assets }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  const limited=await guardRate(context,"brandAssetSubmit",account.accountId);
  if(limited)return limited;
  const body=await readJsonBody(request,MAX_BRAND_UPLOAD_BODY_BYTES);
  // An oversized or unparseable body is refused with the size rule, because
  // "too big" is the overwhelmingly likely cause here and is actionable.
  if(!body)return authResponse({error:"brand_asset_rejected",reason:"too_large",
    maxBytes:MAX_BRAND_ASSET_BYTES},413);
  const result=await assets.submit(account.accountId,readField(body,"companyId"),
    {data:body.data,permissionVersion:body.permissionVersion,
      permissionAccepted:body.permissionAccepted},context.now());
  if(result.status==="submitted")return authResponse({status:"submitted",asset:result.asset},201);
  if(result.reason==="forbidden")return authError("forbidden",403);
  if(result.reason==="conflict")return authError("conflict",409);
  if(result.reason==="storage_unavailable")
    return authError("storage_unavailable",503,{"Retry-After":"60"});
  // Everything else is something about the picture or the permission, which the
  // person can do something about, so the reason travels back.
  return authResponse({error:"brand_asset_rejected",reason:result.reason,
    maxBytes:MAX_BRAND_ASSET_BYTES},400);
}

/**
 * The bytes.
 *
 * The session is resolved optionally and never required: an approved asset is
 * public, and an anonymous caller asking for anything else is told it does not
 * exist. A session store that is unavailable degrades to anonymous rather than
 * failing the request, so a published logo does not disappear because the
 * session table hiccuped - it can only ever reduce what a caller may see.
 */
export async function handleBrandAssetContent(request:Request,context:AuthContext,
  assetId:string):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  const { authorization,assets }=services(context);
  let viewerId:string|null=null;
  try { viewerId=(await authorization.optionalSession(request,context.now()))?.accountId??null; }
  catch { viewerId=null; }
  const result=await assets.content(assetId,viewerId);
  if(result.status==="rejected")
    return result.reason==="not_found"
      ?authError("not_found",404)
      :authError("asset_unavailable",503,{"Retry-After":"60"});
  return imageResponse(request,result.content);
}

/**
 * An image response, hardened for a file somebody else uploaded.
 *
 * `nosniff` keeps a browser from re-deciding the type; the sandbox policy means
 * that even if a format is one day mis-sniffed, the document it turns out to be
 * has no script, no origin and no ability to fetch; `inline` with no filename
 * gives nothing back to the uploader's naming. Only an approved asset may be
 * cached, and it is revalidated by digest.
 */
function imageResponse(request:Request,content:BrandAssetContent):Response {
  const etag=`"${content.checksum}"`;
  const headers:Record<string,string>={
    "Content-Type":content.mimeType,
    "Content-Length":String(content.byteSize),
    "Content-Disposition":"inline",
    "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"default-src 'none'; sandbox",
    "Referrer-Policy":"no-referrer",
    "ETag":etag,
    "Cache-Control":content.publiclyVisible
      ?"public, max-age=300, stale-while-revalidate=60"
      :"no-store, private",
  };
  if(request.headers.get("if-none-match")===etag)
    return new Response(null,{status:304,headers});
  // The exact stored bytes, as a buffer of their own: a view over a larger
  // backing store would otherwise be sent in full.
  const body=content.bytes.buffer.slice(content.bytes.byteOffset,
    content.bytes.byteOffset+content.bytes.byteLength) as ArrayBuffer;
  return new Response(body,{status:200,headers});
}

/**
 * The reviewer surface, authorized exactly like the application review routes:
 * the role is decided server-side by the service, and a reviewer never sees or
 * decides on a company they belong to.
 */
export async function handleBrandAssetReviewQueue(request:Request,context:AuthContext):Promise<Response> {
  if(request.method!=="GET")return authError("method_not_allowed",405,{Allow:"GET"});
  const { authorization }=services(context);
  let account;
  try { account=await authorization.requireVerifiedAccount(request,context.now()); }
  catch(error) { return authorizationResponse(error); }
  try {
    const assets=await new BrandAssetReviewService(context.db).queue(account.accountId);
    return authResponse({assets},200);
  } catch { return authError("forbidden",403); }
}

async function guardedhandleBrandAssetDecision(request:Request,context:AuthContext):Promise<Response> {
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
  const result=await new BrandAssetReviewService(context.db).decide(account.accountId,{
    assetId:body.assetId,checksum:body.checksum,expectedRevision:body.expectedRevision,
    decision:body.decision,notes:body.notes,
  },context.now());
  if(result.status!=="rejected")
    return authResponse({status:result.status,asset:result.asset},200);
  if(result.reason==="forbidden"||result.reason==="own_company")return authError(result.reason,403);
  if(result.reason==="not_found")return authError("not_found",404);
  if(result.reason==="revision_conflict"||result.reason==="asset_replaced")
    return authResponse({error:"review_failed",reason:result.reason},409);
  return authResponse({error:"review_failed",reason:result.reason},400);
}

export const handleSubmitBrandAsset=mutationHandler(guardedhandleSubmitBrandAsset);
export const handleBrandAssetDecision=mutationHandler(guardedhandleBrandAssetDecision);

import type { CheckoutMode } from "../business/checkout.ts";
import {mutationDatabase,MutationPermissionError} from "./mutation-database.ts";
import type { Database } from "../preseason/repository.ts";
import type { ResetRequestScheduler, VerificationRequestScheduler } from "./accounts.ts";
import type { WorkEmailVerificationScheduler } from "../business/onboarding.ts";
import { CsrfProtection, CSRF_HEADER_NAME, CSRF_COOKIE_NAME, ANONYMOUS_BINDING, originAllowed } from "./csrf.ts";
import { AUTH_RATE_RULES, trustedClientIdentity, type RateLimitRule, type RateLimiter } from "./rate-limit.ts";
import { AuthorizationError, AuthorizationService } from "./guards.ts";
import type { SecretProtector } from "./secret-protector.ts";
import { canMutate, GUEST_PERMITTED_MUTATIONS, type GuestPermittedMutation } from "./roles.ts";

export const MAX_AUTH_BODY_BYTES=8192;

/**
 * What every auth route needs, and nothing more.
 *
 * The optional members are transport capabilities, not conveniences. A route
 * that cannot actually hand its message to something durable must say so rather
 * than answer 202 and drop it: sign-up and sign-in do not need a mail path, so
 * they do not depend on one, and the two routes that do need one refuse to
 * pretend when it is absent. The reset envelope key is not here at all, because
 * no route uses it - only the fulfilment worker does - so ordinary sign-in must
 * never fail for want of it.
 */
export type AuthContext={
  db:Database;
  /**
   * The deployment's money (lib/business/checkout.ts deploymentModeOf), set by
   * authContext() from the descriptor. The payment endpoints build their
   * services with it. Required, so that a context built without it does not
   * silently mean test money (independent review of #162, finding 6).
   */
  checkoutMode:CheckoutMode;
  csrf:CsrfProtection;
  limiter:RateLimiter;
  appOrigin:string;
  secureCookies:boolean;
  iterations?:number;
  now:()=>number;
  /** Durable hand-off for password-reset requests. Absent means unconfigured. */
  resetScheduler?:ResetRequestScheduler;
  /** Durable hand-off for verification requests. Absent means unconfigured. */
  verificationScheduler?:VerificationRequestScheduler;
  /** Durable hand-off for Business work-email claim requests. Absent means unconfigured. */
  workEmailScheduler?:WorkEmailVerificationScheduler;
  /**
   * Opens sealed per-account secrets - today only the administrator second
   * factor. Absent means an account with a factor enrolled cannot sign in at
   * all, which is the safe direction: a deployment that lost the envelope key
   * locks the administrator out rather than waving the second factor through.
   */
  protector?:SecretProtector;
  /**
   * The human check on sign-up (lib/auth/turnstile.ts). Absent means it is not
   * configured for this deployment; present, a sign-up without a confirmed
   * token is refused.
   */
  humanCheck?:(token:string,remoteIp:string|null)=>Promise<boolean>;
};

/** Uniform, account-independent refusal when a transport is not configured. */
export const capabilityUnavailable=()=>authError("delivery_unavailable",503,{"Retry-After":"300"});

/**
 * Sign-up only: the account was committed but the queue refused the first
 * verification mail. Distinct from `delivery_unavailable`, which at sign-up
 * means nothing was created, because the recovery differs (sign in and resend,
 * never sign up again).
 */
export const verificationMailDeferred=()=>authError("verification_mail_deferred",503,{"Retry-After":"300"});

/**
 * Every auth response is private and uncacheable. These bodies describe account
 * state and some carry a Set-Cookie; a shared cache holding one would serve one
 * person's session state to the next.
 */
export function authResponse(body:unknown,status:number,headers:Record<string,string>={}):Response {
  return new Response(JSON.stringify(body),{status,headers:{
    "Content-Type":"application/json; charset=utf-8",
    "Cache-Control":"no-store, private",
    "Pragma":"no-cache",
    "X-Content-Type-Options":"nosniff",
    "Referrer-Policy":"no-referrer",
    ...headers,
  }});
}

/** One generic shape for every client-visible failure; details stay server-side. */
export const authError=(code:string,status:number,headers:Record<string,string>={})=>
  authResponse({error:code},status,headers);

export function readCookie(request:Request,name:string):string|null {
  const header=request.headers.get("cookie");
  if(typeof header!=="string")return null;
  for(const part of header.split(";")) {
    const separator=part.indexOf("=");
    if(separator<0)continue;
    if(part.slice(0,separator).trim()!==name)continue;
    const value=part.slice(separator+1).trim();
    return value.length?value:null;
  }
  return null;
}

/**
 * Parses a JSON body without letting a caller choose how much memory we spend.
 * Returns null for a wrong method, a wrong content type, an oversized body or
 * anything unparseable, so malformed input fails before it reaches a service.
 *
 * `maxBytes` is the one thing a route may raise, and only a route that genuinely
 * carries more than a form's worth of fields does: a brand asset is an image, so
 * its route allows its own explicit ceiling rather than every auth route
 * inheriting one. The limit is applied to the DECLARED length first and then to
 * what actually arrived, so a lying Content-Length buys nothing.
 */
export async function readJsonBody(request:Request,
  maxBytes:number=MAX_AUTH_BODY_BYTES):Promise<Record<string,unknown>|null> {
  if(request.method!=="POST")return null;
  const contentType=request.headers.get("content-type")??"";
  if(!contentType.toLowerCase().startsWith("application/json"))return null;
  const declared=Number(request.headers.get("content-length")??"0");
  if(Number.isFinite(declared)&&declared>maxBytes)return null;
  let text:string;
  try {
    const raw=await request.arrayBuffer();
    if(raw.byteLength>maxBytes)return null;
    text=new TextDecoder("utf-8",{fatal:true}).decode(raw);
  } catch { return null; }
  try {
    const parsed=JSON.parse(text) as unknown;
    if(typeof parsed!=="object"||parsed===null||Array.isArray(parsed))return null;
    return parsed as Record<string,unknown>;
  } catch { return null; }
}

const asString=(value:unknown)=>typeof value==="string"?value:"";

export const readField=(body:Record<string,unknown>|null,name:string):string=>
  body?asString(body[name]):"";

/**
 * The state-changing request gate, applied before any mutation: correct method,
 * allowed Origin, and a valid session-bound CSRF token. Returns a Response when
 * the request must be refused, or a request-local guarded context when it may proceed.
 */
export async function guardMutation(request:Request,context:AuthContext,
  options:{guestMay?:GuestPermittedMutation}={}):Promise<Response|AuthContext> {
  if(request.method!=="POST")return authError("method_not_allowed",405,{Allow:"POST"});
  if(!originAllowed(request,context.appOrigin))return authError("csrf_origin_rejected",403);
  // The binding comes from the SAME validated resolution the rest of the system
  // authenticates with, never from the raw cookie id. Reading the id straight
  // out of the cookie made a stale cookie unrecoverable: /api/auth/csrf resolves
  // the session properly and hands back an anonymous-bound token, while the
  // mutation bound verification to the dead session id, so the two never agreed
  // and the person could not sign in again until they cleared the cookie by hand.
  let identity;
  try { identity=await new AuthorizationService(context.db).optionalSession(request,context.now()); }
  catch { return authError("session_unavailable",503,{"Retry-After":"30"}); }
  const valid=await context.csrf.verify(readCookie(request,CSRF_COOKIE_NAME),
    request.headers.get(CSRF_HEADER_NAME),identity?.sessionId??ANONYMOUS_BINDING);
  if(!valid)return authError("csrf_failed",403);
  // A guest may read the whole product and change none of it. This is the one
  // place every state-changing endpoint already passes through, so a mutation
  // written tomorrow is refused for a guest without anyone remembering to add a
  // check - which is the only way a read-only role stays read-only. The few
  // exceptions are named by the caller, never inferred from the path.
  if(identity&&!canMutate(identity.platformRole)
    &&!(options.guestMay&&GUEST_PERMITTED_MUTATIONS.includes(options.guestMay)))
    return authError("read_only_role",403);
  return identity&&!options.guestMay
    ?{...context,db:mutationDatabase(context.db,identity)}:context;
}

/** Translate only authorization loss; unrelated failures retain their existing boundary. */
export function mutationHandler(handler:(request:Request,context:AuthContext)=>Promise<Response>) {
  return async(request:Request,context:AuthContext):Promise<Response>=>{
    try{return await handler(request,context);}
    catch(error){if(error instanceof MutationPermissionError)return authError("unauthorized",403);throw error;}
  };
}

/**
 * Counts an attempt and refuses when over the limit.
 *
 * A limiter failure refuses the request rather than letting it through. These
 * are the endpoints an attacker would hammer, so an outage in the counter store
 * must not silently become unlimited attempts at a password.
 */
export async function guardRate(context:AuthContext,scope:keyof typeof AUTH_RATE_RULES,
  identity:string,rule:RateLimitRule=AUTH_RATE_RULES[scope]):Promise<Response|null> {
  let decision;
  try { decision=await context.limiter.consume(scope,identity,rule,context.now()); }
  catch { return authError("rate_limit_unavailable",503,{"Retry-After":"60"}); }
  if(decision.allowed)return null;
  return authError("rate_limited",429,{"Retry-After":String(decision.retryAfterSeconds)});
}

export const clientIdentity=trustedClientIdentity;

export function authorizationResponse(error:unknown):Response {
  if(error instanceof MutationPermissionError)return authError("unauthorized",403);
  if(error instanceof AuthorizationError)
    return authError(error.reason==="email_unverified"?"email_unverified":"unauthorized",
      error.reason==="unauthenticated"?401:403);
  return authError("internal_error",500);
}

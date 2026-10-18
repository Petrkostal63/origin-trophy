import { chooseLocale } from "../i18n/locales.ts";
import { clientIdentity, guardRate, readCookie, type AuthContext } from "./http.ts";
import { readSessionCookie, sessionCookie } from "./cookies.ts";
import { csrfCookie } from "./csrf.ts";
import { SESSION_LIFETIME_MS } from "./session.ts";
import { FederatedSignInService, STATE_LIFETIME_MS } from "./federated.ts";
import { authorizeUrl, clientId, exchangeCode, isProvider, randomToken, verifyIdToken,
  type OidcEnvironment, type Provider } from "./oidc.ts";

/**
 * The two routes of a Google or Apple sign-in (lib/auth/federated.ts).
 *
 * start: a new single-use state, bound to this browser by the `ot_oauth`
 * cookie, then off to the provider. callback: the state must match this
 * browser, the code is exchanged, the ID token checked, the account resolved
 * and a session opened; the person lands on their account. Every failure lands
 * on the sign-in page with one neutral reason and opens nothing.
 *
 * `ot_oauth` is SameSite=None because Apple returns with a cross-site POST, on
 * which a Lax cookie would not be sent; it is HttpOnly, Secure, scoped to the
 * callback path and good for ten minutes, and it only binds the attempt to the
 * browser - it authenticates nothing.
 */
export const BINDING_COOKIE="ot_oauth";
type Fetch=(input:string,init?:RequestInit)=>Promise<Response>;

const redirect=(location:string,cookies:string[]=[])=>new Response(null,{status:303,headers:[
  ["Location",location],["Cache-Control","no-store, private"],["Referrer-Policy","no-referrer"],
  ...cookies.map(cookie=>["Set-Cookie",cookie] as [string,string])]});
const bindingCookie=(provider:Provider,value:string,secure:boolean,maxAge:number)=>
  [`${BINDING_COOKIE}=${value}`,`Path=/api/auth/oauth/${provider}`,"HttpOnly",
    secure?"SameSite=None":"SameSite=Lax",`Max-Age=${maxAge}`,...(secure?["Secure"]:[])].join("; ");
const failed=(reason:"failed"|"privileged"|"unavailable")=>`/sign-in?oauth=${reason}`;

export async function handleFederatedStart(request:Request,context:AuthContext,env:OidcEnvironment,providerName:string):Promise<Response> {
  if(!isProvider(providerName))return redirect(failed("unavailable"));
  const id=clientId(providerName,env);
  if(!id)return redirect(failed("unavailable"));
  const limited=await guardRate(context,"federatedStart",clientIdentity(request));
  if(limited)return redirect(failed("failed"));
  const binding=randomToken();
  const {state,nonce,verifier}=await new FederatedSignInService(context.db).begin(providerName,binding,context.now());
  return redirect(await authorizeUrl(providerName,{clientId:id,appOrigin:context.appOrigin,state,nonce,verifier}),
    [bindingCookie(providerName,binding,context.secureCookies,STATE_LIFETIME_MS/1000)]);
}

export async function handleFederatedCallback(request:Request,context:AuthContext,env:OidcEnvironment,providerName:string,
  fetcher:Fetch=fetch):Promise<Response> {
  // Any error after this point - a malformed provider key, a database that
  // threw - lands on the same neutral failure, never a 500 with the binding
  // cookie left behind. Nothing is signed in by an exception.
  try { return await callbackSteps(request,context,env,providerName,fetcher); }
  catch {
    const clear=isProvider(providerName)?[bindingCookie(providerName,"",context.secureCookies,0)]:[];
    return redirect(failed("failed"),clear);
  }
}

async function callbackSteps(request:Request,context:AuthContext,env:OidcEnvironment,providerName:string,
  fetcher:Fetch):Promise<Response> {
  if(!isProvider(providerName))return redirect(failed("unavailable"));
  const provider=providerName;
  const id=clientId(provider,env);
  const clear=bindingCookie(provider,"",context.secureCookies,0);
  if(!id)return redirect(failed("unavailable"),[clear]);
  let params:URLSearchParams;
  if(request.method==="POST") {
    const type=request.headers.get("content-type")??"";
    if(!type.startsWith("application/x-www-form-urlencoded"))return redirect(failed("failed"),[clear]);
    const declared=Number(request.headers.get("content-length")??"0");
    if(!Number.isFinite(declared)||declared>16384)return redirect(failed("failed"),[clear]);
    const text=await request.text();
    if(text.length>16384)return redirect(failed("failed"),[clear]);
    params=new URLSearchParams(text);
  } else params=new URL(request.url).searchParams;
  const service=new FederatedSignInService(context.db);
  const now=context.now();
  // The state is consumed before anything else, so a replayed or forged return
  // finds nothing, and a cancelled sign-in does not leave a usable row behind.
  const pending=await service.consume(provider,params.get("state")??"",readCookie(request,BINDING_COOKIE),now);
  if(!pending||params.get("error"))return redirect(failed("failed"),[clear]);
  const token=await exchangeCode(provider,{code:params.get("code")??"",verifier:pending.verifier,
    appOrigin:context.appOrigin,env,nowMs:now},fetcher);
  if(!token)return redirect(failed("failed"),[clear]);
  const identity=await verifyIdToken(provider,token,{clientId:id,nonce:pending.nonce,nowMs:now},fetcher);
  if(!identity)return redirect(failed("failed"),[clear]);
  const locale=chooseLocale(readCookie(request,"ot-language")??undefined,request.headers.get("accept-language")??"");
  const result=await service.resolve(identity,locale,now);
  if(result.status!=="ok")return redirect(failed(result.reason),[clear]);
  const session=await service.sessions.createFederated(result.accountId,provider,identity.subject,now);
  if(!session) {
    await service.refused(provider,result.accountId,"session_refused",now);
    return redirect(failed("unavailable"),[clear]);
  }
  // The session this browser held before, if any, ends here rather than
  // living on unseen behind the replaced cookie.
  const previous=readSessionCookie(request.headers.get("cookie"));
  if(previous)await service.sessions.revokeByCookie(previous,now);
  const rotated=await context.csrf.issue(session.sessionId);
  return redirect("/account",[clear,
    sessionCookie({APP_ENV:context.secureCookies?"production":"development",APP_BASE_URL:context.appOrigin},
      session.token,Math.floor(SESSION_LIFETIME_MS/1000)),
    csrfCookie(rotated,context.secureCookies)]);
}

/**
 * Sign-in with Google and Apple (founder request, 2026-10-18): the OpenID
 * Connect parts - the providers' addresses, the authorization request, the
 * code exchange and the ID-token check. Account decisions live in
 * lib/auth/federated.ts.
 *
 * The ID token is trusted only after every check passes: an RS256 signature by
 * a key the provider publishes, the provider's issuer, this deployment's client
 * id as audience, an unexpired token, the nonce this sign-in sent, and an email
 * the provider says is verified. Anything else is "invalid" and nothing is
 * signed in.
 *
 * Configuration: GOOGLE_CLIENT_ID (plain variable) and GOOGLE_CLIENT_SECRET
 * (Worker secret); APPLE_CLIENT_ID (the Services ID), APPLE_TEAM_ID and
 * APPLE_SIGNER_ID (the key id) as plain variables and APPLE_PRIVATE_KEY (the
 * .p8 key, PEM) as a Worker secret. A provider without its full configuration
 * is simply not offered.
 */
export type Provider="google"|"apple";
export const PROVIDERS:readonly Provider[]=["google","apple"];
export const isProvider=(value:string):value is Provider=>value==="google"||value==="apple";

export type OidcEnvironment={
  GOOGLE_CLIENT_ID?:string;GOOGLE_CLIENT_SECRET?:string;
  APPLE_CLIENT_ID?:string;APPLE_TEAM_ID?:string;APPLE_SIGNER_ID?:string;APPLE_PRIVATE_KEY?:string;
};

type ProviderSpec={authorize:string;token:string;jwks:string;issuers:readonly string[];scope:string;
  responseMode:"query"|"form_post";pkce:boolean};
export const SPECS:Record<Provider,ProviderSpec>={
  google:{authorize:"https://accounts.google.com/o/oauth2/v2/auth",token:"https://oauth2.googleapis.com/token",
    jwks:"https://www.googleapis.com/oauth2/v3/certs",issuers:["https://accounts.google.com","accounts.google.com"],
    scope:"openid email",responseMode:"query",pkce:true},
  // Apple returns to a POST (form_post) whenever an email is asked for, and its
  // documented flow has no PKCE; state, nonce and the signed client secret
  // carry that weight.
  apple:{authorize:"https://appleid.apple.com/auth/authorize",token:"https://appleid.apple.com/auth/token",
    jwks:"https://appleid.apple.com/auth/keys",issuers:["https://appleid.apple.com"],
    scope:"email",responseMode:"form_post",pkce:false},
};

/** The client id of a fully configured provider, or null when it is not offered. */
export function clientId(provider:Provider,env:OidcEnvironment):string|null {
  if(provider==="google")return env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET?env.GOOGLE_CLIENT_ID:null;
  return env.APPLE_CLIENT_ID&&env.APPLE_TEAM_ID&&env.APPLE_SIGNER_ID&&env.APPLE_PRIVATE_KEY?env.APPLE_CLIENT_ID:null;
}
export const offeredProviders=(env:OidcEnvironment):Provider[]=>PROVIDERS.filter(provider=>clientId(provider,env)!==null
  &&(provider!=="apple"||applePemLooksValid(env.APPLE_PRIVATE_KEY??"")));
/** A PEM body that decodes - catches the common "literal \\n" paste before any visitor sees an Apple button. */
export function applePemLooksValid(pem:string):boolean {
  const body=pem.replace(/\\n/g,"\n").replace(/-----[^-]+-----/g,"").replace(/\s+/g,"");
  try { return body.length>100&&atob(body).length>60; } catch { return false; }
}

export const callbackUrl=(appOrigin:string,provider:Provider)=>`${appOrigin}/api/auth/oauth/${provider}/callback`;

export const base64url=(bytes:Uint8Array):string=>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const fromBase64url=(value:string):Uint8Array<ArrayBuffer>=>{
  const padded=value.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((value.length+3)%4);
  const binary=atob(padded);const bytes=new Uint8Array(new ArrayBuffer(binary.length));
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes;
};
export const randomToken=(bytes=32)=>base64url(crypto.getRandomValues(new Uint8Array(bytes)));
export async function sha256(value:string):Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))));
}

/** The provider's sign-in page for this attempt. */
export async function authorizeUrl(provider:Provider,input:{clientId:string;appOrigin:string;state:string;nonce:string;verifier:string}):Promise<string> {
  const spec=SPECS[provider];
  const url=new URL(spec.authorize);
  url.searchParams.set("response_type","code");
  url.searchParams.set("client_id",input.clientId);
  url.searchParams.set("redirect_uri",callbackUrl(input.appOrigin,provider));
  url.searchParams.set("scope",spec.scope);
  url.searchParams.set("state",input.state);
  url.searchParams.set("nonce",input.nonce);
  if(spec.responseMode==="form_post")url.searchParams.set("response_mode","form_post");
  if(spec.pkce) {
    url.searchParams.set("code_challenge",await sha256(input.verifier));
    url.searchParams.set("code_challenge_method","S256");
  }
  if(provider==="google")url.searchParams.set("prompt","select_account");
  return url.toString();
}

/** Apple's client secret: a short-lived ES256 JWT signed with the .p8 key. */
export async function appleClientSecret(env:OidcEnvironment,nowMs:number):Promise<string> {
  const pem=(env.APPLE_PRIVATE_KEY??"").replace(/\\n/g,"\n").replace(/-----[^-]+-----/g,"").replace(/\s+/g,"");
  const key=await crypto.subtle.importKey("pkcs8",Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),
    {name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
  const encode=(value:object)=>base64url(new TextEncoder().encode(JSON.stringify(value)));
  const iat=Math.floor(nowMs/1000);
  const body=`${encode({alg:"ES256",kid:env.APPLE_SIGNER_ID})}.${encode({iss:env.APPLE_TEAM_ID,iat,exp:iat+300,
    aud:"https://appleid.apple.com",sub:env.APPLE_CLIENT_ID})}`;
  const signature=new Uint8Array(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},key,new TextEncoder().encode(body)));
  return `${body}.${base64url(signature)}`;
}

type Fetch=(input:string,init?:RequestInit)=>Promise<Response>;

/** Exchanges the returned code for the provider's ID token, or null. */
export async function exchangeCode(provider:Provider,input:{code:string;verifier:string;appOrigin:string;env:OidcEnvironment;nowMs:number},
  fetcher:Fetch=fetch):Promise<string|null> {
  const id=clientId(provider,input.env);
  if(!id||!input.code||input.code.length>2048)return null;
  const form=new URLSearchParams({grant_type:"authorization_code",code:input.code,
    redirect_uri:callbackUrl(input.appOrigin,provider),client_id:id,
    client_secret:provider==="google"?input.env.GOOGLE_CLIENT_SECRET!:await appleClientSecret(input.env,input.nowMs)});
  if(SPECS[provider].pkce)form.set("code_verifier",input.verifier);
  try {
    const response=await fetcher(SPECS[provider].token,{method:"POST",body:form,
      headers:{"Content-Type":"application/x-www-form-urlencoded",Accept:"application/json"},signal:AbortSignal.timeout(8000)});
    if(!response.ok)return null;
    const body=await response.json() as {id_token?:unknown};
    return typeof body.id_token==="string"?body.id_token:null;
  } catch { return null; }
}

type Jwk=JsonWebKey&{kid?:string;alg?:string};
const jwksCache=new Map<Provider,{keys:Jwk[];until:number}>();
async function providerKeys(provider:Provider,nowMs:number,fetcher:Fetch,refresh:boolean):Promise<Jwk[]> {
  const cached=jwksCache.get(provider);
  if(cached&&cached.until>nowMs&&!refresh)return cached.keys;
  const response=await fetcher(SPECS[provider].jwks,{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error("jwks_unavailable");
  const keys=((await response.json()) as {keys?:Jwk[]}).keys??[];
  jwksCache.set(provider,{keys,until:nowMs+60*60*1000});
  return keys;
}
export const clearJwksCache=()=>jwksCache.clear();

export type VerifiedIdentity={provider:Provider;subject:string;email:string};

/** Every check on the ID token, or null. */
export async function verifyIdToken(provider:Provider,token:string,input:{clientId:string;nonce:string;nowMs:number},
  fetcher:Fetch=fetch):Promise<VerifiedIdentity|null> {
  try {
    const parts=token.split(".");
    if(parts.length!==3||token.length>8192)return null;
    const header=JSON.parse(new TextDecoder().decode(fromBase64url(parts[0]))) as {alg?:unknown;kid?:unknown};
    if(header.alg!=="RS256"||typeof header.kid!=="string")return null;
    let jwk=(await providerKeys(provider,input.nowMs,fetcher,false)).find(key=>key.kid===header.kid);
    // A key the provider rotated in since the cache was filled.
    jwk??=(await providerKeys(provider,input.nowMs,fetcher,true)).find(key=>key.kid===header.kid);
    if(!jwk||jwk.kty!=="RSA")return null;
    const key=await crypto.subtle.importKey("jwk",{kty:"RSA",n:jwk.n,e:jwk.e},{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
    const valid=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,fromBase64url(parts[2]),new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if(!valid)return null;
    const claims=JSON.parse(new TextDecoder().decode(fromBase64url(parts[1]))) as Record<string,unknown>;
    const now=Math.floor(input.nowMs/1000);
    const audience=Array.isArray(claims.aud)?claims.aud:[claims.aud];
    if(typeof claims.iss!=="string"||!SPECS[provider].issuers.includes(claims.iss))return null;
    if(!audience.includes(input.clientId))return null;
    if(typeof claims.exp!=="number"||claims.exp<now-60)return null;
    if(typeof claims.iat==="number"&&claims.iat>now+300)return null;
    if(claims.nonce!==input.nonce)return null;
    if(typeof claims.sub!=="string"||!claims.sub||claims.sub.length>255)return null;
    if(claims.email_verified!==true&&claims.email_verified!=="true")return null;
    if(typeof claims.email!=="string"||claims.email.length>254||!/^[^\s@]+@[^\s@]+$/.test(claims.email))return null;
    return {provider,subject:claims.sub,email:claims.email.trim().toLowerCase()};
  } catch { return null; }
}

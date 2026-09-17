"use client";

/**
 * The browser side of the reviewed auth envelope.
 *
 * Every mutation needs the session-bound CSRF token, which the server hands out
 * at /api/auth/csrf and re-binds whenever the session identity changes - at
 * sign-in, at sign-out, and after anything that revokes every session. A token
 * minted while anonymous is therefore rejected after signing in, which is the
 * point of binding it.
 *
 * That makes one retry mandatory rather than optional: a page that has been open
 * across a sign-in holds a stale token, and the honest recovery is to fetch a
 * fresh one and send the request again. The retry happens exactly once and only
 * for a CSRF refusal, so a genuine 403 still surfaces instead of looping.
 */
export type ApiResult<T>=
  |{ok:true;status:number;data:T}
  |{ok:false;status:number;error:string;field?:string;data?:unknown};

let cachedToken:string|null=null;

async function fetchCsrfToken():Promise<string|null> {
  try {
    const response=await fetch("/api/auth/csrf",{method:"GET",credentials:"same-origin"});
    if(!response.ok)return null;
    const body=await response.json() as {token?:unknown};
    return typeof body.token==="string"?body.token:null;
  } catch { return null; }
}

async function csrfToken(force=false):Promise<string|null> {
  if(!force&&cachedToken)return cachedToken;
  cachedToken=await fetchCsrfToken();
  return cachedToken;
}

/** Drops the cached token, for when the session identity is known to have changed. */
export function forgetCsrfToken():void { cachedToken=null; }

async function parse<T>(response:Response):Promise<ApiResult<T>> {
  let body:unknown=null;
  try { body=await response.json(); } catch { body=null; }
  const record=(body&&typeof body==="object")?body as Record<string,unknown>:{};
  if(response.ok)return {ok:true,status:response.status,data:body as T};
  return {ok:false,status:response.status,
    error:typeof record.error==="string"?record.error:"request_failed",
    field:typeof record.field==="string"?record.field:undefined,
    data:body};
}

export async function apiPost<T>(path:string,payload:unknown):Promise<ApiResult<T>> {
  const send=async(token:string|null)=>fetch(path,{
    method:"POST",credentials:"same-origin",
    headers:{"Content-Type":"application/json",...(token?{"x-csrf-token":token}:{})},
    body:JSON.stringify(payload??{}),
  });
  let response:Response;
  try { response=await send(await csrfToken()); }
  catch { return {ok:false,status:0,error:"network_error"}; }
  if(response.status===403) {
    const parsed=await parse<T>(response.clone());
    if(!parsed.ok&&parsed.error==="csrf_failed") {
      try { response=await send(await csrfToken(true)); }
      catch { return {ok:false,status:0,error:"network_error"}; }
    }
  }
  return parse<T>(response);
}

export async function apiGet<T>(path:string):Promise<ApiResult<T>> {
  let response:Response;
  try { response=await fetch(path,{method:"GET",credentials:"same-origin",cache:"no-store"}); }
  catch { return {ok:false,status:0,error:"network_error"}; }
  return parse<T>(response);
}

/** One place that turns an error code into something a person can act on. */
export function friendlyError(error:string,messages:Record<string,string>):string {
  return messages[error]??messages.genericFailure??"Something went wrong.";
}

export const SESSION_COOKIE_NAME="ot_session";

export type CookieEnvironment={APP_ENV?:string;APP_BASE_URL?:string};

/**
 * SameSite=Lax is deliberate rather than incidental: it keeps the cookie off
 * every cross-site POST, which removes the classic form-CSRF path before the
 * explicit CSRF tokens in P0.2C, while still allowing a normal top-level link
 * into the site to arrive authenticated. Strict would break inbound links from
 * verification and reset emails, which is exactly the flow P0.2B adds.
 *
 * Secure is on unless the deployment is genuinely local http, because a Secure
 * cookie is simply dropped on http://localhost and would make local development
 * silently unauthenticated.
 */
export function isSecureContext(env:CookieEnvironment):boolean {
  if(env.APP_ENV==="production")return true;
  const base=env.APP_BASE_URL;
  if(!base)return false;
  try { return new URL(base).protocol==="https:"; } catch { return false; }
}

function serialize(name:string,value:string,attributes:string[]):string {
  return [`${name}=${value}`,...attributes].join("; ");
}

export function sessionCookie(env:CookieEnvironment,token:string,maxAgeSeconds:number):string {
  if(!/^[A-Za-z0-9_.-]+$/.test(token))throw new Error("Refusing to set a malformed session cookie");
  if(!Number.isSafeInteger(maxAgeSeconds)||maxAgeSeconds<=0)throw new Error("Invalid session cookie lifetime");
  const attributes=["Path=/","HttpOnly","SameSite=Lax",`Max-Age=${maxAgeSeconds}`];
  if(isSecureContext(env))attributes.push("Secure");
  return serialize(SESSION_COOKIE_NAME,token,attributes);
}

export function clearedSessionCookie(env:CookieEnvironment):string {
  const attributes=["Path=/","HttpOnly","SameSite=Lax","Max-Age=0"];
  if(isSecureContext(env))attributes.push("Secure");
  return serialize(SESSION_COOKIE_NAME,"",attributes);
}

/** Reads our cookie out of a raw Cookie header without trusting its shape. */
export function readSessionCookie(header:string|null|undefined):string|null {
  if(typeof header!=="string")return null;
  for(const part of header.split(";")) {
    const separator=part.indexOf("=");
    if(separator<0)continue;
    if(part.slice(0,separator).trim()!==SESSION_COOKIE_NAME)continue;
    const value=part.slice(separator+1).trim();
    return value.length?value:null;
  }
  return null;
}

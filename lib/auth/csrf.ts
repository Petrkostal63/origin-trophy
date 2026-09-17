import { timingSafeEqual } from "./password.ts";

/**
 * CSRF model: signed double-submit, bound to the session, with Origin checking.
 *
 * Why not SameSite alone. SameSite=Lax is a good backstop but it is a browser
 * default we do not control: it does not cover every legacy client, it does not
 * help against a same-site subdomain that can write cookies, and relying on it
 * means one browser quirk is the only thing between a forged POST and a
 * credential change. The review asked for explicit protection, and this is it.
 *
 * Why not plain double-submit. A naive "cookie value equals header value" check
 * falls to an attacker who can set a cookie on the registrable domain - a
 * compromised or hostile subdomain - because they then control both halves. So
 * the token carries an HMAC that only the server can produce:
 *
 *     token = <nonce>.<HMAC-SHA256(secret, nonce + ":" + binding)>
 *
 * The attacker can plant a cookie but cannot mint a signature for it, and cannot
 * read the legitimate cookie cross-origin to copy it into a header.
 *
 * Binding. `binding` is the session id when the request is authenticated, and
 * the literal "anonymous" when it is not, so a token minted for one session
 * cannot be replayed against another. The cookie is therefore re-issued at every
 * point where the session identity changes: sign-in, sign-out.
 *
 * The CSRF cookie is intentionally readable by scripts, because the client has
 * to echo it into a header. That is safe: it is not a credential on its own, and
 * the session cookie stays HttpOnly.
 */
export const CSRF_COOKIE_NAME="ot_csrf";
export const CSRF_HEADER_NAME="x-csrf-token";
export const ANONYMOUS_BINDING="anonymous";

const NONCE_BYTES=16;
const encoder=new TextEncoder();
const base64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes))
  .replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");

export class CsrfProtection {
  private readonly key:CryptoKey;
  private constructor(key:CryptoKey) {this.key=key;}

  /** `rawSecret` is runtime-injected and never committed. */
  static async fromRawSecret(rawSecret:Uint8Array):Promise<CsrfProtection> {
    if(rawSecret.length<32)throw new Error("CSRF secret must be at least 32 bytes");
    const key=await crypto.subtle.importKey("raw",rawSecret as BufferSource,
      {name:"HMAC",hash:"SHA-256"},false,["sign"]);
    return new CsrfProtection(key);
  }

  private async sign(nonce:string,binding:string):Promise<string> {
    const signature=await crypto.subtle.sign("HMAC",this.key,encoder.encode(`${nonce}:${binding}`));
    return base64url(new Uint8Array(signature));
  }

  async issue(binding:string=ANONYMOUS_BINDING):Promise<string> {
    const nonce=base64url(crypto.getRandomValues(new Uint8Array(NONCE_BYTES)));
    return `${nonce}.${await this.sign(nonce,binding)}`;
  }

  /**
   * Both halves must be present, identical, and carry a signature this server
   * produced for this binding. Returns false for every failure, never throwing,
   * so a malformed token is simply not a token.
   */
  async verify(cookieValue:string|null|undefined,headerValue:string|null|undefined,
    binding:string=ANONYMOUS_BINDING):Promise<boolean> {
    if(typeof cookieValue!=="string"||typeof headerValue!=="string")return false;
    if(cookieValue.length===0||cookieValue.length>512||headerValue.length>512)return false;
    if(!timingSafeEqual(encoder.encode(cookieValue),encoder.encode(headerValue)))return false;
    const separator=cookieValue.indexOf(".");
    if(separator<=0||separator===cookieValue.length-1)return false;
    const nonce=cookieValue.slice(0,separator),signature=cookieValue.slice(separator+1);
    if(!/^[A-Za-z0-9_-]+$/.test(nonce)||!/^[A-Za-z0-9_-]+$/.test(signature))return false;
    try {
      return timingSafeEqual(encoder.encode(await this.sign(nonce,binding)),encoder.encode(signature));
    } catch { return false; }
  }
}

/**
 * Origin is checked in addition to the token, not instead of it. When a browser
 * sends Origin it must match; when it is absent - some legitimate non-browser
 * callers omit it - the signed token still has to be valid, so the request is
 * never accepted on Origin alone.
 */
export function originAllowed(request:Request,appOrigin:string):boolean {
  const origin=request.headers.get("origin");
  if(origin===null)return true;
  try { return new URL(origin).origin===new URL(appOrigin).origin; } catch { return false; }
}

export function csrfCookie(token:string,secure:boolean):string {
  const attributes=["Path=/","SameSite=Lax","Max-Age=7200"];
  if(secure)attributes.push("Secure");
  return [`${CSRF_COOKIE_NAME}=${token}`,...attributes].join("; ");
}

/**
 * Cloudflare Turnstile: a human check on sign-up (founder request,
 * 2026-10-18), mostly invisible, without picture puzzles.
 *
 * Configured by two values: TURNSTILE_SITE (public, a plain variable in
 * the deploy descriptor) and TURNSTILE_SECRET_KEY (a Worker secret, set by
 * the founder with `wrangler secret put`). Once the site key is set the check
 * is required and fails closed: no secret, a provider that does not answer,
 * or a token that is missing, reused, expired or for another host all refuse
 * the sign-up. Without a site key (local runs, tests) there is no check.
 */
export const TURNSTILE_VERIFY_URL="https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const MAX_TOKEN_LENGTH=2048;

export type HumanCheck=(token:string,remoteIp:string|null)=>Promise<boolean>;
type Fetch=(input:string,init:RequestInit)=>Promise<Response>;

/** The site key the page renders the widget with, or null when the check is off. */
export function turnstileSiteKey(env:{TURNSTILE_SITE?:string}):string|null {
  const key=env.TURNSTILE_SITE?.trim();
  return key&&/^[0-9A-Za-z_-]{8,100}$/.test(key)?key:null;
}

/**
 * The server's check for this deployment: null when Turnstile is not
 * configured, otherwise a verifier that answers true only for a token the
 * provider confirms for this deployment's own hostname.
 */
export function turnstileCheck(env:{TURNSTILE_SITE?:string;TURNSTILE_SECRET_KEY?:string},
  expectedHostname:string,fetcher:Fetch=fetch):HumanCheck|null {
  if(!turnstileSiteKey(env))return null;
  const secret=env.TURNSTILE_SECRET_KEY;
  return async(token,remoteIp)=>{
    if(!secret||!token||token.length>MAX_TOKEN_LENGTH)return false;
    const form=new FormData();
    form.set("secret",secret);
    form.set("response",token);
    if(remoteIp)form.set("remoteip",remoteIp);
    form.set("idempotency_key",crypto.randomUUID());
    try {
      const response=await fetcher(TURNSTILE_VERIFY_URL,{method:"POST",body:form,signal:AbortSignal.timeout(8000)});
      if(!response.ok)return false;
      const result=await response.json() as {success?:unknown;hostname?:unknown};
      return result.success===true&&result.hostname===expectedHostname;
    } catch { return false; }
  };
}

import type { Provider } from "@/lib/auth/oidc";
import type { OauthOutcome, SocialCopy } from "@/lib/i18n/social-copy";

/**
 * Sign-in with Google and Apple (lib/auth/federated-endpoints.ts): plain links
 * to the start route, so they work before any script has loaded. Only the
 * providers this deployment has configured are shown; with none, nothing.
 */
export function SocialSignIn({providers,copy,outcome}:{providers:readonly Provider[];copy:SocialCopy;outcome:OauthOutcome|null}) {
  if(!providers.length&&!outcome)return null;
  return <div className="social-sign-in">
    {outcome&&<p className="flow-message flow-error" role="alert">{copy[outcome]}</p>}
    {providers.map(provider=><a key={provider} className={`social-button social-${provider}`} href={`/api/auth/oauth/${provider}/start`}>
      <span aria-hidden="true" className="social-icon">{provider==="google"?"G":""}</span>{copy[provider]}</a>)}
    {providers.length>0&&<p className="social-or"><span>{copy.or}</span></p>}
  </div>;
}

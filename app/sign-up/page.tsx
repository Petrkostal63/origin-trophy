import { getLanguage } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { authCopy } from "@/lib/i18n/auth-copy";
import { readViewer } from "@/lib/auth/viewer";
import { env } from "cloudflare:workers";
import { turnstileSiteKey } from "@/lib/auth/turnstile";
import { humanCheckCopy } from "@/lib/i18n/human-check";
import { offeredProviders, type OidcEnvironment } from "@/lib/auth/oidc";
import { socialCopy } from "@/lib/i18n/social-copy";
import { SocialSignIn } from "@/components/social-sign-in";
export const dynamic="force-dynamic";
export default async function SignUpPage() {
  if(await readViewer())redirect("/account");
  const {locale,dir,t:messages}=await getLanguage();
  const t=authCopy(messages);
  return <main className="flow-page" lang={locale} dir={dir}>
    <div className="page-kicker">{t.register}</div>
    <h1>{t.signUpTitle}</h1>
    <p className="flow-intro">{t.signUpIntro}</p>
    <SocialSignIn providers={offeredProviders(env as OidcEnvironment)} copy={socialCopy(locale)} outcome={null}/>
    <AuthForm mode="sign-up" locale={locale} copy={t}
      turnstileSiteKey={turnstileSiteKey(env as {TURNSTILE_SITE?:string})} humanCheck={humanCheckCopy(locale)}/>
  </main>;
}

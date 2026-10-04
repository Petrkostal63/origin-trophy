import { getLanguage } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { SiteLink } from "@/components/site-link";
import { authCopy } from "@/lib/i18n/auth-copy";
import { readViewer } from "@/lib/auth/viewer";
export const dynamic="force-dynamic";
export default async function SignInPage() {
  // Already signed in: send them where they were going rather than showing a
  // form that would only re-bind the same session.
  if(await readViewer())redirect("/account");
  const {locale,dir,t:messages}=await getLanguage();
  const t=authCopy(messages);
  return <main className="flow-page" lang={locale} dir={dir}>
    <div className="page-kicker">{t.signIn}</div>
    <h1>{t.signInTitle}</h1>
    <p className="flow-intro">{t.signInIntro}</p>
    <AuthForm mode="sign-in" locale={locale} copy={t}/>
    <p className="flow-note"><SiteLink href="/forgot-password">{t.forgotPassword}</SiteLink></p>
  </main>;
}

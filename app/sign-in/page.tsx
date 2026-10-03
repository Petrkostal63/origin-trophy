import { getLanguage } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { SiteLink } from "@/components/site-link";
import { flows as t } from "@/lib/i18n/flows-en";
import { readViewer } from "@/lib/auth/viewer";
export const dynamic="force-dynamic";
export default async function SignInPage() {
  // Already signed in: send them where they were going rather than showing a
  // form that would only re-bind the same session.
  if(await readViewer())redirect("/account");
  return <main className="flow-page">
    <div className="page-kicker">{t.signIn}</div>
    <h1>{t.signInTitle}</h1>
    <p className="flow-intro">{t.signInIntro}</p>
    <AuthForm mode="sign-in" locale={(await getLanguage()).locale}/>
    <p className="flow-note"><SiteLink href="/forgot-password">{t.forgotPassword}</SiteLink></p>
  </main>;
}

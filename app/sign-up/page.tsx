import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { authFlows } from "@/lib/i18n/auth-flows";
import { getLanguage } from "@/lib/i18n/server";
import { readViewer } from "@/lib/auth/viewer";
export const dynamic="force-dynamic";
export default async function SignUpPage() {
  if(await readViewer())redirect("/account");
  const {locale}=await getLanguage();
  const t=authFlows[locale];
  return <main className="flow-page">
    <div className="page-kicker">{t.register}</div>
    <h1>{t.signUpTitle}</h1>
    <p className="flow-intro">{t.signUpIntro}</p>
    <AuthForm mode="sign-up" t={t} locale={locale}/>
  </main>;
}

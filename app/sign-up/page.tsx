import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getLanguage } from "@/lib/i18n/server";
import { readViewer } from "@/lib/auth/viewer";
export const dynamic="force-dynamic";
export default async function SignUpPage() {
  if(await readViewer())redirect("/account");
  const {locale,f:t}=await getLanguage();
  return <main className="flow-page">
    <div className="page-kicker">{t.register}</div>
    <h1>{t.signUpTitle}</h1>
    <p className="flow-intro">{t.signUpIntro}</p>
    <AuthForm mode="sign-up" locale={locale} messages={t}/>
  </main>;
}

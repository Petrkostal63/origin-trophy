import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { flows as t } from "@/lib/i18n/flows-en";
import { readViewer } from "@/lib/auth/viewer";
export const dynamic="force-dynamic";
export default async function SignUpPage() {
  if(await readViewer())redirect("/account");
  return <main className="flow-page">
    <div className="page-kicker">{t.register}</div>
    <h1>{t.signUpTitle}</h1>
    <p className="flow-intro">{t.signUpIntro}</p>
    <AuthForm mode="sign-up"/>
  </main>;
}

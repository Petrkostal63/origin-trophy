import { ForgotPasswordForm } from "@/components/password-reset-forms";
import { authFlows } from "@/lib/i18n/auth-flows";
import { recoveryFlows } from "@/lib/i18n/recovery-flows";
import { getLanguage } from "@/lib/i18n/server";
export const dynamic="force-dynamic";

/**
 * Asking for a password reset link. Unauthenticated on purpose, like the
 * reviewed endpoint behind it, and answered the same way for every address.
 */
export default async function ForgotPasswordPage() {
  const {locale}=await getLanguage();
  const auth=authFlows[locale];
  const t=recoveryFlows[locale];
  return <main className="flow-page">
    <div className="page-kicker">{auth.account}</div>
    <h1>{t.forgotTitle}</h1>
    <p className="flow-intro">{t.forgotIntro}</p>
    <ForgotPasswordForm auth={auth} recovery={t}/>
  </main>;
}

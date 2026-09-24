import { ForgotPasswordForm } from "@/components/password-reset-forms";
import { flows as t } from "@/lib/i18n/flows-en";
export const dynamic="force-dynamic";

/**
 * Asking for a password reset link. Unauthenticated on purpose, like the
 * reviewed endpoint behind it, and answered the same way for every address.
 */
export default function ForgotPasswordPage() {
  return <main className="flow-page">
    <div className="page-kicker">{t.account}</div>
    <h1>{t.forgotTitle}</h1>
    <p className="flow-intro">{t.forgotIntro}</p>
    <ForgotPasswordForm/>
  </main>;
}

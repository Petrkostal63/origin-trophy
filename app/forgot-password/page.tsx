import { ForgotPasswordForm } from "@/components/password-reset-forms";
import { resetCopy } from "@/lib/i18n/reset-copy";
import { getLanguage } from "@/lib/i18n/server";
export const dynamic="force-dynamic";

/**
 * Asking for a password reset link. Unauthenticated on purpose, like the
 * reviewed endpoint behind it, and answered the same way for every address.
 */
export default async function ForgotPasswordPage() {
  const {locale,dir,t:messages}=await getLanguage();
  const t=resetCopy(messages);
  return <main className="flow-page" lang={locale} dir={dir}>
    <div className="page-kicker">{t.account}</div>
    <h1>{t.forgotTitle}</h1>
    <p className="flow-intro">{t.forgotIntro}</p>
    <ForgotPasswordForm copy={t}/>
  </main>;
}

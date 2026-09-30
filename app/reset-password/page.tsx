import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/password-reset-forms";
import { authFlows } from "@/lib/i18n/auth-flows";
import { recoveryFlows } from "@/lib/i18n/recovery-flows";
import { getLanguage } from "@/lib/i18n/server";
export const dynamic="force-dynamic";

// The reset code arrives in this page's URL, so the page never sends its
// address onward as a Referer, not even to our own links.
export const metadata:Metadata={referrer:"no-referrer"};

/**
 * Choosing a new password from the link in a reset mail. Unauthenticated on
 * purpose, exactly like the reviewed endpoint behind it: the link has to work
 * on whatever device has the mailbox.
 */
export default async function ResetPasswordPage({searchParams}:{
  searchParams:Promise<Record<string,string|string[]|undefined>>;
}) {
  const [{locale},params]=await Promise.all([getLanguage(),searchParams]);
  const auth=authFlows[locale];
  const t=recoveryFlows[locale];
  const raw=params.token;
  const token=typeof raw==="string"?raw:"";
  return <main className="flow-page">
    <div className="page-kicker">{auth.account}</div>
    <h1>{t.resetTitle}</h1>
    <p className="flow-intro">{t.resetIntro}</p>
    <ResetPasswordForm initialToken={token} auth={auth} recovery={t}/>
  </main>;
}

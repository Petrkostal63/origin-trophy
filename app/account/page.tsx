import { SiteLink } from "@/components/site-link";
import { redirect } from "next/navigation";
import { authFlows } from "@/lib/i18n/auth-flows";
import { recoveryFlows } from "@/lib/i18n/recovery-flows";
import { getLanguage } from "@/lib/i18n/server";
import { readViewer } from "@/lib/auth/viewer";
import { VerifyEmailPanel } from "@/components/verify-email-panel";
export const dynamic="force-dynamic";

/**
 * The account state the founder asked to be visible. It reports the two email
 * facts separately, because they are separate: confirming the login address
 * never confers company standing, and the work-email confirmation that does is
 * part of the Business application.
 */
export default async function AccountPage() {
  const viewer=await readViewer();
  if(!viewer)redirect("/sign-in");
  const {locale}=await getLanguage();
  const t=authFlows[locale];
  const recovery=recoveryFlows[locale];
  return <main className="flow-page">
    <div className="page-kicker">{t.account}</div>
    <h1>{t.accountTitle}</h1>

    <dl className="account-facts">
      <div><dt>{t.accountEmail}</dt><dd>
        <span className="account-value">{viewer.email}</span>
        <span className={viewer.emailVerified?"state-pill state-ok":"state-pill state-warn"}>
          {viewer.emailVerified?t.accountVerified:t.accountNotVerified}
        </span>
      </dd></div>
      <div><dt>{t.accountWorkEmail}</dt><dd>
        <span className={viewer.workEmailVerified?"state-pill state-ok":"state-pill state-warn"}>
          {viewer.workEmailVerified?t.accountVerified:t.accountNotVerified}
        </span>
      </dd></div>
    </dl>

    {!viewer.emailVerified&&<VerifyEmailPanel auth={t} recovery={recovery}/>}

    <div className="flow-actions">
      <SiteLink href="/join" className="flow-primary-link">{t.joinBusinessCta}</SiteLink>
    </div>
  </main>;
}

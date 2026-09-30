import { TokenConsumer } from "@/components/token-consumer";
import { authFlows } from "@/lib/i18n/auth-flows";
import { recoveryFlows } from "@/lib/i18n/recovery-flows";
import { getLanguage } from "@/lib/i18n/server";
export const dynamic="force-dynamic";

/**
 * Consuming a generic account-email confirmation. Unauthenticated on purpose,
 * exactly like the reviewed endpoint behind it: the link has to work when it is
 * opened on whatever device happens to have the mailbox.
 */
export default async function VerifyEmailPage({searchParams}:{
  searchParams:Promise<Record<string,string|string[]|undefined>>;
}) {
  const [{locale},params]=await Promise.all([getLanguage(),searchParams]);
  const auth=authFlows[locale];
  const t=recoveryFlows[locale];
  const raw=params.token;
  const token=typeof raw==="string"?raw:"";
  return <main className="flow-page">
    <div className="page-kicker">{auth.account}</div>
    <h1>{t.verifyEmailTitle}</h1>
    <p className="flow-intro">{t.verifyEmailIntro}</p>
    <TokenConsumer path="/api/auth/verify-email" initialToken={token}
      label={t.tokenLabel}
      cta={t.verifyEmailCta} doneMessage={t.verifyEmailDone} failedMessage={t.verifyEmailFailed}
      doneHref="/account" doneCta={auth.accountTitle} auth={auth}/>
  </main>;
}

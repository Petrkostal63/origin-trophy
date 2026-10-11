import type { Metadata } from "next";
import { TokenConsumer } from "@/components/token-consumer";
import { getLanguage } from "@/lib/i18n/server";
export const dynamic="force-dynamic";

// The query carries a bearer token: never send this URL as a Referer.
export const metadata:Metadata={referrer:"no-referrer"};

/**
 * Consuming a generic account-email confirmation. Unauthenticated on purpose,
 * exactly like the reviewed endpoint behind it: the link has to work when it is
 * opened on whatever device happens to have the mailbox.
 */
export default async function VerifyEmailPage({searchParams}:{
  searchParams:Promise<Record<string,string|string[]|undefined>>;
}) {
  const params=await searchParams;
  const {f:t}=await getLanguage();
  const raw=params.token;
  const token=typeof raw==="string"?raw:"";
  return <main className="flow-page">
    <div className="page-kicker">{t.account}</div>
    <h1>{t.verifyEmailTitle}</h1>
    <p className="flow-intro">{t.verifyEmailIntro}</p>
    <TokenConsumer path="/api/auth/verify-email" initialToken={token} messages={t}
      label={t.tokenLabel}
      cta={t.verifyEmailCta} doneMessage={t.verifyEmailDone} failedMessage={t.verifyEmailFailed}
      doneHref="/account" doneCta={t.accountTitle}/>
  </main>;
}

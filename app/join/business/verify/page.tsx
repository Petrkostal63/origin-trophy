import { TokenConsumer } from "@/components/token-consumer";
import { getLanguage } from "@/lib/i18n/server";
export const dynamic="force-dynamic";

/**
 * Consuming the Business work-email claim token. Separate page and separate
 * endpoint from the generic account confirmation, because they prove different
 * things: this one is what creates company standing.
 */
export default async function VerifyWorkEmailPage({searchParams}:{
  searchParams:Promise<Record<string,string|string[]|undefined>>;
}) {
  const params=await searchParams;
  const {f:t}=await getLanguage();
  const raw=params.token;
  const token=typeof raw==="string"?raw:"";
  return <main className="flow-page">
    <div className="page-kicker">{t.joinBusiness}</div>
    <h1>{t.claimVerifyTitle}</h1>
    <p className="flow-intro">{t.claimIntro}</p>
    <TokenConsumer path="/api/business/application/work-email/verify" initialToken={token} messages={t}
      label={t.tokenLabel}
      cta={t.claimVerifyCta} doneMessage={t.claimVerifyDone} failedMessage={t.claimVerifyFailed}
      doneHref="/join/business" doneCta={t.applicationTitle}/>
  </main>;
}

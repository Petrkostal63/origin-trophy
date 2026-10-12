import type { Metadata } from "next";
import { WaitlistTokenAction } from "@/components/waitlist-token-action";
import { getLanguage } from "@/lib/i18n/server";
export const dynamic="force-dynamic";
// The token is in the address. It must not travel on in a Referer header.
export const metadata:Metadata={title:"Origin Trophy",referrer:"no-referrer",robots:{index:false,follow:false}};

/**
 * The double opt-in confirmation. Unauthenticated on purpose: the link has to
 * work on whatever device holds the mailbox. The address is confirmed only when
 * the person presses the button, never by merely opening the page.
 */
export default async function WaitlistConfirmPage({searchParams}:{
  searchParams:Promise<Record<string,string|string[]|undefined>>;
}) {
  const [params,{t}]=await Promise.all([searchParams,getLanguage()]);
  const raw=params.token;
  const token=typeof raw==="string"?raw:"";
  return <main className="flow-page">
    <div className="page-kicker">{t.chapter}</div>
    <h1>{t.waitlistConfirmTitle}</h1>
    <WaitlistTokenAction path="/api/waitlist/confirm" token={token} cta={t.waitlistConfirmCta}
      working={t.waitlistSending} done={t.waitlistConfirmed} failed={t.waitlistConfirmFailed}
      generic={t.waitlistFailed} busy={t.waitlistBusy} unsubscribeLabel={t.waitlistUnsubscribeLink}/>
  </main>;
}

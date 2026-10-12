import type { Metadata } from "next";
import { WaitlistTokenAction } from "@/components/waitlist-token-action";
import { getLanguage } from "@/lib/i18n/server";
export const dynamic="force-dynamic";
// The token is in the address. It must not travel on in a Referer header.
export const metadata:Metadata={title:"Origin Trophy",referrer:"no-referrer",robots:{index:false,follow:false}};

/**
 * Unsubscribe from the launch waitlist. No account and no sign-in: the link in a
 * message is the whole credential. The unsubscribe happens on the button, so a
 * mail scanner opening the link does not unsubscribe anyone by accident.
 */
export default async function WaitlistUnsubscribePage({searchParams}:{
  searchParams:Promise<Record<string,string|string[]|undefined>>;
}) {
  const [params,{t}]=await Promise.all([searchParams,getLanguage()]);
  const raw=params.token;
  const token=typeof raw==="string"?raw:"";
  return <main className="flow-page">
    <div className="page-kicker">{t.chapter}</div>
    <h1>{t.waitlistUnsubscribeTitle}</h1>
    <WaitlistTokenAction path="/api/waitlist/unsubscribe" token={token} cta={t.waitlistUnsubscribeCta}
      working={t.waitlistSending} done={t.waitlistUnsubscribed} failed={t.waitlistUnsubscribeFailed}
      generic={t.waitlistFailed} busy={t.waitlistBusy}/>
  </main>;
}

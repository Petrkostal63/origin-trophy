import Link from "next/link";
import { getLanguage } from "@/lib/i18n/server";
import { flows } from "@/lib/i18n/flows-en";
import { readViewer } from "@/lib/auth/viewer";
import { readDraftFor } from "@/lib/business/server";
export const dynamic="force-dynamic";

/**
 * The real entry point, replacing the closed placeholder.
 *
 * The platform split is shown honestly: Business is the open path and its call
 * to action is whatever the viewer can genuinely do next, and People is visible
 * but explicitly not open. The People card is deliberately not a link and not a
 * disabled-looking button that might still be clicked - there is nothing behind
 * it in P0, and pretending otherwise is the fake-functionality the master plan
 * forbids.
 */
export default async function JoinPage() {
  const [{t},viewer]=await Promise.all([getLanguage(),readViewer()]);
  const draft=viewer?await readDraftFor(viewer.accountId):null;

  const business=(()=>{
    if(!viewer)return {href:"/sign-in",label:flows.signIn,note:flows.joinSignInFirst};
    if(!viewer.emailVerified)return {href:"/account",label:flows.verifyEmailCta,note:flows.joinVerifyFirst};
    return {href:"/join/business",
      label:draft?flows.joinBusinessResume:flows.joinBusinessCta,note:null};
  })();

  return <main className="join-page">
    <div className="page-kicker">{t.chapter}</div>
    <section className="join-intro">
      <h1>{flows.joinTitleNew}</h1>
      <p className="profile-summary">{flows.joinIntroNew}</p>
    </section>

    <div className="vertical-choice">
      <section className="vertical-card vertical-open">
        <h2>{flows.joinBusiness}</h2>
        <p>{flows.joinBusinessDesc}</p>
        <Link href={business.href} className="flow-primary-link">{business.label}</Link>
        {business.note&&<p className="flow-note">{business.note}</p>}
      </section>

      {/* Not interactive, and labelled as such. No People onboarding exists in
          P0 and none is implied here. */}
      <section className="vertical-card vertical-later">
        <div className="vertical-badge">{flows.joinPeopleBadge}</div>
        <h2>{flows.joinPeople}</h2>
        <p>{flows.joinPeopleDesc}</p>
      </section>
    </div>

    <ol className="process-list">{[[t.step1,t.step1Desc],[t.step2,t.step2Desc],[t.step3,t.step3Desc]]
      .map(([title,text],index)=><li key={title}><span>0{index+1}</span><div><strong>{title}</strong><p>{text}</p></div></li>)}
    </ol>

    {/* The old "registration is not open" block is gone. Account registration
        and the Business application ARE open on this page now, and leaving that
        copy here would have had the page say both things at once. What is still
        closed is payment, which says so for itself on the application page. */}
    <div className="application-state">
      <div><strong>{flows.paymentLater}</strong></div>
      <p>{flows.paymentLaterDesc}</p>
      <Link href="/policies/preseason">{t.preseason} ↗</Link>
    </div>
    <p className="profile-summary">{t.prices}</p>
  </main>;
}

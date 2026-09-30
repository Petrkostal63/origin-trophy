import { SiteLink } from "@/components/site-link";
import { getLanguage } from "@/lib/i18n/server";
import { joinActionFor, joinFlows } from "@/lib/i18n/join-flows";
import { readViewer } from "@/lib/auth/viewer";
import { readDraftFor } from "@/lib/business/server";
import { businessJoinStep } from "@/lib/business/onboarding";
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
  const [{locale,t},viewer]=await Promise.all([getLanguage(),readViewer()]);
  const copy=joinFlows[locale];
  const draft=viewer?await readDraftFor(viewer.accountId):null;

  // What the Business card offers is the step the server's own draft view says
  // this viewer is on. It used to be decided by "does a draft row exist", which
  // offered to resume an application that had been submitted and closed, and
  // said nothing to an applicant a reviewer was waiting on.
  const business=joinActionFor(locale,businessJoinStep({
    signedIn:viewer!==null,emailVerified:viewer?.emailVerified===true,draft}));

  return <main className="join-page">
    <div className="page-kicker">{t.chapter}</div>
    <section className="join-intro">
      <h1>{copy.joinTitleNew}</h1>
      <p className="profile-summary">{copy.joinIntroNew}</p>
    </section>

    <div className="vertical-choice">
      <section className="vertical-card vertical-open">
        <h2>{t.chooseBusiness}</h2>
        <p>{copy.joinBusinessDesc}</p>
        <SiteLink href={business.href} className="flow-primary-link">{business.label}</SiteLink>
        {business.note&&<p className="flow-note">{business.note}</p>}
      </section>

      {/* Not interactive, and labelled as such. No People onboarding exists in
          P0 and none is implied here. */}
      <section className="vertical-card vertical-later">
        <div className="vertical-badge">{copy.joinPeopleBadge}</div>
        <h2>{t.choosePerson}</h2>
        <p>{copy.joinPeopleDesc}</p>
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
      <div><strong>{copy.paymentTitle}</strong></div>
      <p>{copy.paymentJoinNote}</p>
      {/* The arrow is decoration: leaving it in the accessible name read the
          policy out as an external link, which it is not. */}
      <SiteLink href="/policies/preseason">{t.preseason} <span aria-hidden="true">↗</span></SiteLink>
    </div>
    <p className="profile-summary">{t.prices}</p>
  </main>;
}

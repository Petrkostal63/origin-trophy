import { getLanguage } from "@/lib/i18n/server";
import { reviewCopy } from "@/lib/i18n/review";
import { overviewCopy } from "@/lib/i18n/overview";
import { canReviewFor } from "@/lib/business/reviewer-server";
import { SiteLink } from "@/components/site-link";
import { redirect } from "next/navigation";
import { readViewer } from "@/lib/auth/viewer";
import { VerifyEmailPanel } from "@/components/verify-email-panel";
import { readReservationFor } from "@/lib/people/reservation-server";
import { reserveCopy, fill } from "@/lib/i18n/people-reserve";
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
  const [mayReview,{locale,f:t},reservation]=await Promise.all([viewer.emailVerified?canReviewFor(viewer.accountId):false,getLanguage(),
    viewer.emailVerified?readReservationFor(viewer.accountId):null]);
  const reserve=reserveCopy(locale);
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
      {/* The work e-mail is a company fact; an individual who reserved a name sees it only once it exists. */}
      {(!reservation||viewer.workEmailVerified)&&<div><dt>{t.accountWorkEmail}</dt><dd>
        <span className={viewer.workEmailVerified?"state-pill state-ok":"state-pill state-warn"}>
          {viewer.workEmailVerified?t.accountVerified:t.accountNotVerified}
        </span>
      </dd></div>}
    </dl>

    {!viewer.emailVerified&&<VerifyEmailPanel messages={t}/>}

    {/* The People name reservation, with the Founding Member number when there is one. */}
    {reservation&&<div className="reservation-card">
      <p className="page-kicker">{reserve.yours}</p>
      <p className="reservation-name">{reservation.displayName}</p>
      {reservation.foundingOrdinal!==null&&<p className="reservation-badge">{fill(reserve.founding,reservation.foundingOrdinal,locale)}<small>{reserve.foundingNote}</small></p>}
    </div>}

    <div className="flow-actions">
      {mayReview&&<SiteLink href="/review" className="flow-primary-link">{reviewCopy(locale).title}</SiteLink>}
      {mayReview&&<SiteLink href="/review/overview">{overviewCopy(locale).title}</SiteLink>}
      {viewer.emailVerified&&!reservation&&<SiteLink href="/people/reserve" className="flow-primary-link">{reserve.cta}</SiteLink>}
      {/* An individual keeps the company route, but not as the main action. */}
      <SiteLink href="/join" className={reservation?"flow-secondary":"flow-primary-link"}>{t.joinBusinessCta}</SiteLink>
    </div>
  </main>;
}

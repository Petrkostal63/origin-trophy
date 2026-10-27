import { notFound, redirect } from "next/navigation";
import { readViewer } from "@/lib/auth/viewer";
import { readOverviewFor } from "@/lib/admin/overview-server";
import { getLanguage } from "@/lib/i18n/server";
import { overviewCopy } from "@/lib/i18n/overview";
import { SiteLink } from "@/components/site-link";
import { MailResendList } from "@/components/mail-resend-list";

export const dynamic="force-dynamic";

/**
 * The operating overview, next to the queue where the decisions are made.
 *
 * Anyone without the reviewer role gets notFound(), as on the review page
 * itself: to everyone else this route does not exist. The page renders nothing
 * it did not read through that same guard, and it has no actions - the links
 * go to the surfaces that authorise their own writes.
 */
export default async function OverviewPage() {
  const viewer=await readViewer();
  if(!viewer)redirect("/sign-in");
  if(!viewer.emailVerified)notFound();
  const [result,{locale}]=await Promise.all([readOverviewFor(viewer.accountId),getLanguage()]);
  if(result.state==="forbidden")notFound();
  const t=overviewCopy(locale);
  const page=locale;
  if(result.state!=="ok")return <main className="flow-page" lang={page}><h1>{t.title}</h1><p>{t.unavailable}</p></main>;
  const {applications,refused,verification,automation,people,money,operations}=result.overview;
  const number=new Intl.NumberFormat(locale);
  const amount=(minor:number,currency:string)=>
    new Intl.NumberFormat(locale,{style:"currency",currency,maximumFractionDigits:0}).format(minor/100);
  const day=new Intl.DateTimeFormat(locale,{dateStyle:"short",timeStyle:"short"});
  const waiting=applications.submitted+applications.underReview;
  const rows=(items:[string,number][])=><dl className="overview-figures">
    {items.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{number.format(value)}</dd></div>)}
  </dl>;
  return <main className="flow-page flow-wide" lang={page} dir={locale==="ar"?"rtl":"ltr"}>
    <h1>{t.title}</h1>
    <p className="flow-intro">{t.intro}</p>

    <section className="overview-card">
      <h2>{t.applications}</h2>
      <p className="overview-headline"><strong>{number.format(waiting)}</strong> {t.waitingNow}</p>
      {rows([[t.submitted,applications.submitted],[t.underReview,applications.underReview],
        [t.changesRequested,applications.changesRequested],[t.draft,applications.draft],
        [t.accepted,applications.accepted],[t.rejected,applications.rejected]])}
      <SiteLink href="/review">{t.queue}</SiteLink>
    </section>

    <section className="overview-card">
      <h2>{t.automation}</h2>
      <p className="overview-headline"><strong>{number.format(automation.approvedToday)}</strong> / {number.format(automation.cap)} {t.approvedToday}</p>
      {rows([[t.retrying,automation.waiting],[t.givenUp,automation.givingUp]])}
      <h3>{t.verification}</h3>
      {rows([[t.byReview,verification.review],[t.byRegister,verification.register],[t.byDomain,verification.domain]])}
    </section>

    <section className="overview-card">
      <h2>{t.refused}</h2>
      {refused.length===0?<p>{t.refusedEmpty}</p>:<ul className="overview-list">
        {refused.map((row,at)=><li key={`${row.companyName}-${row.at}-${at}`}>
          <p><strong><bdi translate="no">{row.companyName}</bdi></strong> · <bdi>{row.country}</bdi> · {day.format(new Date(row.at))}</p>
          {row.failed.length>0&&<p className="overview-reason"><span>{t.failed}:</span> {row.failed.map(signal=>signal.detail).join("; ")}</p>}
          {row.unknown.length>0&&<p className="overview-reason"><span>{t.unknown}:</span> {row.unknown.map(signal=>signal.detail).join("; ")}</p>}
        </li>)}
      </ul>}
    </section>

    <section className="overview-card">
      <h2>{t.people}</h2>
      {rows([[t.reservations,people.reservations],[t.waitlistConfirmed,people.waitlistConfirmed],
        [t.waitlistPending,people.waitlistPending]])}
    </section>

    <section className="overview-card">
      <h2>{t.money}</h2>
      {money===null?<p>{t.moneyHidden}</p>
        :money.length===0?<p>{t.noMoney}</p>
        :money.map(row=><div key={row.currency}>
          <p className="overview-headline"><strong>{amount(row.confirmedMinor,row.currency)}</strong> {t.confirmed}</p>
          {rows([[t.payments,row.payments],[t.payers,row.payers],[t.openOrders,row.openOrders]])}
          {row.disputedMinor>0&&<p className="overview-reason"><span>{t.disputed}:</span> {amount(row.disputedMinor,row.currency)}</p>}
        </div>)}
    </section>

    {/* Operator only: the operations section is null for a company reviewer. */}
    {operations&&<section className="overview-card">
      <h2>{t.operations}</h2>
      {rows([[t.mailFailed,operations.mail.failedWeek],[t.mailPending,operations.mail.pending],[t.mailSuppressed,operations.mail.suppressed]])}
      {rows([[t.paymentEventsFailed,operations.paymentEvents.failedWeek],[t.paymentEventsStuck,operations.paymentEvents.stuck],[t.rankingBehind,operations.rankingBehind]])}
      <h3>{t.foundingTen}</h3>
      {operations.foundingTen.length===0?<p>{t.foundingTenEmpty}</p>:<ol className="overview-list">
        {operations.foundingTen.map(row=><li key={row.ordinal}>{number.format(row.ordinal)}. <bdi translate="no">{row.companyName}</bdi></li>)}
      </ol>}
      <h3>{t.rolesTitle}</h3>
      <p className="flow-note">{t.rolesNote}</p>
      <ul className="overview-list">
        {operations.roles.map(row=><li key={row.email}><bdi translate="no">{row.email}</bdi> · <code>{row.roles.join(", ")}</code>{row.disabled&&<> · {t.disabledAccount}</>}</li>)}
      </ul>
      <h3>{t.consentsTitle}</h3>
      {rows([[t.newsletterGranted,operations.consents.newsletterGranted],[t.newsletterRevoked,operations.consents.newsletterRevoked],
        [t.waitlistUnsubscribed,operations.consents.waitlistUnsubscribed],[t.bounced,operations.consents.bounced],
        [t.suppressedAddr,operations.consents.suppressed],[t.complained,operations.consents.complained]])}
      <h3>{t.funnelTitle}</h3>
      <p className="flow-note">{t.funnelNote}</p>
      {rows([[t.funnelAccounts,operations.funnel.accounts],[t.funnelVerified,operations.funnel.verified],
        [t.funnelDrafts,operations.funnel.drafts],[t.funnelSubmitted,operations.funnel.submitted],
        [t.funnelApproved,operations.funnel.approved],[t.funnelCheckout,operations.funnel.checkout],
        [t.funnelPaid,operations.funnel.paid],[t.funnelListed,operations.funnel.listed],
        [t.funnelToppedUp,operations.funnel.toppedUp],[t.funnelRankChanges,operations.funnel.rankChanges],
        [t.funnelPodiumChanges,operations.funnel.podiumChanges]])}
      <h3>{t.companyMoney}</h3>
      {operations.companyMoney.length===0?<p>{t.companyMoneyEmpty}</p>:<div className="legal-table"><table>
        <thead><tr><th scope="col"></th><th scope="col">{t.received}</th><th scope="col">{t.refunded}</th>
          <th scope="col">{t.chargedBack}</th><th scope="col">{t.rankCredit}</th><th scope="col">{t.rankingEligible}</th></tr></thead>
        <tbody>{operations.companyMoney.map(row=><tr key={`${row.companyName}-${row.currency}`}>
          <th scope="row"><bdi translate="no">{row.companyName}</bdi></th>
          <td>{amount(row.receivedMinor,row.currency)}</td><td>{amount(row.refundedMinor,row.currency)}</td>
          <td>{amount(row.chargedBackMinor,row.currency)}</td><td>{amount(row.rankCreditMinor,row.currency)}</td>
          <td>{row.rankingEligible?"✓":"✗"}</td>
        </tr>)}</tbody>
      </table></div>}
      {operations.erasureBlocked.length>0&&<><h3>{t.erasureBlocked}</h3><ul className="overview-list">
        {operations.erasureBlocked.map(row=><li key={`${row.companyName}-${row.requestedAt}`}><bdi translate="no">{row.companyName}</bdi> · {day.format(new Date(row.requestedAt))}</li>)}
      </ul></>}
      <h3>{t.personMoney}</h3>
      {operations.personMoney.length===0?<p>{t.personMoneyEmpty}</p>:<div className="legal-table"><table>
        <thead><tr><th scope="col"></th><th scope="col">{t.received}</th><th scope="col">{t.refunded}</th>
          <th scope="col">{t.chargedBack}</th><th scope="col">{t.rankCredit}</th><th scope="col">{t.listedLabel}</th></tr></thead>
        <tbody>{operations.personMoney.map((row,index)=><tr key={`${index}-${row.currency}`}>
          <th scope="row"><bdi translate="no">{row.displayName}</bdi>{row.refundOwed&&<><br/><strong>{t.refundOwed}</strong>{row.reason&&<><br/><small><bdi>{row.reason}</bdi></small></>}</>}</th>
          <td>{amount(row.receivedMinor,row.currency)}</td><td>{amount(row.refundedMinor,row.currency)}</td>
          <td>{amount(row.chargedBackMinor,row.currency)}</td><td>{amount(row.rankCreditMinor,row.currency)}</td>
          <td>{row.listed?"✓":"✗"}</td>
        </tr>)}</tbody>
      </table></div>}
      <h3>{t.audit}</h3>
      <ul className="overview-list">
        {operations.audit.map((row,at)=><li key={`${row.at}-${at}`}>
          <code>{row.action}</code> · {day.format(new Date(row.at))} · {row.byPerson?t.byPerson:t.bySystem}
        </li>)}
      </ul>
      <MailResendList initial={operations.failedMail} locale={locale}/>
    </section>}
  </main>;
}

import { flows as t } from "@/lib/i18n/flows-en";
import type { PaymentStepBlocker, PaymentPlatformGap, PaymentStepView } from "@/lib/business/payment-step";

/**
 * The Business payment step, as the applicant sees it.
 *
 * It renders a decision the SERVER made and nothing else. There is deliberately
 * no control on it: no checkout exists in this slice, so a button would either
 * do nothing or pretend to take money, and both are worse than saying plainly
 * what is missing. That is also why this is a plain server component - there is
 * no state to hold, nothing to post, and no client bundle to ship.
 *
 * It reports three separable things, because conflating them is how a screen
 * starts lying:
 *
 *   whether the COMPANY's own unlock is satisfied - `unlocked`, derived from
 *     the accepted application, the verified company and the live Business
 *     participant;
 *   whether OUR side can complete a payment at all - `platformGaps`, which stay
 *     visible for an approved company, because what is missing then is ours;
 *   whether THIS member's role could start one - `roleMayPay`, so a Viewer is
 *     told they are read-only rather than shown a step they cannot use.
 */
const blockerMessages:Record<PaymentStepBlocker,string>={
  application_missing:t.paymentBlockerApplicationMissing,
  application_not_accepted:t.paymentBlockerNotAccepted,
  company_not_verified:t.paymentBlockerCompanyNotVerified,
  participant_missing:t.paymentBlockerParticipantMissing,
  participant_not_business:t.paymentBlockerNotBusiness,
  participant_not_active:t.paymentBlockerParticipantNotActive,
};

const gapMessages:Record<PaymentPlatformGap,string>={
  checkout_not_implemented:t.paymentGapCheckout,
  payment_terms_not_recorded:t.paymentGapTerms,
};

export function PaymentStepPanel({companyId,payment}:
  {companyId:string|null;payment:PaymentStepView|null}) {
  // Before submission there is no company record, and after it a failed read is
  // not an unlocked step: both say the step is not open rather than guessing.
  if(companyId===null||payment===null)return <section className="flow-panel flow-future">
    <h2>{t.paymentTitle}</h2>
    <p className="flow-note">{t.paymentNotYet}</p>
  </section>;

  const { unlocked,blockers,roleMayPay,platformGaps }=payment;
  return <section className={unlocked?"flow-panel":"flow-panel flow-future"}>
    <h2>{t.paymentTitle} <span className={`state-pill ${unlocked?"state-ok":"state-warn"}`}>
      {unlocked?t.paymentStateUnlocked:t.paymentStateLocked}</span></h2>
    <p className="flow-note">{unlocked?t.paymentUnlockedIntro:t.paymentLockedIntro}</p>

    {!unlocked&&<>
      <h3 className="flow-subhead">{t.paymentLockedWhy}</h3>
      <ul className="flow-list">
        {/* A locked step with no listed reason would be a dead end. The server
            fails closed, so the fallback line exists for exactly that case. */}
        {blockers.length===0
          ?<li>{t.paymentBlockerUnknown}</li>
          :blockers.map(blocker=><li key={blocker}>{blockerMessages[blocker]}</li>)}
      </ul>
    </>}

    {/* Shown whether or not the company is approved: these are our gaps, not
        theirs, and an approved company is entitled to know why it still cannot
        pay. */}
    <h3 className="flow-subhead">{t.paymentGapsTitle}</h3>
    <ul className="flow-list">
      {platformGaps.map(gap=><li key={gap}>{gapMessages[gap]}</li>)}
    </ul>
    <p className="flow-note">{t.paymentNoAmount}</p>
    <p className="flow-note">{roleMayPay?t.paymentRoleMayPay:t.paymentRoleReadOnly}</p>
    <p className="flow-note">{t.paymentNothingCreated}</p>
  </section>;
}

import { flows, type FlowMessages } from "@/lib/i18n/flows-en";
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
 *
 * And it distinguishes a fourth thing from all of them: not knowing. See
 * `paymentPanelState`.
 */
const blockerMessages=(t:FlowMessages):Record<PaymentStepBlocker,string>=>({
  application_missing:t.paymentBlockerApplicationMissing,
  application_not_accepted:t.paymentBlockerNotAccepted,
  company_not_verified:t.paymentBlockerCompanyNotVerified,
  participant_missing:t.paymentBlockerParticipantMissing,
  participant_not_business:t.paymentBlockerNotBusiness,
  participant_not_active:t.paymentBlockerParticipantNotActive,
});

const gapMessages=(t:FlowMessages):Record<PaymentPlatformGap,string>=>({
  checkout_not_implemented:t.paymentGapCheckout,
  payment_terms_not_recorded:t.paymentGapTerms,
});

/**
 * Which of three genuinely different situations the panel is in.
 *
 * `companyId===null` and `payment===null` are NOT the same thing, and collapsing
 * them was a real defect: `readPaymentStepFor` returns null for a transient
 * failure - the binding missing, the query throwing, the gate refusing an
 * account that was disabled mid-session - and a company that has been submitted
 * and possibly approved would then have been told "this opens once the
 * application has been submitted", which is false about its own record.
 *
 *   `pre_submission` - there is no company yet, so there is no payment step to
 *     describe. This is a fact the page knows for itself, not a server answer.
 *   `unavailable` - there IS a company and the readiness read did not come back.
 *     The panel knows nothing: not whether the step is unlocked, not what would
 *     be blocking it, not what this member's role could do. It says exactly that
 *     and asks for a reload, because any of the other renderings would be a
 *     decision this page never received.
 *   `resolved` - the server answered, and the answer is rendered.
 *
 * Pure and exported so the distinction is testable without a DOM, and so the
 * component cannot quietly regrow a branch that treats the two nulls alike.
 */
export type PaymentPanelState=
  |{kind:"pre_submission"}
  |{kind:"unavailable"}
  |{kind:"resolved";payment:PaymentStepView};

export function paymentPanelState(companyId:string|null,payment:PaymentStepView|null):PaymentPanelState {
  if(companyId===null)return {kind:"pre_submission"};
  if(payment===null)return {kind:"unavailable"};
  return {kind:"resolved",payment};
}

export function PaymentStepPanel({companyId,payment,messages=flows}:
  {companyId:string|null;payment:PaymentStepView|null;messages?:FlowMessages}) {
  const t=messages;
  const state=paymentPanelState(companyId,payment);

  // No company record yet, so no step belongs to anything.
  if(state.kind==="pre_submission")return <section className="flow-panel flow-future">
    <h2>{t.paymentTitle}</h2>
    <p className="flow-note">{t.paymentNotYet}</p>
  </section>;

  // A company exists and the answer did not arrive. Nothing below the message
  // is rendered on purpose: no state pill claiming locked or unlocked, no
  // blocker list, no platform gaps and no role line - the panel has no server
  // decision to report, so it reports that instead of inventing one.
  if(state.kind==="unavailable")return <section className="flow-panel flow-future">
    <h2>{t.paymentTitle} <span className="state-pill state-warn">{t.paymentStateUnavailable}</span></h2>
    <p className="flow-note" role="status">{t.paymentUnavailable}</p>
  </section>;

  const { unlocked,blockers,roleMayPay,platformGaps }=state.payment;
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
          :blockers.map(blocker=><li key={blocker}>{blockerMessages(t)[blocker]}</li>)}
      </ul>
    </>}

    {/* Shown whether or not the company is approved: these are our gaps, not
        theirs, and an approved company is entitled to know why it still cannot
        pay. */}
    <h3 className="flow-subhead">{t.paymentGapsTitle}</h3>
    <ul className="flow-list">
      {platformGaps.map(gap=><li key={gap}>{gapMessages(t)[gap]}</li>)}
    </ul>
    <p className="flow-note">{t.paymentNoAmount}</p>
    {/* A role is necessary, never sufficient. The Owner/Admin line is split by
        `unlocked` so it cannot read as "your role is what opens this" while the
        company is still shut. */}
    <p className="flow-note">{roleMayPay
      ?unlocked?t.paymentRoleMayPayUnlocked:t.paymentRoleMayPayLocked
      :t.paymentRoleReadOnly}</p>
    <p className="flow-note">{t.paymentNothingCreated}</p>
  </section>;
}

import { flows, type FlowMessages } from "@/lib/i18n/flows-en";
import type { PaymentStepBlocker, PaymentPlatformGap, PaymentStepView } from "@/lib/business/payment-step";
import type { EntryQuote } from "@/lib/business/checkout";
import { BUSINESS_PAYMENT_TERMS_VERSION, paymentTermsFor } from "@/lib/business/payment-terms";
import { CheckoutForm, checkoutTime } from "./checkout-form";

/**
 * The Business payment step, as the applicant sees it.
 *
 * It renders a decision the SERVER made and nothing else. Its one control, the
 * checkout form, appears only when the server says this company and this
 * member may pay, this site can open a checkout and a price was quoted;
 * everything else is said plainly, never offered as a button that would do
 * nothing.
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
  provider_not_configured:t.paymentGapProvider,
  live_payments_not_enabled:t.paymentGapLive,
  payment_terms_draft:t.paymentGapTermsDraft,
});

/** What coming back from the provider's page means - never a confirmation. */
export type PaymentReturn="processing"|"cancelled"|null;
export const paymentReturnOf=(value:unknown):PaymentReturn=>
  value==="processing"||value==="cancelled"?value:null;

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

export function PaymentStepPanel({companyId,payment,quote=null,returned=null,messages=flows,czech=false}:
  {companyId:string|null;payment:PaymentStepView|null;quote?:EntryQuote|null;returned?:PaymentReturn;messages?:FlowMessages;
  /** Shows the Czech payment terms (they prevail for a Czech company). */
  czech?:boolean}) {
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

  const { unlocked,blockers,roleMayPay,platformGaps,checkoutAvailable }=state.payment;
  // The form appears only when the server says this company may pay, this
  // member may pay, this site can open a checkout, and a price was quoted.
  const payable=unlocked&&roleMayPay&&checkoutAvailable&&quote?.status==="quotable";
  // Coming back from the provider means something only when this company has
  // a checkout the server knows of; on its own the address proves nothing.
  const hasCheckout=quote?.status==="quotable"&&quote.pending!==null||quote?.status==="settling";
  return <section className={unlocked?"flow-panel":"flow-panel flow-future"}>
    <h2>{t.paymentTitle} <span className={`state-pill ${unlocked?"state-ok":"state-warn"}`}>
      {unlocked?t.paymentStateUnlocked:t.paymentStateLocked}</span></h2>
    <p className="flow-note">{unlocked?t.paymentUnlockedIntro:t.paymentLockedIntro}</p>
    {returned==="processing"&&hasCheckout&&<p className="flow-message flow-success" role="status">{t.checkoutProcessing}</p>}
    {returned==="cancelled"&&quote?.status==="quotable"&&quote.pending&&<p className="flow-message" role="status">{t.checkoutCancelled}</p>}
    {unlocked&&quote?.status==="settling"&&<p className="flow-note" role="status">{t.checkoutSettling} {checkoutTime(quote.until)}.</p>}
    {unlocked&&roleMayPay&&checkoutAvailable&&!quote&&<p className="flow-note" role="status">{t.checkoutQuoteUnavailable}</p>}
    {unlocked&&quote?.status==="entered"&&<p className="flow-message flow-success" role="status">{t.checkoutEntered}</p>}
    {unlocked&&quote?.status==="reentry_needs_approval"&&<p className="flow-message flow-error" role="status">{t.checkoutReentry}</p>}
    {unlocked&&quote?.status==="campaign_closed"&&<p className="flow-note">{t.checkoutClosed}</p>}
    {unlocked&&quote?.status==="pricing_missing"&&<p className="flow-note">{t.checkoutPricingMissing}</p>}
    {payable&&companyId&&quote?.status==="quotable"&&<CheckoutForm companyId={companyId} quote={quote} messages={t}
      terms={{version:BUSINESS_PAYMENT_TERMS_VERSION,...paymentTermsFor(czech)}}/>}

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
    {!unlocked&&<p className="flow-note">{t.paymentNoAmount}</p>}
    {/* A role is necessary, never sufficient. The Owner/Admin line is split by
        `unlocked` so it cannot read as "your role is what opens this" while the
        company is still shut. */}
    {/* "You can pay" only next to the form it describes. */}
    {(!roleMayPay||!unlocked||payable)&&<p className="flow-note">{roleMayPay
      ?unlocked?t.paymentRoleMayPayUnlocked:t.paymentRoleMayPayLocked
      :t.paymentRoleReadOnly}</p>}
    <p className="flow-note">{t.paymentNothingCreated}</p>
  </section>;
}

import { BUSINESS_PAYMENT_TERMS_FINAL } from "./payment-terms.ts";
import type { CheckoutMode } from "./checkout.ts";
import type { Database } from "../preseason/repository.ts";
import {
  authorizeCompany, canWriteAsRole, type CompanyWorkEmailClaim, type Identity, type Role,
} from "../preseason/authorization.ts";
import {
  COMPANY_MAY_WRITE_BRAND, companyMayWriteBrandBindings,
} from "../preseason/company-workflow.ts";

/**
 * Step 16 of the master plan's `/join` workflow: "approved business unlocks
 * payment step".
 *
 * This module is the BOUNDARY, not the payment. It answers one question, on the
 * server, from durable state: may this account start the Business payment step
 * for this company? It creates no payment order, no support record, no rank
 * credit, no Founding Ten entry and no provider event, and it decides no price -
 * all of that is P0.5. What it does is make the unlock a real server-derived
 * fact instead of a sentence on a page, so the checkout that arrives later has
 * exactly one place to ask, and a UI that has to be honest about why the step is
 * still shut has exactly one place to read.
 *
 * It is deliberately two expressions of the SAME rule, in the same shape the
 * rest of this codebase already uses for authorization:
 *
 *   `PAYMENT_STEP_UNLOCKED` - the rule as a SQL predicate, so a future
 *     state-changing checkout can AND it into its own winning statement and be
 *     safe against time-of-check/time-of-use. Every privileged write here works
 *     that way (`REVIEWER_MAY_ACT`, `COMPANY_MAY_WRITE_BRAND`), because
 *     authorizing before a batch and writing after it is a gap, not a check.
 *   `BusinessPaymentStepService.readiness` - the same rule read back for a
 *     screen, plus the reasons it is shut, so the person is told what is
 *     actually missing rather than "not available".
 *
 * The service does not re-derive the unlock in TypeScript and hope the two
 * agree: it evaluates the predicate itself and takes the SQL answer, and where
 * the explanatory reasons and the predicate disagree it fails closed. A
 * regression walks the whole state matrix and asserts they never disagree.
 *
 * What this slice deliberately does NOT do, and says so on the screen rather
 * than hiding it: there is no checkout, no price is shown, and the real payment
 * terms do not exist yet. See `PAYMENT_PLATFORM_GAPS`.
 */

/**
 * "This company's Business payment step is unlocked", as a condition a
 * transaction can evaluate for itself.
 *
 * Three independent facts, all of them durable state a reviewer produced, none
 * of them anything the browser can assert:
 *
 *   the APPLICATION was genuinely accepted - `accepted` is written only by
 *     `CompanyWorkflow.transition` under the platform reviewer role, so
 *     `submitted`, `under_review`, `changes_requested` and `rejected` are all
 *     shut, and so is an application that does not exist;
 *   the COMPANY is verified - the same accepted transition sets it, and an
 *     operator can still move it to `rejected`/`suspended` afterwards, which
 *     must shut the step again;
 *   the canonical PARTICIPANT behind the company is a live Business - typed
 *     `business`, lifecycle `active`, verification `verified`, moderation
 *     `clear`.
 *
 * The participant clause is what makes "no Person participant can reach the
 * Business payment step" a property of the query rather than of a convention.
 * `business_participants` is the only join into it, and the type is checked on
 * the participant row the join actually lands on, so a participant that is not
 * a Business fails this predicate even if something mapped it to a company.
 *
 * `moderation_state='clear'` is deliberately included although nothing in this
 * codebase can currently move a participant off `clear`: this predicate is the
 * one a later checkout will hang money off, and it should already fail closed
 * for a participant a future moderation workflow has blocked rather than have
 * to be remembered then.
 *
 * `ranking_eligible` is deliberately NOT included. Ranking eligibility is an
 * operator decision (`CompanyWorkflow.setEligibility`) about appearing on the
 * board, and it is granted after payment in the master plan's flow - requiring
 * it here would make the payment step depend on the thing payment is supposed to
 * lead to. `publication_state` is left out for the same kind of reason: it is
 * about public visibility, not about whether an approved Business may pay.
 *
 * Like the other guards in this codebase it is parenthesised as a whole, so
 * interpolating it into a caller's WHERE clause cannot let AND/OR precedence
 * swallow it, and it can only ever NARROW a statement.
 */
export const PAYMENT_STEP_UNLOCKED=`(EXISTS (SELECT 1 FROM applications app
    WHERE app.company_id=? AND app.state='accepted')
  AND EXISTS (SELECT 1 FROM companies c
    WHERE c.id=? AND c.verification='verified')
  AND EXISTS (SELECT 1 FROM business_participants bp
    JOIN participants p ON p.id=bp.participant_id
    WHERE bp.company_id=? AND p.type='business'
      AND p.lifecycle_state='active' AND p.verification_state='verified'
      AND p.moderation_state='clear'))`;

export const paymentStepUnlockedBindings=(companyId:string):string[]=>
  [companyId,companyId,companyId];

/**
 * The full condition a future state-changing checkout must carry INSIDE its
 * winning statement: the canonical company-write guard, and the unlock.
 *
 * Composed rather than rewritten, so there is no second copy of either half.
 * `COMPANY_MAY_WRITE_BRAND` is the canonical company-scoped write guard despite
 * the name it was introduced under - it names no brand-asset table - and it
 * already carries exactly what a payment must also require: an enabled, active
 * account, a membership on THIS company whose role is in `WRITE_ROLES`, and the
 * company-scoped `business_work_email_claims` row that is what Business
 * standing means after submission. That is what keeps Viewer read-only here
 * without a second role list to drift.
 *
 * Nothing in this slice writes through it. It exists so the checkout slice
 * cannot be written without it, and so the property it guarantees is provable
 * now: the tests run real writes through it and prove a demotion, a disabling,
 * a withdrawn claim, a revoked approval or an un-accepted application landing in
 * the gap leaves the guarded write with nothing to affect.
 */
export const COMPANY_MAY_START_PAYMENT=`(${COMPANY_MAY_WRITE_BRAND} AND ${PAYMENT_STEP_UNLOCKED})`;

export const companyMayStartPaymentBindings=(accountId:string,companyId:string):string[]=>
  [...companyMayWriteBrandBindings(accountId,companyId),...paymentStepUnlockedBindings(companyId)];

/** Why the payment step is shut for a company, in the order a person can act on. */
export type PaymentStepBlocker=
  |"application_missing"
  |"application_not_accepted"
  |"company_not_verified"
  |"participant_missing"
  |"participant_not_business"
  |"participant_not_active";

/**
 * What is still missing on OUR side, stated even when the company's own unlock
 * is satisfied.
 *
 * Since P0.5's checkout exists (lib/business/checkout.ts) the two original gaps
 * are closed and replaced by what is still true:
 *
 *   `live_payments_not_enabled` - only test payments are taken: live
 *     credentials and live provider events are refused in code, and enabling
 *     them is the founder's decision once the final terms are published;
 *   `payment_terms_draft` - the payment terms a company accepts are recorded
 *     per order, but they are a draft for legal review
 *     (lib/business/payment-terms.ts).
 *
 * And one that depends on the deployment: `provider_not_configured` - the
 * provider's test credentials are not set here, so no checkout can open.
 *
 * The history below is what the first two gaps said while they were true.
 *
 * Neither of these is a fact about the applicant, and neither may be quietly
 * dropped when it stops being true - each is removed by the slice that actually
 * closes it:
 *
 *   `checkout_not_implemented` - P0.5 owns the provider adapter, the
 *     server-side checkout creation, the webhook that is the confirmation source
 *     of truth and the support-ledger posting. None of it exists, so there is no
 *     control here that would take money, and the screen says so instead of
 *     offering a button that cannot work.
 *   `payment_terms_not_recorded` - `applications.terms_version` now records
 *     `BUSINESS_PARTICIPATION_TERMS_VERSION`, the Business participation terms
 *     the applicant explicitly accepted at submission. Those terms say in so
 *     many words that they are NOT payment terms: no payment is taken by
 *     submitting, and a price plus separate payment, refund and cancellation
 *     terms must be shown and accepted before anything is charged. Those
 *     separate terms do not exist - the refund/cancellation page is still an
 *     open P0.11 founder/legal item - so this gap is exactly as true as it was,
 *     and charging a company now would still be taking money under terms nobody
 *     wrote. It is named here rather than discovered at checkout.
 */
export type PaymentPlatformGap="provider_not_configured"|"live_payments_not_enabled"|"payment_terms_draft";

/**
 * The gaps for this deployment, each removed only by the fact that closes it
 * (2026-10-19, live checkout): the provider's credentials, real money - a live
 * deployment whose provider is configured - and final payment terms. A test
 * deployment always says live payments are not enabled, because it is true.
 */
export const platformGapsFor=(providerConfigured:boolean,mode:CheckoutMode="test",
  termsFinal:boolean=BUSINESS_PAYMENT_TERMS_FINAL):readonly PaymentPlatformGap[]=>[
  ...(providerConfigured?[]:["provider_not_configured" as const]),
  ...(mode==="live"&&providerConfigured?[]:["live_payments_not_enabled" as const]),
  ...(termsFinal?[]:["payment_terms_draft" as const]),
];

/**
 * Whether a checkout exists at all: true since P0.5's test-mode checkout, flipped
 * together with removing the `checkout_not_implemented` gap. Whether one can
 * open HERE also needs the provider's credentials - see `readiness`.
 */
export const PAYMENT_CHECKOUT_AVAILABLE=true;

export type PaymentStepView={
  companyId:string;
  /** Server-derived: this company's approval really does open the payment step. */
  unlocked:boolean;
  /** Empty exactly when `unlocked` is true. */
  blockers:PaymentStepBlocker[];
  /** The viewer's persisted membership role on this company. */
  role:Role;
  /**
   * Whether THIS member's role could start a payment once one exists. Owner and
   * admin yes, viewer no - the canonical `WRITE_ROLES` boundary, not a second
   * copy of it. It is about the person, not about the company, which is why it
   * is separate from `unlocked`.
   */
  roleMayPay:boolean;
  /** A checkout exists and this deployment can open one (the provider is configured). */
  checkoutAvailable:boolean;
  /** What is still missing on our side, shown even when `unlocked` is true. */
  platformGaps:readonly PaymentPlatformGap[];
};

export type PaymentStepResult=
  |{status:"ok";value:PaymentStepView}
  |{status:"rejected";reason:"forbidden"|"invalid_request"};

const identifierLike=(value:unknown):value is string=>
  typeof value==="string"&&value.length>0&&value.length<=100&&/^[A-Za-z0-9_-]+$/.test(value);

type UnlockFacts={
  applicationState:string|null;
  companyVerification:string|null;
  participantType:string|null;
  participantLifecycle:string|null;
  participantVerification:string|null;
  participantModeration:string|null;
  unlocked:number|null;
};

/**
 * Every fact the predicate rests on, plus the predicate's own answer, read in
 * one statement so the explanation and the decision describe the same instant.
 *
 * The predicate's placeholders come first because SQLite numbers anonymous
 * parameters in the order they appear in the text, and it appears in the select
 * list before the `WHERE c.id=?` below.
 */
const UNLOCK_FACTS=`SELECT
  (${PAYMENT_STEP_UNLOCKED}) AS unlocked,
  app.state AS applicationState,
  c.verification AS companyVerification,
  p.type AS participantType,
  p.lifecycle_state AS participantLifecycle,
  p.verification_state AS participantVerification,
  p.moderation_state AS participantModeration
  FROM companies c
  LEFT JOIN applications app ON app.company_id=c.id
  LEFT JOIN business_participants bp ON bp.company_id=c.id
  LEFT JOIN participants p ON p.id=bp.participant_id
  WHERE c.id=?`;

/**
 * The human-readable reasons, derived from the same row the predicate was
 * evaluated against.
 *
 * Exported so the state matrix can be walked against the predicate directly.
 * This is an EXPLANATION of the predicate, never the authority for it - the
 * service takes the SQL answer and only ever narrows it with this.
 */
export function paymentStepBlockers(facts:{
  applicationState:string|null;companyVerification:string|null;
  participantType:string|null;participantLifecycle:string|null;
  participantVerification:string|null;participantModeration:string|null;
}):PaymentStepBlocker[] {
  const blockers:PaymentStepBlocker[]=[];
  if(facts.applicationState===null)blockers.push("application_missing");
  else if(facts.applicationState!=="accepted")blockers.push("application_not_accepted");
  if(facts.companyVerification!=="verified")blockers.push("company_not_verified");
  if(facts.participantType===null)blockers.push("participant_missing");
  else if(facts.participantType!=="business")blockers.push("participant_not_business");
  else if(facts.participantLifecycle!=="active"||facts.participantVerification!=="verified"
    ||facts.participantModeration!=="clear")blockers.push("participant_not_active");
  return blockers;
}

export class BusinessPaymentStepService {
  readonly #db:Database;

  constructor(db:Database) { this.#db=db; }

  /**
   * What the company's own screen shows about the payment step.
   *
   * A READ, and only a read: nothing here writes, so nothing here can create an
   * order, a support record, rank credit, a Founding Ten entry, a provider event
   * or an audit row. It is also the read path of the reviewed company gate, so a
   * viewer-role member may see it and a non-member cannot.
   *
   * Refusal is uniform. A company this account has nothing to do with, a company
   * that does not exist and a malformed identifier are all `forbidden`, so this
   * cannot be used to discover which companies have been approved.
   *
   * Authorization is server-side throughout: `accountId` is resolved by the
   * reviewed P0.2 session boundary before this is called, and the membership,
   * the role and the company-scoped work-email claim are all read from the
   * database. Nothing the browser sends is trusted for identity or for standing;
   * `companyId` is only ever a lookup key that must pass the same gate.
   */
  async readiness(accountId:string,companyId:unknown,providerConfigured=false,mode:CheckoutMode="test"):Promise<PaymentStepResult> {
    if(!identifierLike(companyId))return {status:"rejected",reason:"invalid_request"};
    const identity=await this.#db.prepare(`SELECT id AS accountId,
      work_email_verified_at AS workEmailVerifiedAt,disabled_at AS disabledAt,
      lifecycle_state AS lifecycleState FROM accounts WHERE id=?`)
      .bind(accountId).first<Identity&{lifecycleState:string}>();
    // `authorizeCompany` refuses a disabled account on its own. The lifecycle
    // state is checked here as well so this read fails closed on exactly the
    // same account facts `COMPANY_MAY_WRITE_BRAND` requires of a write, rather
    // than showing an unlocked step to somebody whose account a later checkout
    // would refuse.
    if(!identity||identity.lifecycleState!=="active")return {status:"rejected",reason:"forbidden"};
    const membership=await this.#db.prepare(`SELECT company_id AS companyId,account_id AS accountId,role
      FROM memberships WHERE account_id=? AND company_id=?`)
      .bind(accountId,companyId).first<{companyId:string;accountId:string;role:Role}>();
    const claim=await this.#db.prepare(`SELECT company_id AS companyId,account_id AS accountId,
      verified_at AS verifiedAt FROM business_work_email_claims WHERE account_id=? AND company_id=?`)
      .bind(accountId,companyId).first<CompanyWorkEmailClaim>();
    // The read path of the canonical gate: membership for THIS company, an
    // enabled account, and the company-scoped claim. `write` is false because
    // reading whether the step is open is not a write - the role is reported
    // separately, through `roleMayPay`.
    try { authorizeCompany(identity,membership,companyId,false,claim); }
    catch { return {status:"rejected",reason:"forbidden"}; }
    const role=membership!.role;

    const facts=await this.#db.prepare(UNLOCK_FACTS)
      .bind(...paymentStepUnlockedBindings(companyId),companyId).first<UnlockFacts>();
    // Authorization already proved the company exists; a missing row here would
    // mean it disappeared underneath this request, which is a refusal, not an
    // unlocked step.
    if(!facts)return {status:"rejected",reason:"forbidden"};
    const blockers=paymentStepBlockers(facts);
    // The SQL predicate is the authority, and the reasons can only narrow it.
    // If the two ever disagreed the step would be shut, never opened.
    const unlocked=facts.unlocked===1&&blockers.length===0;
    return {status:"ok",value:{
      companyId,unlocked,
      // A blocker list alongside an unlocked step would be a contradiction on
      // screen; `unlocked` above already refuses that combination.
      blockers:unlocked?[]:blockers,
      role,roleMayPay:canWriteAsRole(role),
      checkoutAvailable:PAYMENT_CHECKOUT_AVAILABLE&&providerConfigured,
      platformGaps:platformGapsFor(providerConfigured,mode),
    }};
  }
}

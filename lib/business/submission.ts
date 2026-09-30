import type { Database, Statement } from "../preseason/repository.ts";
import { companyApplicationSchema, type CompanyApplication } from "../preseason/company-workflow.ts";
import { companySlugFrom, transitionApplication } from "../preseason/authorization.ts";
import { BusinessOnboardingService, type BusinessDraftView } from "./onboarding.ts";
import { BUSINESS_PARTICIPATION_TERMS_VERSION } from "./participation-terms.ts";
import {
  analyzeBusinessPublicContent, CONTENT_SAFETY_POLICY_VERSION,
  type BusinessPublicContentSafety, type ContentSafetyReason,
} from "../moderation/content-safety.ts";

/**
 * Submission: the one moment a Business application stops being a form and
 * becomes a real claimed business.
 *
 * `BusinessSubmissionService.submit` is the ONLY thing this module exports, and
 * the only operation it exposes. That is the point of the module, not a
 * convention inside it. The statements below build a company, its canonical
 * participant, an owner membership and the company-scoped work-email claim that
 * company authorization is decided on - the most privileged write in the
 * product - and they used to be public builders on the shared CompanyWorkFlow
 * for a caller to compose. The invariants lived in the composition, so a second
 * caller composing them differently could create all of that while skipping the
 * compare-and-swap, the attested draft, the disclosure record and the mark on
 * the draft, and could advance an application to `submitted` on its own. They
 * are module-private here instead: not exported, so no other module can reach
 * them at all.
 *
 * Everything is written in ONE transaction. There is no ordering of these rows
 * that is safe to leave half-done: a company without its claim is a company
 * nobody can prove they own, and a draft that materialised without being marked
 * would materialise a second company on the next attempt.
 *
 * Nothing about the business is taken from the caller. The company's legal name,
 * registration number, public name, domain, country, sector and summary are
 * SELECTed out of the attested draft row inside that transaction, so the company
 * that is created cannot say anything other than what was attested to; the
 * participant mirrors the company row; the claim is copied from the same draft's
 * proved mailbox; and the attestation timestamp on the application is the
 * draft's own. The caller supplies identifiers, the derived public slug and the
 * clock, and nothing else.
 *
 * The draft state the request was authorised against is re-checked INSIDE that
 * transaction, against the exact revision and claim generation this request
 * read. A request built on a draft that has since changed writes nothing at all.
 *
 * Nothing here decides anything commercial. The application lands in
 * `submitted`, which is a request for review; verification, ranking eligibility
 * and any payment step remain exactly where they already are.
 *
 * Acceptance of the Business participation terms is required for every
 * submission and every resubmission, and it is EVIDENCE rather than a flag the
 * browser sets. What the request carries is checked first and fails closed -
 * missing, false, malformed or a version that is not the current one are all
 * refusals that write nothing. What is then recorded is written by the database
 * itself, inside the winning transaction, from the winning row: the version, the
 * time, the application, the application revision and the authenticated account
 * the session resolved to. A losing, stale or replayed attempt records no
 * acceptance for the same reason it creates no company - every statement hangs
 * off the one row that only the winner could have written.
 */

export type SubmitRejection=
  |"no_draft"|"incomplete"|"attestation_required"|"work_email_unverified"
  |"revision_conflict"|"account_unavailable"|"domain_already_claimed"|"display_name_unavailable"
  |"terms_acceptance_required"|"terms_version_stale"|"content_blocked";

/**
 * What the request says about the participation terms.
 *
 * Deliberately `unknown`: this arrives from a JSON body, and the point of the
 * two checks in `submit` is that anything other than exactly `true` and exactly
 * the current version string is refused. Typing it as `boolean`/`string` here
 * would move that decision to a cast somewhere upstream.
 */
export type TermsAcceptance={accepted:unknown;version:unknown};

export type SubmitBusinessResult=
  |{status:"submitted";companyId:string;applicationId:string;draft:BusinessDraftView}
  |{status:"resubmitted";companyId:string;draft:BusinessDraftView}
  |{status:"already_submitted";companyId:string;draft:BusinessDraftView}
  |{status:"rejected";reason:"content_blocked";reasons:ContentSafetyReason[]}
  |{status:"rejected";reason:Exclude<SubmitRejection,"content_blocked">};

type Ids={companyId:string;applicationId:string};

/**
 * "This account holds the exact attested, proved, unspent draft this request
 * read." Every column the company is created from comes from the same row, so
 * the condition and the content cannot disagree.
 *
 * The NOT NULL tests are completeness: a draft missing any required detail
 * cannot satisfy them, so an incomplete application cannot become a company even
 * if something skipped the service's own check.
 */
const DRAFT_IS_READY=`d.id=? AND d.account_id=? AND d.revision=? AND d.claim_generation_id=?
    AND d.attested_at IS NOT NULL AND d.attestation_version IS NOT NULL
    AND d.work_email_state='verified'
    AND d.work_email IS NOT NULL AND d.work_email_verified_at IS NOT NULL
    AND d.legal_name IS NOT NULL AND d.registration_number IS NOT NULL
    AND d.display_name IS NOT NULL AND d.domain IS NOT NULL
    AND d.country IS NOT NULL AND d.sector IS NOT NULL
    AND a.disabled_at IS NULL`;

const PROVED_DRAFT=`FROM business_application_drafts d
  JOIN accounts a ON a.id=d.account_id
  WHERE ${DRAFT_IS_READY} AND d.submitted_at IS NULL`;

/**
 * The same conditions again for a draft that has already become a company and is
 * being resubmitted after a change request. It is the mirror image of the first:
 * the draft must be marked as THIS company rather than unmarked.
 */
const REOPENED_DRAFT=`EXISTS (SELECT 1 FROM business_application_drafts d
  JOIN accounts a ON a.id=d.account_id
  WHERE ${DRAFT_IS_READY} AND d.company_id=?)`;

const provedBindings=(accountId:string,draft:BusinessDraftView)=>
  [draft.id,accountId,draft.revision,draft.claimGenerationId];

/**
 * The version about to be recorded has to be storable at all.
 *
 * Both `applications.terms_version` and `application_terms_acceptances.
 * terms_version` hold it, and the acceptance row CHECKs it, so an empty or
 * oversized constant would otherwise surface as a constraint failure at the last
 * statement of the transaction rather than as what it is. There is no sensible
 * partial outcome here: an acceptance that cannot be recorded is a submission
 * that must not happen, so this throws rather than returning a refusal.
 */
function requireRecordableTermsVersion():void {
  const version:string=BUSINESS_PARTICIPATION_TERMS_VERSION;
  if(typeof version!=="string"||version.trim()===""||version.length>100)
    throw new Error("Participation terms version is not recordable");
}

/**
 * The durable evidence that this round's terms were accepted, plus its audit
 * event.
 *
 * Both hang off the ONE application row the winning mutation wrote, named by a
 * mutation id nothing else can produce, so they land exactly when the
 * submission does and never otherwise. Neither takes anything from the caller
 * except the authenticated account and the clock: the application, the company,
 * the round's revision and the version are SELECTed out of the winning row
 * itself, so the acceptance cannot record a version, a round or a company other
 * than the one that was actually submitted.
 *
 * The row is append-only - one per round, which
 * `terms_acceptances_round` enforces - so a resubmission is evidenced
 * separately rather than overwriting what was accepted the first time.
 *
 * The audit id is derived from the same mutation id, which makes it idempotent
 * for free: a replay cannot reach this at all, and if it somehow did, the
 * primary keys are the ones already written. Neither row carries a secret.
 */
function acceptanceStatements(db:Database,mutationId:string,
  winner:{where:string;bindings:unknown[]},now:number):Statement[] {
  const won=`FROM applications a WHERE ${winner.where}`;
  return [
    db.prepare(`INSERT INTO application_terms_acceptances(id,application_id,company_id,account_id,
      terms_version,application_revision,accepted_at,mutation_id)
      SELECT ?,a.id,a.company_id,a.applicant_id,a.terms_version,a.revision,?,a.mutation_id ${won}`)
      .bind(`terms-acceptance:${mutationId}`,now,...winner.bindings),
    db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      SELECT ?,a.applicant_id,'application.terms_accepted',a.id,?,? ${won}`)
      .bind(`terms-accepted:${mutationId}`,
        JSON.stringify({termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION}),now,...winner.bindings),
  ];
}

/**
 * Every row a submission writes, in order, as one composable batch.
 *
 * The company row is the winner marker for the whole set: its id is freshly
 * random per attempt, so nothing but this attempt can create it, the entire
 * precondition hangs off that ONE insert, and every later statement is
 * conditional on the row existing. A losing, stale or replayed attempt therefore
 * writes nothing anywhere rather than half-materialising a business. The caller
 * learns it lost from that insert returning no row.
 *
 * The company insert has to come first because
 * `business_application_drafts.company_id` is a real foreign key, so the mark on
 * the draft cannot itself be the gate.
 */
function submissionStatements(db:Database,accountId:string,draft:BusinessDraftView,
  slug:string,ids:Ids,now:number,safety:BusinessPublicContentSafety):Statement[] {
  // The state machine stays the single authority on whether this transition is
  // legal at all, and on the attestation it requires.
  transitionApplication("draft","submitted","company",draft.attestedAt!==null);
  requireRecordableTermsVersion();
  const proved=provedBindings(accountId,draft);
  const won="FROM companies c WHERE c.id=?";
  // Deterministic, so a replay cannot produce a second audit row for the same
  // application.
  const mutationId=`application-submitted:${ids.applicationId}`;
  const moderationState=safety.decision==="manual_review"?"review":"clear";
  return [
    db.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,website,created_at)
      SELECT ?,?,d.display_name,d.legal_name,d.registration_number,d.domain,d.country,d.sector,COALESCE(d.summary,''),d.website,?
      ${PROVED_DRAFT} RETURNING id`)
      .bind(ids.companyId,slug,now,...proved),
    // The participant mirrors the company row that was just created, so the
    // canonical identity and the company can never describe different things.
    db.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at)
      SELECT c.id,'business',c.slug,c.name,c.country,c.sector,'draft','private','pending',?,0,?,? ${won}`)
      .bind(moderationState,now,now,ids.companyId),
    db.prepare(`INSERT INTO business_participants(participant_id,company_id) SELECT c.id,c.id ${won}`)
      .bind(ids.companyId),
    db.prepare(`INSERT INTO memberships(company_id,account_id,role,created_at) SELECT c.id,?,'owner',? ${won}`)
      .bind(accountId,now,ids.companyId),
    // Business standing, scoped to this company and this account, copied from the
    // proof itself and joined back to the company's own domain. Written with the
    // company rather than after it: the account-level timestamp is a draft-time
    // fact that a later claim change clears, and an owner must not lose the
    // company they proved because they started claiming another one.
    db.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
      SELECT c.id,d.account_id,d.domain,d.work_email,d.work_email_verified_at,?
      FROM companies c JOIN business_application_drafts d ON d.id=?
      WHERE c.id=? AND d.domain=c.domain AND d.work_email_state='verified'
        AND d.work_email IS NOT NULL AND d.work_email_verified_at IS NOT NULL`)
      .bind(now,draft.id,ids.companyId),
    db.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,updated_at)
      SELECT ?,c.id,?,'draft',? ${won}`)
      .bind(ids.applicationId,accountId,now,ids.companyId),
    db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      SELECT ?,?,'application.created',?,'{}',? ${won}`)
      .bind(`application-created:${ids.applicationId}`,accountId,ids.applicationId,now,ids.companyId),
    // The application is never observable in `draft`. The resumable form is the
    // pre-submission state and it lives in `business_application_drafts`; an
    // application row left in `draft` would be a second, invisible draft that no
    // screen in this phase can move. The attestation recorded on it is the
    // draft's own timestamp, not a value passed in.
    db.prepare(`UPDATE applications SET state='submitted',revision=revision+1,mutation_id=?,updated_at=?,
      attested_at=(SELECT attested_at FROM business_application_drafts WHERE id=?),terms_version=?
      WHERE id=? AND state='draft' AND EXISTS (SELECT 1 FROM companies WHERE id=?)`)
      .bind(mutationId,now,draft.id,BUSINESS_PARTICIPATION_TERMS_VERSION,ids.applicationId,ids.companyId),
    db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      SELECT ?,?,'application.transition',?,?,? WHERE EXISTS (SELECT 1 FROM applications WHERE id=? AND mutation_id=?)`)
      .bind(mutationId,accountId,ids.applicationId,
        JSON.stringify({from:"draft",to:"submitted",notes:null,checks:null}),now,ids.applicationId,mutationId),
    ...acceptanceStatements(db,mutationId,
      {where:"a.id=? AND a.mutation_id=?",bindings:[ids.applicationId,mutationId]},now),
    ...(safety.decision==="manual_review"?[
      db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'participant.content_safety_flagged',c.id,?,? ${won}`)
        .bind(`content-safety:${ids.applicationId}`,accountId,JSON.stringify({
          policyVersion:CONTENT_SAFETY_POLICY_VERSION,decision:safety.decision,
          reasons:safety.reasons,findings:safety.findings.map(({surface,reason})=>({surface,reason})),
        }),now,ids.companyId),
    ]:[]),
    // Conditional on the company this attempt created, and on nothing else. The
    // precondition above already pinned the revision, and no other writer can
    // reach the draft inside this transaction, so within it this mark lands
    // exactly when the company was created - which is what makes "materialised
    // but not marked", and therefore a duplicate company, unreachable.
    db.prepare(`UPDATE business_application_drafts
      SET submitted_at=?,company_id=?,revision=revision+1,updated_at=?
      WHERE id=? AND submitted_at IS NULL AND EXISTS (SELECT 1 FROM companies WHERE id=?)
      RETURNING id`)
      .bind(now,ids.companyId,now,draft.id,ids.companyId),
  ];
}

/**
 * Everything a RESUBMISSION writes, after a reviewer sent the application back.
 *
 * No company is created here - it already exists, and creating a second one is
 * exactly what must not happen. The company is UPDATED from the draft the
 * applicant has just corrected, and the application goes
 * `changes_requested -> submitted` again.
 *
 * The application UPDATE is the winner marker: a fresh random mutation id only
 * the winning update writes, with the whole precondition - the exact draft
 * revision and claim generation, the exact application revision, the state it
 * claims to be leaving, attested, proved, complete, account enabled - hanging
 * off it. Every later statement is conditional on that mutation id, so a losing,
 * stale or replayed attempt changes nothing: not the company, not the
 * participant, not the change request.
 *
 * The domain is deliberately absent from the update. It cannot change on a
 * reopened draft - the claim on the board was proved against it - and leaving it
 * out of the statement is one more place where that is true rather than merely
 * checked.
 */
function resubmissionStatements(db:Database,accountId:string,draft:BusinessDraftView,
  slug:string,companyId:string,applicationRevision:number,now:number,
  safety:BusinessPublicContentSafety):Statement[] {
  transitionApplication("changes_requested","submitted","company",draft.attestedAt!==null);
  requireRecordableTermsVersion();
  const proved=[...provedBindings(accountId,draft),companyId];
  const mutationId=crypto.randomUUID();
  const moderationState=safety.decision==="manual_review"?"review":"clear";
  const won="EXISTS (SELECT 1 FROM applications WHERE company_id=? AND mutation_id=?)";
  const wonBindings=[companyId,mutationId];
  const fromDraft=(column:string)=>`(SELECT ${column} FROM business_application_drafts WHERE id=?)`;
  return [
    db.prepare(`UPDATE applications SET state='submitted',revision=revision+1,mutation_id=?,updated_at=?,
      attested_at=${fromDraft("attested_at")},terms_version=?
      WHERE company_id=? AND revision=? AND applicant_id=? AND state='changes_requested'
        AND ${REOPENED_DRAFT}
      RETURNING id`)
      .bind(mutationId,now,draft.id,BUSINESS_PARTICIPATION_TERMS_VERSION,
        companyId,applicationRevision,accountId,...proved),
    db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      SELECT ?,?,'application.transition',id,?,? FROM applications
      WHERE company_id=? AND mutation_id=?`)
      .bind(mutationId,accountId,
        JSON.stringify({from:"changes_requested",to:"submitted",notes:null,checks:null}),now,...wonBindings),
    ...acceptanceStatements(db,mutationId,
      {where:"a.company_id=? AND a.mutation_id=?",bindings:wonBindings},now),
    // The corrected company details, taken from the draft rather than from
    // anything the caller passed, exactly as at first submission.
    db.prepare(`UPDATE companies SET slug=?,name=${fromDraft("display_name")},
      legal_name=${fromDraft("legal_name")},registration_number=${fromDraft("registration_number")},
      country=${fromDraft("country")},sector=${fromDraft("sector")},
      summary=${fromDraft("COALESCE(summary,'')")},website=${fromDraft("website")}
      WHERE id=? AND ${won}`)
      .bind(slug,draft.id,draft.id,draft.id,draft.id,draft.id,draft.id,draft.id,companyId,...wonBindings),
    // ...and the participant mirrors the company it belongs to, as before.
    db.prepare(`UPDATE participants SET slug=(SELECT slug FROM companies WHERE id=?),
      display_name=(SELECT name FROM companies WHERE id=?),
      country=(SELECT country FROM companies WHERE id=?),
      category=(SELECT sector FROM companies WHERE id=?),
      moderation_state=CASE WHEN moderation_state='blocked' THEN 'blocked'
        WHEN ?='review' THEN 'review' ELSE moderation_state END,updated_at=?
      WHERE id=(SELECT participant_id FROM business_participants WHERE company_id=?) AND ${won}`)
      .bind(companyId,companyId,companyId,companyId,moderationState,now,companyId,...wonBindings),
    // The round is closed by the resubmission that answers it, so the applicant
    // is not left looking at notes they have already acted on.
    ...(safety.decision==="manual_review"?[
      db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?, 'participant.content_safety_flagged', ?, ?, ? WHERE ${won}`)
        .bind(`content-safety:${mutationId}`,accountId,companyId,JSON.stringify({
          policyVersion:CONTENT_SAFETY_POLICY_VERSION,decision:safety.decision,
          reasons:safety.reasons,findings:safety.findings.map(({surface,reason})=>({surface,reason})),
        }),now,...wonBindings),
    ]:[]),
    db.prepare(`UPDATE application_change_requests SET resolved_at=?,resolved_revision=?
      WHERE application_id=(SELECT id FROM applications WHERE company_id=?)
        AND resolved_at IS NULL AND ${won}`)
      .bind(now,applicationRevision+1,companyId,...wonBindings),
  ];
}

export class BusinessSubmissionService {
  readonly #db:Database;
  readonly #onboarding:BusinessOnboardingService;
  constructor(db:Database) {
    this.#db=db;
    this.#onboarding=new BusinessOnboardingService(db);
  }

  /**
   * Submitting an application for review - the first time, or again after a
   * reviewer sent it back.
   *
   * One entry point on purpose. Both are the same act from the applicant's side
   * and the same invariants apply to each: what results says exactly what the
   * attested draft says, and it is written in one transaction or not at all.
   * Which of the two it is, is a fact about the durable state rather than
   * something the caller selects, so there is no second privileged path to keep
   * honest.
   *
   * A completed, non-editable submission is answered first. That preserves the
   * idempotency contract even if the current terms change after the winning
   * request: replaying that request is still the same completed submission and
   * must not demand a new acceptance for an operation that will not happen.
   *
   * Every request that can actually submit or resubmit then answers the terms,
   * before any write, and they fail closed in both directions:
   * anything other than exactly `true` is "you have not accepted these terms",
   * and anything other than exactly the current version - absent, the wrong
   * type, a made-up string, or a version that WAS current when this page loaded
   * - is "the terms changed, read them again". The two are reported separately
   * because the remedy differs, and neither can be satisfied by a stale page:
   * the constant this compares against is the same one the page and the policy
   * document render from, so changing the wording invalidates every form that
   * is already open.
   */
  async submit(accountId:string,expectedRevision:number|null,
    acceptance:TermsAcceptance,now:number):Promise<SubmitBusinessResult> {
    const draft=await this.#onboarding.read(accountId);
    if(!draft)return {status:"rejected",reason:"no_draft"};
    // Submitting twice is the same submission, not a second company. A person
    // whose confirmation was lost - a dropped response, a reloaded tab, a phone
    // that went to sleep - presses the button again and is told what already
    // happened, rather than being refused or given a duplicate. A reopened
    // application is the one case where an already submitted draft may be
    // submitted again, and `editable` is what says so.
    if(draft.submitted&&draft.companyId!==null&&!draft.editable)
      return {status:"already_submitted",companyId:draft.companyId,draft};
    if(acceptance?.accepted!==true)return {status:"rejected",reason:"terms_acceptance_required"};
    if(acceptance.version!==BUSINESS_PARTICIPATION_TERMS_VERSION)
      return {status:"rejected",reason:"terms_version_stale"};
    if(expectedRevision!==null&&draft.revision!==expectedRevision)
      return {status:"rejected",reason:"revision_conflict"};

    // The three conditions the master plan puts on a real claimed business, each
    // reported separately because the remedy for each is different. The
    // transaction re-checks all of them; these exist to say WHICH one failed.
    if(draft.missingFields.length>0)return {status:"rejected",reason:"incomplete"};
    if(draft.attestedAt===null)return {status:"rejected",reason:"attestation_required"};
    if(draft.workEmailState!=="verified"||draft.workEmailVerifiedAt===null||draft.workEmail===null)
      return {status:"rejected",reason:"work_email_unverified"};

    // Re-check public content at the trust boundary even if the draft was saved
    // before this policy existed. High-confidence blocks never materialise.
    // Review findings are allowed into the ordinary human review flow, but the
    // participant starts in moderation_state='review'.
    const contentSafety=analyzeBusinessPublicContent({
      displayName:draft.displayName,summary:draft.summary,
    });
    if(contentSafety.decision==="block")
      return {status:"rejected",reason:"content_blocked",reasons:contentSafety.reasons};

    const data=this.#companyDataFor(draft);
    if(data===null)return {status:"rejected",reason:"display_name_unavailable"};

    return draft.submitted
      ?this.#resubmit(accountId,draft,data,now,contentSafety)
      :this.#materialise(accountId,draft,data,now,contentSafety);
  }

  /** First submission: the draft becomes a company. */
  async #materialise(accountId:string,draft:BusinessDraftView,data:CompanyApplication,
    now:number,safety:BusinessPublicContentSafety):Promise<SubmitBusinessResult> {
    const ids:Ids={companyId:crypto.randomUUID(),applicationId:crypto.randomUUID()};
    let results;
    try { results=await this.#db.batch<{id:string}>(
      submissionStatements(this.#db,accountId,draft,data.slug,ids,now,safety)); }
    catch(error) { return this.#explainConstraintFailure(data,error,null); }

    // The company insert carries the whole precondition, so its result is the
    // verdict on whether this request was the one that submitted.
    if((results[0]?.results.length??0)!==1)return this.#explainLoss(accountId);
    if((results.at(-1)?.results.length??0)!==1)
      // Unreachable: the mark is conditional on the company row this same
      // transaction created. Loud rather than silent, because the alternative
      // reading of this state is a company whose draft would create another one.
      throw new Error("Submission materialised a company without marking its draft");

    const updated=await this.#onboarding.read(accountId);
    if(!updated)return {status:"rejected",reason:"account_unavailable"};
    return {status:"submitted",companyId:ids.companyId,applicationId:ids.applicationId,draft:updated};
  }

  /**
   * Resubmission after a change request: the existing company is corrected.
   *
   * Revision-safe on BOTH sides. The applicant's own `expectedRevision` pins the
   * draft, and the application revision this request read is pinned too, so a
   * reviewer who moves the application between the read and the write - accepts
   * it, rejects it, asks for something else - makes this write nothing rather
   * than resubmitting past their decision.
   */
  async #resubmit(accountId:string,draft:BusinessDraftView,data:CompanyApplication,
    now:number,safety:BusinessPublicContentSafety):Promise<SubmitBusinessResult> {
    if(draft.companyId===null||draft.applicationRevision===null
      ||draft.applicationState!=="changes_requested")
      return {status:"rejected",reason:"revision_conflict"};
    let results;
    try { results=await this.#db.batch<{id:string}>(resubmissionStatements(
      this.#db,accountId,draft,data.slug,draft.companyId,draft.applicationRevision,now,safety)); }
    // The company being corrected necessarily already holds its own domain and
    // slug, so the collision checks have to exclude it or every failure would be
    // reported as "that domain is taken" - by this application, from itself.
    catch(error) { return this.#explainConstraintFailure(data,error,draft.companyId); }
    if((results[0]?.results.length??0)!==1)return this.#explainLoss(accountId);
    const updated=await this.#onboarding.read(accountId);
    if(!updated)return {status:"rejected",reason:"account_unavailable"};
    return {status:"resubmitted",companyId:draft.companyId,draft:updated};
  }

  /**
   * The draft as `companyApplicationSchema` describes it.
   *
   * This is validation and the derived public identifier, NOT the source of what
   * gets stored: the insert reads its values from the draft row itself. The
   * public identifier is derived from the display name rather than asked for, so
   * nobody has to invent a URL during onboarding. Returns null when the display
   * name yields no usable identifier at all - a name written entirely in a script
   * this transliteration does not reduce to ASCII - which is a refusal with an
   * explanation, not a company published under a generated string.
   */
  #companyDataFor(draft:BusinessDraftView):CompanyApplication|null {
    try {
      const slug=companySlugFrom(draft.displayName??"");
      const parsed=companyApplicationSchema.safeParse({
        name:draft.displayName,legalName:draft.legalName,registrationNumber:draft.registrationNumber,
        domain:draft.domain,country:draft.country,sector:draft.sector,summary:draft.summary??"",slug,
      });
      return parsed.success?parsed.data:null;
    } catch { return null; }
  }

  /** Why a guarded submission wrote nothing. */
  async #explainLoss(accountId:string):Promise<SubmitBusinessResult> {
    const enabled=await this.#db.prepare("SELECT 1 AS found FROM accounts WHERE id=? AND disabled_at IS NULL")
      .bind(accountId).first();
    if(!enabled)return {status:"rejected",reason:"account_unavailable"};
    const current=await this.#onboarding.read(accountId);
    if(!current)return {status:"rejected",reason:"no_draft"};
    if(current.submitted&&current.companyId!==null&&!current.editable)
      return {status:"already_submitted",companyId:current.companyId,draft:current};
    return {status:"rejected",reason:"revision_conflict"};
  }

  /**
   * A domain or a public identifier that ANOTHER company already holds is a real
   * answer, not a server error: the whole transaction rolled back and nothing
   * changed. Anything this cannot account for is rethrown, because reporting an
   * unknown failure as an ordinary refusal would hide it.
   *
   * `companyId` is the company being corrected on a resubmission, and null on a
   * first submission. It has to be excluded from both checks: a company already
   * owns its own domain and its own slug, so without that exclusion every
   * resubmission failure - a display name colliding with somebody else's, say -
   * came back as `domain_already_claimed`, which is both wrong and unactionable.
   */
  async #explainConstraintFailure(data:CompanyApplication,error:unknown,
    companyId:string|null):Promise<SubmitBusinessResult> {
    const other=companyId??"";
    if(await this.#db.prepare("SELECT 1 AS found FROM companies WHERE domain=? AND id<>?")
      .bind(data.domain,other).first())
      return {status:"rejected",reason:"domain_already_claimed"};
    if(await this.#db.prepare(`SELECT 1 AS found FROM companies WHERE slug=? AND id<>?
      UNION ALL SELECT 1 FROM participants WHERE slug=? AND id<>?`)
      .bind(data.slug,other,data.slug,other).first())
      return {status:"rejected",reason:"display_name_unavailable"};
    throw error;
  }
}

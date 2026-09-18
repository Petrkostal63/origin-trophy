import type { Database, Statement } from "../preseason/repository.ts";
import { CompanyWorkflow, companyApplicationSchema, type CompanyApplication } from "../preseason/company-workflow.ts";
import { companySlugFrom } from "../preseason/authorization.ts";
import {
  BusinessOnboardingService, SUBMISSION_DISCLOSURE_VERSION, type BusinessDraftView,
} from "./onboarding.ts";

/**
 * Submission: the one moment a Business application stops being a form and
 * becomes a real claimed business.
 *
 * Everything it writes is written in ONE transaction - the company, its
 * canonical participant, the Business link, the owner membership, the
 * application in `submitted`, the company-scoped work-email claim and the mark
 * on the draft that it has become that company. There is no ordering of these
 * that is safe to leave half-done: a company without its claim is a company
 * nobody can prove they own, and a draft that materialised without being marked
 * would materialise a second company on the next attempt.
 *
 * The draft state it was authorised against is re-checked INSIDE that
 * transaction, against the exact revision and claim generation this request
 * read. A request built on a draft that has since changed writes nothing at all
 * rather than creating a company from details the person has moved on from.
 *
 * Nothing here decides anything commercial. The application lands in
 * `submitted`, which is a request for review; verification, ranking eligibility
 * and any payment step remain exactly where they already are.
 */

export type SubmitRejection=
  |"no_draft"|"incomplete"|"attestation_required"|"work_email_unverified"
  |"revision_conflict"|"account_unavailable"|"domain_already_claimed"|"display_name_unavailable";

export type SubmitBusinessResult=
  |{status:"submitted";companyId:string;applicationId:string;draft:BusinessDraftView}
  |{status:"already_submitted";companyId:string;draft:BusinessDraftView}
  |{status:"rejected";reason:SubmitRejection};

export class BusinessSubmissionService {
  private readonly db:Database;
  private readonly onboarding:BusinessOnboardingService;
  private readonly companies:CompanyWorkflow;
  constructor(db:Database) {
    this.db=db;
    this.onboarding=new BusinessOnboardingService(db);
    this.companies=new CompanyWorkflow(db);
  }

  async submit(accountId:string,expectedRevision:number|null,now:number):Promise<SubmitBusinessResult> {
    const draft=await this.onboarding.read(accountId);
    if(!draft)return {status:"rejected",reason:"no_draft"};
    // Submitting twice is the same submission, not a second company. A person
    // whose confirmation was lost - a dropped response, a reloaded tab, a phone
    // that went to sleep - presses the button again and is told what already
    // happened, rather than being refused or given a duplicate.
    if(draft.submitted&&draft.companyId!==null)
      return {status:"already_submitted",companyId:draft.companyId,draft};
    if(expectedRevision!==null&&draft.revision!==expectedRevision)
      return {status:"rejected",reason:"revision_conflict"};

    // The three conditions the master plan puts on a real claimed business, each
    // reported separately because the remedy for each is different.
    if(draft.missingFields.length>0)return {status:"rejected",reason:"incomplete"};
    if(draft.attestedAt===null)return {status:"rejected",reason:"attestation_required"};
    if(draft.workEmailState!=="verified"||draft.workEmailVerifiedAt===null||draft.workEmail===null)
      return {status:"rejected",reason:"work_email_unverified"};

    const data=this.companyDataFor(draft);
    if(data===null)return {status:"rejected",reason:"display_name_unavailable"};

    const ids={companyId:crypto.randomUUID(),applicationId:crypto.randomUUID()};
    const statements:Statement[]=[
      // The proved mailbox is not passed in. Materialisation reads it out of the
      // same verified draft, inside the transaction, and refuses to create the
      // company at all if it is not there.
      ...this.companies.materialisationStatements(accountId,data,ids,now,
        this.guardFor(accountId,draft)),
      ...this.companies.submissionStatements(accountId,ids,
        {termsVersion:SUBMISSION_DISCLOSURE_VERSION,attestedAt:draft.attestedAt},now),
      // Conditional on the company this attempt created, and on nothing else.
      // The guard above already pinned the revision, and no other writer can
      // reach the draft inside this transaction, so within it this mark lands
      // exactly when the company was created - which is what makes "materialised
      // but not marked", and therefore a duplicate company, unreachable.
      this.db.prepare(`UPDATE business_application_drafts
        SET submitted_at=?,company_id=?,revision=revision+1,updated_at=?
        WHERE id=? AND submitted_at IS NULL AND EXISTS (SELECT 1 FROM companies WHERE id=?)
        RETURNING id`)
        .bind(now,ids.companyId,now,draft.id,ids.companyId),
    ];

    let results;
    try { results=await this.db.batch<{id:string}>(statements); }
    catch(error) { return this.explainConstraintFailure(data,error); }

    // The company INSERT carries the guard, so its result is the verdict on
    // whether this request was the one that submitted.
    if((results[0]?.results.length??0)!==1)return this.explainLoss(accountId);
    const marked=results.at(-1)?.results.length??0;
    if(marked!==1)
      // Unreachable: the mark is conditional on the company row this same
      // transaction created. Loud rather than silent, because the alternative
      // reading of this state is a company whose draft would create another one.
      throw new Error("Submission materialised a company without marking its draft");

    const updated=await this.onboarding.read(accountId);
    if(!updated)return {status:"rejected",reason:"account_unavailable"};
    return {status:"submitted",companyId:ids.companyId,applicationId:ids.applicationId,draft:updated};
  }

  /**
   * The draft as `companyApplicationSchema` needs it.
   *
   * The public identifier is derived from the display name rather than asked
   * for, so nobody has to invent a URL during onboarding. Returns null when the
   * display name yields no usable identifier at all - a name written entirely in
   * a script this transliteration does not reduce to ASCII - which is a refusal
   * with an explanation, not a company published under a generated string.
   */
  private companyDataFor(draft:BusinessDraftView):CompanyApplication|null {
    try {
      const slug=companySlugFrom(draft.displayName??"");
      // Every value here was already validated field-by-field on the way in, and
      // the domain was normalised by the same function this schema uses, so this
      // parse is a last line rather than the first one.
      const parsed=companyApplicationSchema.safeParse({
        name:draft.displayName,legalName:draft.legalName,registrationNumber:draft.registrationNumber,
        domain:draft.domain,country:draft.country,sector:draft.sector,summary:draft.summary??"",slug,
      });
      return parsed.success?parsed.data:null;
    } catch { return null; }
  }

  /**
   * The draft state this request was authorised against, as a condition the
   * transaction evaluates for itself.
   *
   * Reading the draft and then writing on the strength of that read is exactly
   * the race the reviewed claim paths already close: between the two, the same
   * person can change the claim from another tab, or the account can be
   * disabled. Pinning the revision AND the claim generation means a company can
   * only ever be created from the claim that was actually proved and seen.
   */
  private guardFor(accountId:string,draft:BusinessDraftView) {
    return {
      clause:`EXISTS (SELECT 1 FROM business_application_drafts d
        JOIN accounts a ON a.id=d.account_id
        WHERE d.id=? AND d.account_id=? AND d.revision=? AND d.claim_generation_id=?
          AND d.submitted_at IS NULL AND d.attested_at IS NOT NULL
          AND d.work_email_state='verified' AND d.work_email=? AND d.domain=?
          AND a.disabled_at IS NULL)`,
      bindings:[draft.id,accountId,draft.revision,draft.claimGenerationId,draft.workEmail,draft.domain],
    };
  }

  /** Why a guarded submission wrote nothing. */
  private async explainLoss(accountId:string):Promise<SubmitBusinessResult> {
    const enabled=await this.db.prepare("SELECT 1 AS found FROM accounts WHERE id=? AND disabled_at IS NULL")
      .bind(accountId).first();
    if(!enabled)return {status:"rejected",reason:"account_unavailable"};
    const current=await this.onboarding.read(accountId);
    if(!current)return {status:"rejected",reason:"no_draft"};
    if(current.submitted&&current.companyId!==null)
      return {status:"already_submitted",companyId:current.companyId,draft:current};
    return {status:"rejected",reason:"revision_conflict"};
  }

  /**
   * A domain or a public identifier that another company already holds is a real
   * answer, not a server error: the whole transaction rolled back and nothing
   * was created. Anything this cannot account for is rethrown, because reporting
   * an unknown failure as an ordinary refusal would hide it.
   */
  private async explainConstraintFailure(data:CompanyApplication,error:unknown):Promise<SubmitBusinessResult> {
    if(await this.db.prepare("SELECT 1 AS found FROM companies WHERE domain=?").bind(data.domain).first())
      return {status:"rejected",reason:"domain_already_claimed"};
    if(await this.db.prepare(`SELECT 1 AS found FROM companies WHERE slug=?
      UNION ALL SELECT 1 FROM participants WHERE slug=?`).bind(data.slug,data.slug).first())
      return {status:"rejected",reason:"display_name_unavailable"};
    throw error;
  }
}

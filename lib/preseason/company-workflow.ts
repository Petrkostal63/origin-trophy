import { z } from "zod";
import type { Database } from "./repository.ts";
import { requireVerifiedIdentity, requireEnabledIdentity, authorizeCompany, normalizeCompanyDomain, transitionApplication, type ApplicationState, type CompanyWorkEmailClaim, type Identity, type ReviewerDecision, type Role } from "./authorization.ts";

export const companyApplicationSchema=z.object({
  name:z.string().trim().min(2).max(120),legalName:z.string().trim().min(2).max(200),
  registrationNumber:z.string().trim().min(1).max(100),domain:z.string().transform(normalizeCompanyDomain),
  country:z.string().regex(/^[A-Z]{2}$/),sector:z.string().trim().min(2).max(80),
  summary:z.string().trim().max(1200).default(""),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
});
export type CompanyApplication=z.infer<typeof companyApplicationSchema>;

/**
 * This service takes an account ID resolved by a trusted identity adapter, never
 * a browser field.
 *
 * It deliberately owns NO way to create a company. Materialisation used to live
 * here as `materialisationStatements` / `submissionStatements`, public builders
 * that returned raw privileged statements for a caller to compose. Two things
 * were wrong with that. The composition carried the invariants - the exact
 * revision and claim-generation compare-and-swap, the attested draft, the
 * disclosure record, the mark on the draft - so a second caller composing them
 * differently, or omitting the optional guard, could create a company, an owner
 * membership and company-scoped standing while skipping all of it; and the
 * transition builder could advance an application to `submitted` on its own,
 * outside any authorization boundary. They were safe only because the one
 * production caller happened to use them correctly.
 *
 * They are now module-private to `lib/business/submission.ts`, where
 * `BusinessSubmissionService.submit` is the single entry point, and every value
 * they write is read from the durable draft rather than passed in. Nothing is
 * exported that can be misused, so misuse is not a matter of discipline.
 *
 * What stays here is the authorization and the reviewer decisions:
 * `companyAccess`, `platformAccess`, `transition` and `setEligibility`, each of
 * which checks its own caller. `transition` is narrowed to `ReviewerDecision`,
 * so it is not a way to submit an application or to send one back for changes
 * either - see the comment on it.
 */
export class CompanyWorkflow {
  private db:Database;
  constructor(db:Database){this.db=db;}
  async identity(accountId:string) {
    const a=await this.db.prepare("SELECT id AS accountId, email, work_email_verified_at AS workEmailVerifiedAt, disabled_at AS disabledAt FROM accounts WHERE id=?")
      .bind(accountId).first<Identity&{email:string}>();
    requireVerifiedIdentity(a); return a!;
  }
  /** Usable account, without demanding the account-level work-email timestamp. */
  async enabledIdentity(accountId:string) {
    const a=await this.db.prepare("SELECT id AS accountId, email, work_email_verified_at AS workEmailVerifiedAt, disabled_at AS disabledAt FROM accounts WHERE id=?")
      .bind(accountId).first<Identity&{email:string}>();
    requireEnabledIdentity(a); return a!;
  }
  /**
   * Company access now reads the company-scoped claim rather than the
   * account-level timestamp. An owner who later starts claiming a second company
   * - which clears that timestamp - keeps the company they actually proved.
   */
  async companyAccess(accountId:string,companyId:string,write:boolean) {
    const identity=await this.enabledIdentity(accountId);
    const member=await this.db.prepare("SELECT company_id AS companyId,account_id AS accountId,role FROM memberships WHERE account_id=? AND company_id=?")
      .bind(accountId,companyId).first<{companyId:string;accountId:string;role:Role}>();
    const claim=await this.db.prepare(`SELECT company_id AS companyId,account_id AS accountId,verified_at AS verifiedAt
      FROM business_work_email_claims WHERE account_id=? AND company_id=?`)
      .bind(accountId,companyId).first<CompanyWorkEmailClaim>();
    return authorizeCompany(identity,member,companyId,write,claim);
  }
  async platformAccess(accountId:string,role:"reviewer"|"operator") {
    await this.identity(accountId);
    const r=await this.db.prepare("SELECT role FROM platform_roles WHERE account_id=? AND role=?").bind(accountId,role).first();
    if(!r)throw new Error("Platform access denied");
  }

  // There is deliberately no `createDraft` here any more either.
  //
  // It existed from P0.1, before there was anywhere for a Business claim to
  // live, and it took the proved mailbox as a plain argument. Once
  // `business_work_email_claims` became the fact company authorization is
  // decided on, that helper was a second way into that trusted state which
  // checked only that the account had once proved SOME work mailbox and that the
  // caller-supplied string's domain matched. It had no production caller - only
  // tests - so it was removed rather than patched, and tests that need an
  // existing company seed one as a fixture.
  /**
   * A reviewer decision on somebody else's application.
   *
   * `to` is narrowed to `ReviewerDecision`, so this cannot be used to submit an
   * application or to send one back for changes: both of those have to be
   * written together with something else - the company data being submitted, the
   * notes explaining what to change - and each belongs to the service that owns
   * that record. Passing either is a compile error rather than a convention.
   */
  async transition(accountId:string,companyId:string,expectedRevision:number,to:ReviewerDecision,options:{notes?:string;checks?:{legalEntity:boolean;domain:boolean;authority:boolean}},now=Date.now()) {
    const application=await this.db.prepare("SELECT id,state,revision,attested_at AS attestedAt,terms_version AS termsVersion FROM applications WHERE company_id=?")
      .bind(companyId).first<{id:string;state:ApplicationState;revision:number;attestedAt:number|null;termsVersion:string|null}>();
    if(!application||application.revision!==expectedRevision)throw new Error("Application changed; reload before saving");
    await this.platformAccess(accountId,"reviewer");
    const own=await this.db.prepare("SELECT 1 FROM memberships WHERE account_id=? AND company_id=?").bind(accountId,companyId).first();
    if(own)throw new Error("Reviewer cannot review their own company");
    transitionApplication(application.state,to,"reviewer",application.attestedAt!==null);
    if(!options.notes?.trim()||options.notes.length>2000)throw new Error("Review notes required");
    if(to==="accepted"&&(!options.checks?.legalEntity||!options.checks.domain||!options.checks.authority))throw new Error("All company checks must be confirmed");
    const mutationId=crypto.randomUUID();
    const statements=[
      this.db.prepare("UPDATE applications SET state=?,revision=revision+1,mutation_id=?,updated_at=? WHERE id=? AND revision=? RETURNING id")
        .bind(to,mutationId,now,application.id,expectedRevision),
      this.db.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) SELECT ?,?,'application.transition',id,?,? FROM applications WHERE id=? AND mutation_id=?")
        .bind(mutationId,accountId,JSON.stringify({from:application.state,to,notes:options.notes??null,checks:options.checks??null}),now,application.id,mutationId),
    ];
    if(to==="accepted") {
      statements.push(this.db.prepare("UPDATE companies SET verification='verified' WHERE id=? AND EXISTS(SELECT 1 FROM applications WHERE id=? AND mutation_id=?)").bind(companyId,application.id,mutationId));
      statements.push(this.db.prepare("UPDATE participants SET verification_state='verified',lifecycle_state='active',publication_state='published',updated_at=? WHERE id=(SELECT participant_id FROM business_participants WHERE company_id=?) AND EXISTS(SELECT 1 FROM applications WHERE id=? AND mutation_id=?)")
        .bind(now,companyId,application.id,mutationId));
    }
    const result=await this.db.batch<{id:string}>(statements);
    if(result[0].results.length!==1)throw new Error("Application changed; reload before saving");
    return {state:to,revision:expectedRevision+1};
  }
  async setEligibility(accountId:string,companyId:string,eligible:boolean,reason:string,now=Date.now()) {
    await this.platformAccess(accountId,"operator");
    if(!reason.trim()||reason.length>2000)throw new Error("Reason required");
    const c=await this.db.prepare("SELECT verification FROM companies WHERE id=?").bind(companyId).first<{verification:string}>();
    if(!c||eligible&&c.verification!=="verified")throw new Error("Only verified companies are eligible");
    await this.db.batch([
      this.db.prepare("UPDATE companies SET ranking_eligible=? WHERE id=?").bind(eligible?1:0,companyId),
      this.db.prepare("UPDATE participants SET ranking_eligible=?,updated_at=? WHERE id=(SELECT participant_id FROM business_participants WHERE company_id=?)")
        .bind(eligible?1:0,now,companyId),
      this.db.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,'company.eligibility',?,?,?)")
        .bind(crypto.randomUUID(),accountId,companyId,JSON.stringify({eligible,reason}),now),
    ]);
  }
}

import { z } from "zod";
import type { Database } from "./repository.ts";
import { requireVerifiedIdentity, requireEnabledIdentity, authorizeCompany, normalizeCompanyDomain, transitionApplication, WRITE_ROLES, type ApplicationState, type CompanyWorkEmailClaim, type Identity, type ReviewerDecision, type Role } from "./authorization.ts";

export const companyApplicationSchema=z.object({
  name:z.string().trim().min(2).max(120),legalName:z.string().trim().min(2).max(200),
  registrationNumber:z.string().trim().min(1).max(100),domain:z.string().transform(normalizeCompanyDomain),
  country:z.string().regex(/^[A-Z]{2}$/),sector:z.string().trim().min(2).max(80),
  summary:z.string().trim().max(1200).default(""),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
});
export type CompanyApplication=z.infer<typeof companyApplicationSchema>;

/**
 * The reviewer authorization, written as a condition the winning transaction
 * re-evaluates for itself.
 *
 * Checking it before the batch is a time-of-check/time-of-use gap: a reviewer
 * who is added to the company, disabled, or stripped of the role between the
 * check and the write would still have their write land. The checks stay where
 * they are - they are what produces a useful error - and this travels INTO the
 * update so the row only moves while the authorization still holds.
 *
 * It mirrors `platformAccess(_, "reviewer")` exactly: the account exists, is not
 * disabled, has proved a work mailbox, and holds the reviewer role; plus the
 * rule this service has always had, that a reviewer may not act on a company
 * they belong to.
 *
 * It can only ever NARROW an update - there is no way to compose it that
 * permits a write that was not already permitted - which is why it is safe to
 * export for the two reviewer writers to share. It is parenthesised as a whole
 * for the same reason: interpolated into a WHERE clause it must be one term, or
 * AND/OR precedence could let a caller's surrounding condition swallow it.
 */
export const REVIEWER_MAY_ACT=`(EXISTS (SELECT 1 FROM platform_roles pr
    JOIN accounts a ON a.id=pr.account_id
    WHERE pr.account_id=? AND pr.role='reviewer'
      AND a.disabled_at IS NULL AND a.work_email_verified_at IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.account_id=? AND m.company_id=?))`;

export const reviewerMayActBindings=(reviewerId:string,companyId:string):string[]=>
  [reviewerId,reviewerId,companyId];

/**
 * The company side of the same idea: "this account may still write for this
 * company", as a condition the winning transaction re-evaluates for itself.
 *
 * It mirrors `authorizeCompany` exactly - an enabled account, a membership for
 * THIS company whose role is not the read-only one, and the company-scoped
 * work-email claim that is what Business standing means since submission - and
 * it exists for the same reason `REVIEWER_MAY_ACT` does: authorizing before a
 * batch and writing after it is a time-of-check/time-of-use gap, so an owner
 * disabled, demoted to viewer or removed from the company between the check and
 * the write would still have their write land.
 *
 * Like its reviewer counterpart it can only ever NARROW a statement, and it is
 * parenthesised as a whole so that AND/OR precedence in a caller's surrounding
 * condition cannot swallow it.
 *
 * Despite the name it was introduced under, the check itself is generic - it
 * names no brand-asset table - so it is the canonical company-scoped write
 * guard, not a brand-specific one, and the `role IN (...)` clause is built
 * from `WRITE_ROLES` so it cannot list a role `authorizeCompany` would not
 * also accept for a write. Future company-scoped writes should reuse this
 * fragment rather than hand-copy the role list.
 */
const WRITE_ROLES_SQL=WRITE_ROLES.map(role=>`'${role}'`).join(",");
export const COMPANY_MAY_WRITE_BRAND=`(EXISTS (SELECT 1 FROM memberships m
    JOIN accounts a ON a.id=m.account_id
    WHERE m.account_id=? AND m.company_id=? AND m.role IN (${WRITE_ROLES_SQL})
      AND a.disabled_at IS NULL AND a.lifecycle_state='active')
  AND EXISTS (SELECT 1 FROM business_work_email_claims c
    WHERE c.account_id=? AND c.company_id=?))`;

export const companyMayWriteBrandBindings=(accountId:string,companyId:string):string[]=>
  [accountId,companyId,accountId,companyId];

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
    const authorized=reviewerMayActBindings(accountId,companyId);
    const statements=[
      // The authorization travels into the update rather than only preceding it,
      // so a reviewer who joins the company or loses the role while this request
      // is in flight writes nothing.
      this.db.prepare(`UPDATE applications SET state=?,revision=revision+1,mutation_id=?,updated_at=?
        WHERE id=? AND revision=? AND ${REVIEWER_MAY_ACT} RETURNING id`)
        .bind(to,mutationId,now,application.id,expectedRevision,...authorized),
      this.db.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) SELECT ?,?,'application.transition',id,?,? FROM applications WHERE id=? AND mutation_id=?")
        .bind(mutationId,accountId,JSON.stringify({from:application.state,to,notes:options.notes??null,checks:options.checks??null}),now,application.id,mutationId),
    ];
    if(to==="accepted") {
      // Approval makes the company ranking-eligible too: until 2026-10-14 nothing
      // ever set that flag (setEligibility had no caller), so an approved, paid
      // company never reached the board. An operator can still withdraw it.
      statements.push(this.db.prepare("UPDATE companies SET verification='verified',ranking_eligible=1 WHERE id=? AND EXISTS(SELECT 1 FROM applications WHERE id=? AND mutation_id=?)").bind(companyId,application.id,mutationId));
      statements.push(this.db.prepare("UPDATE participants SET verification_state='verified',lifecycle_state='active',publication_state='published',ranking_eligible=1,updated_at=? WHERE id=(SELECT participant_id FROM business_participants WHERE company_id=?) AND EXISTS(SELECT 1 FROM applications WHERE id=? AND mutation_id=?)")
        .bind(now,companyId,application.id,mutationId));
    }
    const result=await this.db.batch<{id:string}>(statements);
    if(result[0].results.length!==1)await this.#explainLostTransition(accountId,companyId);
    return {state:to,revision:expectedRevision+1};
  }
  /**
   * The automatic review's one decision: a first, attested submission accepted
   * without a person (lib/business/auto-review.ts decides whether it may be).
   *
   * Guarded in the same transaction on everything that made it eligible: the
   * same submitted revision, still attested, the applicant's verified claim on
   * the company's own domain, an enabled applicant, and no person having ever
   * decided on this application. The audit row is an `application.transition`
   * with no actor and `checks:null` - no reviewer confirmed the legal entity,
   * the domain or the authority - plus the automatic findings; the acceptance
   * mail is projected from it as from a reviewer's. Returns whether it won.
   */
  async systemAccept(companyId:string,expectedRevision:number,
    details:{notes:string;signals:unknown;basis?:"register"|"domain"},now=Date.now()):Promise<boolean> {
    const application=await this.db.prepare("SELECT id,state,attested_at AS attestedAt FROM applications WHERE company_id=?")
      .bind(companyId).first<{id:string;state:ApplicationState;attestedAt:number|null}>();
    if(!application)return false;
    try { transitionApplication(application.state,"accepted","system",application.attestedAt!==null); }
    catch { return false; }
    const mutationId=crypto.randomUUID();
    const won="EXISTS (SELECT 1 FROM applications WHERE id=? AND mutation_id=?)";
    const result=await this.db.batch<{id:string}>([
      this.db.prepare(`UPDATE applications SET state='accepted',revision=revision+1,mutation_id=?,updated_at=?
        WHERE id=? AND revision=? AND state='submitted' AND attested_at IS NOT NULL
          AND EXISTS (SELECT 1 FROM business_work_email_claims cl JOIN companies c ON c.id=cl.company_id
            WHERE cl.company_id=applications.company_id AND cl.account_id=applications.applicant_id AND cl.domain=c.domain)
          AND EXISTS (SELECT 1 FROM accounts a WHERE a.id=applications.applicant_id AND a.disabled_at IS NULL)
          AND NOT EXISTS (SELECT 1 FROM audit_events e WHERE e.target_id=applications.id
            AND e.action='application.transition' AND e.actor_id IS NOT NULL AND e.actor_id<>applications.applicant_id)
        RETURNING id`).bind(mutationId,now,application.id,expectedRevision),
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,NULL,'application.transition',id,?,? FROM applications WHERE id=? AND mutation_id=?`)
        .bind(mutationId,JSON.stringify({from:"submitted",to:"accepted",auto:true,basis:details.basis??"register",notes:details.notes,checks:null,signals:details.signals}),
          now,application.id,mutationId),
      this.db.prepare(`UPDATE companies SET verification='verified',ranking_eligible=1 WHERE id=? AND ${won}`)
        .bind(companyId,application.id,mutationId),
      this.db.prepare(`UPDATE participants SET verification_state='verified',lifecycle_state='active',publication_state='published',
        ranking_eligible=1,updated_at=? WHERE id=(SELECT participant_id FROM business_participants WHERE company_id=?) AND ${won}`)
        .bind(now,companyId,application.id,mutationId),
    ]);
    return result[0].results.length===1;
  }

  /**
   * Why a guarded reviewer transition wrote nothing. Always throws.
   *
   * The condition in the update covers both staleness and authorization, so the
   * reason is re-derived here rather than guessed: telling somebody to reload
   * when what actually happened is that they joined the company would be a
   * misleading answer to a security refusal.
   */
  // ECMAScript-private, so it stays off the prototype: the accepted structural
  // regression asserts this class's public surface is exactly its authorization
  // and review methods, and an explanation helper is neither.
  async #explainLostTransition(accountId:string,companyId:string):Promise<never> {
    const own=await this.db.prepare("SELECT 1 FROM memberships WHERE account_id=? AND company_id=?")
      .bind(accountId,companyId).first();
    if(own)throw new Error("Reviewer cannot review their own company");
    try { await this.platformAccess(accountId,"reviewer"); }
    catch { throw new Error("Platform access denied"); }
    throw new Error("Application changed; reload before saving");
  }

  async setEligibility(accountId:string,companyId:string,eligible:boolean,reason:string,now=Date.now()) {
    await this.platformAccess(accountId,"operator");
    if(!reason.trim()||reason.length>2000)throw new Error("Reason required");
    const c=await this.db.prepare("SELECT verification FROM companies WHERE id=?").bind(companyId).first<{verification:string}>();
    if(!c||eligible&&c.verification!=="verified")throw new Error("Only verified companies are eligible");
    const mutationId=crypto.randomUUID();
    const won="EXISTS (SELECT 1 FROM mutation_authorization_guards WHERE id=? AND allowed=1)";
    const result=await this.db.batch<{id:string}>([
      // The winning update checks current operator standing and the company.
      // Revocation remains available for an unverified or suspended company;
      // operator membership of the company is not restricted by this policy.
      this.db.prepare(`UPDATE companies SET ranking_eligible=? WHERE id=?
        AND (?=0 OR verification='verified')
        AND EXISTS (SELECT 1 FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
          WHERE pr.account_id=? AND pr.role='operator' AND a.disabled_at IS NULL
            AND a.lifecycle_state='active' AND a.work_email_verified_at IS NOT NULL)
        RETURNING id`).bind(eligible?1:0,companyId,eligible?1:0,accountId),
      // Immediately capture this update's win. changes() belongs to the prior
      // statement in this same batch; a zero-row update gets no permit, even
      // if the company's eligibility already equals the requested value.
      this.db.prepare("INSERT INTO mutation_authorization_guards(id,allowed) SELECT ?,1 WHERE changes()=1")
        .bind(mutationId),
      this.db.prepare(`UPDATE participants SET ranking_eligible=?,updated_at=?
        WHERE id=(SELECT participant_id FROM business_participants WHERE company_id=?) AND ${won}`)
        .bind(eligible?1:0,now,companyId,mutationId),
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'company.eligibility',?,?,? WHERE ${won}`)
        .bind(mutationId,accountId,companyId,JSON.stringify({eligible,reason}),now,mutationId),
      this.db.prepare("DELETE FROM mutation_authorization_guards WHERE id=?").bind(mutationId),
    ]);
    if(result[0].results.length!==1)throw new Error("Eligibility authorization changed; reload before saving");
  }
}

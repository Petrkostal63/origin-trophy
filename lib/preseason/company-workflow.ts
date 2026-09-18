import { z } from "zod";
import type { Database, Statement } from "./repository.ts";
import { requireVerifiedIdentity, requireEnabledIdentity, authorizeCompany, normalizeCompanyDomain, transitionApplication, type ApplicationState, type CompanyWorkEmailClaim, type Identity, type Role } from "./authorization.ts";

export const companyApplicationSchema=z.object({
  name:z.string().trim().min(2).max(120),legalName:z.string().trim().min(2).max(200),
  registrationNumber:z.string().trim().min(1).max(100),domain:z.string().transform(normalizeCompanyDomain),
  country:z.string().regex(/^[A-Z]{2}$/),sector:z.string().trim().min(2).max(80),
  summary:z.string().trim().max(1200).default(""),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
});
export type CompanyApplication=z.infer<typeof companyApplicationSchema>;

/**
 * An optional precondition for materialising, evaluated INSIDE the transaction.
 *
 * A caller that materialises out of its own durable state - a submitted
 * application draft - cannot check that state beforehand and trust it still
 * holds: between the read and the write the same person can submit from a second
 * tab. The condition therefore travels into the batch, where it is evaluated
 * against the committed row, and a caller that loses writes nothing at all.
 */
export type MaterialisationGuard={clause:string;bindings:unknown[]};
// This service takes an account ID resolved by a trusted identity adapter, never a browser field.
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

  /**
   * The rows a Business application becomes, as statements rather than as a
   * committed batch, so a caller can compose them into its own transaction.
   *
   * Materialisation and whatever else has to happen with it - recording the
   * company-scoped claim, marking the draft as submitted - must be one
   * transaction or a crash in between leaves a company nobody can prove they own
   * and a draft that would materialise a duplicate on the next attempt.
   *
   * The company row is the winner marker for the whole set. Its id is freshly
   * random per attempt, so nothing but this attempt can ever create it, and the
   * guard is attached to that one INSERT while every other statement is
   * conditional on the row existing. A losing or replayed attempt therefore
   * writes nothing anywhere - no orphan participant, no membership, no claim -
   * rather than half-materialising a company whose gate turned out to be false.
   * The caller learns it lost from the company INSERT returning no row.
   *
   * The company-scoped claim is NOT taken from the caller. It is SELECTed out of
   * the account's own verified draft, inside this transaction, and the company
   * INSERT carries the same condition, so the two are inseparable: either a
   * durable proof for this account on this exact domain exists and both rows are
   * written, or no company is created at all.
   *
   * That is deliberate, and it is why this method knows about the Business draft
   * table at all. An earlier revision took the proved mailbox as a parameter,
   * which meant any caller holding an account that had once proved SOME work
   * mailbox could manufacture trusted company standing on any other domain by
   * passing a string on it. The proof has to come from durable state, so it is
   * read from durable state rather than asserted about it.
   */
  materialisationStatements(accountId:string,data:CompanyApplication,
    ids:{companyId:string;applicationId:string},now:number,guard?:MaterialisationGuard):Statement[] {
    const won="EXISTS (SELECT 1 FROM companies WHERE id=?)";
    // "This account holds an unspent, verified claim on exactly this domain."
    // `submitted_at IS NULL` is part of it, so a proof that already became a
    // company cannot be spent on a second one.
    const proved=`SELECT domain,work_email,work_email_verified_at FROM business_application_drafts
      WHERE account_id=? AND domain=? AND work_email IS NOT NULL
        AND work_email_state='verified' AND work_email_verified_at IS NOT NULL
        AND submitted_at IS NULL`;
    const provedBindings=[accountId,data.domain];
    return [
      this.db.prepare(`INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at)
        SELECT ?,?,?,?,?,?,?,?,?,? WHERE ${guard?.clause??"1=1"} AND EXISTS (${proved}) RETURNING id`)
        .bind(ids.companyId,data.slug,data.name,data.legalName,data.registrationNumber,data.domain,data.country,data.sector,data.summary,now,
          ...(guard?.bindings??[]),...provedBindings),
      this.db.prepare(`INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at)
        SELECT ?,'business',?,?,?,?,'draft','private','pending','clear',0,?,? WHERE ${won}`)
        .bind(ids.companyId,data.slug,data.name,data.country,data.sector,now,now,ids.companyId),
      this.db.prepare(`INSERT INTO business_participants(participant_id,company_id) SELECT ?,? WHERE ${won}`)
        .bind(ids.companyId,ids.companyId,ids.companyId),
      this.db.prepare(`INSERT INTO memberships(company_id,account_id,role,created_at) SELECT ?,?,'owner',? WHERE ${won}`)
        .bind(ids.companyId,accountId,now,ids.companyId),
      // Business standing, scoped to this company and this account, copied from
      // the proof itself. Written with the company rather than after it: the
      // account-level timestamp is a draft-time fact that a later claim change
      // clears, and an owner must not lose the company they proved because they
      // started claiming another one.
      this.db.prepare(`INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)
        SELECT ?,?,proof.domain,proof.work_email,proof.work_email_verified_at,?
        FROM (${proved}) AS proof WHERE ${won}`)
        .bind(ids.companyId,accountId,now,...provedBindings,ids.companyId),
      this.db.prepare(`INSERT INTO applications(id,company_id,applicant_id,state,updated_at) SELECT ?,?,?,'draft',? WHERE ${won}`)
        .bind(ids.applicationId,ids.companyId,accountId,now,ids.companyId),
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'application.created',?,'{}',? WHERE ${won}`)
        .bind(`application-created:${ids.applicationId}`,accountId,ids.applicationId,now,ids.companyId),
    ];
  }

  /**
   * Submission of an application that is being materialised in this same
   * transaction, as statements for the caller to append to that batch.
   *
   * It exists rather than reusing `transition` because `transition` reads the
   * application first, and at this point the application does not exist yet
   * outside the open transaction. Everything that matters is still enforced:
   * `transitionApplication` remains the single authority on whether
   * draft -> submitted is legal and on the attestation it requires, the write is
   * conditional on the state it claims to be leaving, and the audit row is
   * conditional on the write having landed.
   *
   * The application is never observable in `draft`. The resumable form is the
   * pre-submission state and it lives in `business_application_drafts`; an
   * application row that appeared in `draft` would be a second, invisible
   * draft that no screen in this phase can move.
   */
  submissionStatements(accountId:string,ids:{companyId:string;applicationId:string},
    record:{termsVersion:string;attestedAt:number},now:number):Statement[] {
    transitionApplication("draft","submitted","company",true);
    if(!record.termsVersion||record.termsVersion.length>100)throw new Error("Terms acknowledgement required");
    // Deterministic, so a replay of the whole submission cannot produce a second
    // audit row for the same application.
    const mutationId=`application-submitted:${ids.applicationId}`;
    return [
      this.db.prepare(`UPDATE applications SET state='submitted',revision=revision+1,mutation_id=?,updated_at=?,
        attested_at=?,terms_version=? WHERE id=? AND state='draft' AND EXISTS (SELECT 1 FROM companies WHERE id=?)`)
        .bind(mutationId,now,record.attestedAt,record.termsVersion,ids.applicationId,ids.companyId),
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'application.transition',?,?,? WHERE EXISTS (SELECT 1 FROM applications WHERE id=? AND mutation_id=?)`)
        .bind(mutationId,accountId,ids.applicationId,
          JSON.stringify({from:"draft",to:"submitted",notes:null,checks:null}),now,ids.applicationId,mutationId),
    ];
  }

  // There is deliberately no `createDraft` here any more.
  //
  // It existed from P0.1, before there was anywhere for a Business claim to
  // live, and it took the proved mailbox as a plain argument. Once
  // `business_work_email_claims` became the fact company authorization is
  // decided on, that helper was a second way into that trusted state which
  // checked only that the account had once proved SOME work mailbox and that the
  // caller-supplied string's domain matched. It had no production caller - only
  // tests - so it is removed rather than patched. Companies are materialised by
  // the Business submission path, out of a durable verified draft, and tests
  // that need an existing company seed one as a fixture.
  async transition(accountId:string,companyId:string,expectedRevision:number,to:ApplicationState,options:{termsVersion?:string;attested?:boolean;notes?:string;checks?:{legalEntity:boolean;domain:boolean;authority:boolean}},now=Date.now()) {
    const application=await this.db.prepare("SELECT id,state,revision,attested_at AS attestedAt,terms_version AS termsVersion FROM applications WHERE company_id=?")
      .bind(companyId).first<{id:string;state:ApplicationState;revision:number;attestedAt:number|null;termsVersion:string|null}>();
    if(!application||application.revision!==expectedRevision)throw new Error("Application changed; reload before saving");
    const submit=to==="submitted";
    if(submit)await this.companyAccess(accountId,companyId,true);
    else {
      await this.platformAccess(accountId,"reviewer");
      const own=await this.db.prepare("SELECT 1 FROM memberships WHERE account_id=? AND company_id=?").bind(accountId,companyId).first();
      if(own)throw new Error("Reviewer cannot review their own company");
    }
    const attested=submit?options.attested===true:application.attestedAt!==null;
    transitionApplication(application.state,to,submit?"company":"reviewer",attested);
    if(submit&&(!options.termsVersion||options.termsVersion.length>100))throw new Error("Terms acknowledgement required");
    if(!submit&&(!options.notes?.trim()||options.notes.length>2000))throw new Error("Review notes required");
    if(to==="accepted"&&(!options.checks?.legalEntity||!options.checks.domain||!options.checks.authority))throw new Error("All company checks must be confirmed");
    const mutationId=crypto.randomUUID();
    const statements=[
      this.db.prepare("UPDATE applications SET state=?,revision=revision+1,mutation_id=?,updated_at=?,attested_at=?,terms_version=? WHERE id=? AND revision=? RETURNING id")
        .bind(to,mutationId,now,submit?now:application.attestedAt,submit?options.termsVersion:application.termsVersion,application.id,expectedRevision),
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

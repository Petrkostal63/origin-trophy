import { z } from "zod";
import type { Database } from "./repository.ts";
import { requireVerifiedIdentity, authorizeCompany, normalizeCompanyDomain, transitionApplication, type ApplicationState, type Identity, type Role } from "./authorization.ts";

export const companyApplicationSchema=z.object({
  name:z.string().trim().min(2).max(120),legalName:z.string().trim().min(2).max(200),
  registrationNumber:z.string().trim().min(1).max(100),domain:z.string().transform(normalizeCompanyDomain),
  country:z.string().regex(/^[A-Z]{2}$/),sector:z.string().trim().min(2).max(80),
  summary:z.string().trim().max(1200).default(""),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
});
// This service takes an account ID resolved by a trusted identity adapter, never a browser field.
export class CompanyWorkflow {
  private db:Database;
  constructor(db:Database){this.db=db;}
  async identity(accountId:string) {
    const a=await this.db.prepare("SELECT id AS accountId, email, work_email_verified_at AS workEmailVerifiedAt, disabled_at AS disabledAt FROM accounts WHERE id=?")
      .bind(accountId).first<Identity&{email:string}>();
    requireVerifiedIdentity(a); return a!;
  }
  async companyAccess(accountId:string,companyId:string,write:boolean) {
    const identity=await this.identity(accountId);
    const member=await this.db.prepare("SELECT company_id AS companyId,account_id AS accountId,role FROM memberships WHERE account_id=? AND company_id=?")
      .bind(accountId,companyId).first<{companyId:string;accountId:string;role:Role}>();
    return authorizeCompany(identity,member,companyId,write);
  }
  async platformAccess(accountId:string,role:"reviewer"|"operator") {
    await this.identity(accountId);
    const r=await this.db.prepare("SELECT role FROM platform_roles WHERE account_id=? AND role=?").bind(accountId,role).first();
    if(!r)throw new Error("Platform access denied");
  }
  async createDraft(accountId:string,input:unknown,now=Date.now()) {
    const account=await this.identity(accountId),data=companyApplicationSchema.parse(input);
    if(account.email.split("@").at(-1)?.toLowerCase()!==data.domain)throw new Error("Verified mailbox must match company domain");
    const companyId=crypto.randomUUID(),applicationId=crypto.randomUUID();
    await this.db.batch([
      this.db.prepare("INSERT INTO participants(id,type,slug,display_name,country,category,lifecycle_state,publication_state,verification_state,moderation_state,ranking_eligible,created_at,updated_at) VALUES (?,'business',?,?,?,?,'draft','private','pending','clear',0,?,?)")
        .bind(companyId,data.slug,data.name,data.country,data.sector,now,now),
      this.db.prepare("INSERT INTO companies(id,slug,name,legal_name,registration_number,domain,country,sector,summary,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
        .bind(companyId,data.slug,data.name,data.legalName,data.registrationNumber,data.domain,data.country,data.sector,data.summary,now),
      this.db.prepare("INSERT INTO business_participants(participant_id,company_id) VALUES (?,?)").bind(companyId,companyId),
      this.db.prepare("INSERT INTO memberships(company_id,account_id,role,created_at) VALUES (?,?,'owner',?)").bind(companyId,accountId,now),
      this.db.prepare("INSERT INTO applications(id,company_id,applicant_id,state,updated_at) VALUES (?,?,?,'draft',?)").bind(applicationId,companyId,accountId,now),
      this.db.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,'application.created',?,'{}',?)")
        .bind(crypto.randomUUID(),accountId,applicationId,now),
    ]);
    return {companyId,applicationId};
  }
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

import { BootstrapError } from "../auth/bootstrap-terminal.ts";
import { validateBootstrapAudit, type BootstrapAudit } from "../auth/operational-account.ts";

/**
 * Business ownership transfer by a platform operator (founder decision,
 * 2026-10-26): the recovery path when an owner leaves or hands the company
 * over. It runs only through the trusted manual CLI
 * (scripts/transfer-company-owner.ts), with an operator name and a reason,
 * as one remote D1 import that owns rollback. There is no web surface yet.
 *
 * The design note in TASKS.md (P0.3, "Ownership/admin-transfer design note")
 * is met as follows:
 *
 * 1. Atomic: claim, promotion, the previous owner's demotion or removal and the
 *    audit event are one import.
 * 2. Exactly one owner afterwards: the audit row's target resolves only when
 *    the new owner holds `owner`, the previous one no longer does and the
 *    company has exactly one owner; otherwise it is NULL, the NOT NULL column
 *    fails and the whole import rolls back.
 * 3. Operator, reason and operation id are recorded in the audit details.
 * 4. Compare-and-swap: every write is gated on the previous owner named on the
 *    command line still being the owner, so a stale or raced transfer writes
 *    nothing.
 * 5. Never strands the company: the new owner must be enabled, have a verified
 *    e-mail, and hold the company-scoped work-mailbox claim that
 *    `authorizeCompany` requires. A missing claim is taken from the new
 *    owner's own verified application draft on the company's domain (they
 *    start a draft and verify their work mailbox; they need not submit it).
 *
 * The transfer is unilateral (the operator decides; no acceptance step), and an
 * account may own more than one company: nothing forbids it today.
 */
export const PREVIOUS_OWNER_FATES=["admin","remove"] as const;
export type PreviousOwnerFate=(typeof PREVIOUS_OWNER_FATES)[number];
export type OwnershipTransferPlan={
  company:string;fromEmail:string;toEmail:string;previous:PreviousOwnerFate;now:number;audit:BootstrapAudit;
};

const quote=(value:string)=>`'${value.replace(/'/g,"''")}'`;
const EMAIL=/^[^\s@'"\\]{1,64}@[^\s@'"\\]{1,253}$/;
export const COMPANY_SLUG=/^[a-z0-9][a-z0-9-]{0,99}$/;

function email(value:unknown,flag:string):string {
  const normalized=typeof value==="string"?value.trim().toLowerCase():"";
  if(!EMAIL.test(normalized))throw new BootstrapError(`${flag} must be an account's sign-in e-mail`);
  return normalized;
}

export function ownershipTransferSql(plan:OwnershipTransferPlan):string {
  if(typeof plan.company!=="string"||!COMPANY_SLUG.test(plan.company))throw new BootstrapError("--company must be the company's slug");
  const from=email(plan.fromEmail,"--from"),to=email(plan.toEmail,"--to");
  if(from===to)throw new BootstrapError("--from and --to must be different accounts");
  if(!(PREVIOUS_OWNER_FATES as readonly string[]).includes(plan.previous))
    throw new BootstrapError(`--previous-owner must be one of ${PREVIOUS_OWNER_FATES.join(", ")}`);
  if(!Number.isSafeInteger(plan.now)||plan.now<0)throw new BootstrapError("Invalid timestamp");
  const audit=validateBootstrapAudit(plan.audit);
  const company=`(SELECT id FROM companies WHERE slug=${quote(plan.company)})`;
  const fromId=`(SELECT id FROM accounts WHERE lower(email)=${quote(from)})`;
  const toId=`(SELECT id FROM accounts WHERE lower(email)=${quote(to)} AND disabled_at IS NULL AND email_verified_at IS NOT NULL)`;
  const isOwner=(account:string)=>`EXISTS(SELECT 1 FROM memberships WHERE company_id=${company} AND account_id=${account} AND role='owner')`;
  // The state the transfer was decided against: the named previous owner still owns it.
  const decided=`${company} IS NOT NULL AND ${toId} IS NOT NULL AND ${isOwner(fromId)}`;
  const claim=`EXISTS(SELECT 1 FROM business_work_email_claims WHERE company_id=${company} AND account_id=${toId})`;
  return [
    // The new owner's company-scoped claim, from their own verified draft on the company's domain.
    `INSERT INTO business_work_email_claims(company_id,account_id,domain,work_email,verified_at,created_at)`,
    `SELECT c.id,d.account_id,d.domain,d.work_email,d.work_email_verified_at,${plan.now}`,
    `FROM companies c JOIN business_application_drafts d ON d.account_id=${toId} AND d.domain=c.domain`,
    `WHERE c.id=${company} AND ${decided} AND NOT ${claim} AND d.work_email_state='verified'`,
    `AND d.work_email IS NOT NULL AND d.work_email_verified_at IS NOT NULL`,
    `ORDER BY d.work_email_verified_at DESC LIMIT 1;`,
    `UPDATE memberships SET role='owner' WHERE company_id=${company} AND account_id=${toId} AND ${decided} AND ${claim};`,
    `INSERT INTO memberships(company_id,account_id,role,created_at) SELECT ${company},${toId},'owner',${plan.now}`,
    `WHERE ${decided} AND ${claim} AND NOT EXISTS(SELECT 1 FROM memberships WHERE company_id=${company} AND account_id=${toId});`,
    plan.previous==="admin"
      ?`UPDATE memberships SET role='admin' WHERE company_id=${company} AND account_id=${fromId} AND role='owner' AND ${isOwner(toId)};`
      :`DELETE FROM memberships WHERE company_id=${company} AND account_id=${fromId} AND role='owner' AND ${isOwner(toId)};`,
    `INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)`,
    `VALUES(${quote(`company-owner:${audit.operationId}`)},NULL,'company.owner_transferred',`,
    `(SELECT ${company} WHERE ${isOwner(toId)} AND NOT ${isOwner(fromId)} AND ${claim}`,
    ` AND (SELECT COUNT(*) FROM memberships WHERE company_id=${company} AND role='owner')=1),`,
    `json_object('source','trusted_manual_cli','operator',${quote(audit.operator)},'reason',${quote(audit.reason)},`,
    `'operationId',${quote(audit.operationId)},'from',${fromId},'to',${toId},'previousOwner',${quote(plan.previous)}),${plan.now});`,
  ].join("\n");
}

import { DEFAULT_PLATFORM_ROLE, type PlatformRole } from "./roles.ts";
import { BootstrapError } from "./bootstrap-terminal.ts";

export type OperationalCredential={algorithm:string;iterations:number;salt:string;hash:string};
/** Self-description of the trusted manual operator; never an authenticated account ID. */
export type BootstrapAudit={operator:string;reason:string;operationId:string};
export type OperationalAccountPlan={
  id:string;username:string;role:PlatformRole;
  /** Reserved, non-deliverable address, with no company/work-email proof. */
  email:string;credential:OperationalCredential;sealedTotp:string|null;now:number;
  audit:BootstrapAudit;
};
export const operationalAccountEmail=(username:string)=>`${username}@accounts.invalid`;
const quote=(value:string)=>`'${value.replace(/'/g,"''")}'`;

export function validateBootstrapAudit(audit:BootstrapAudit):BootstrapAudit {
  for(const [name,limit] of [["operator",160],["reason",500]] as const) {
    const value=audit?.[name];
    if(typeof value!=="string"||value.trim().length===0||value.length>limit||/[\u0000-\u001f\u007f-\u009f]/u.test(value))
      throw new BootstrapError(`--${name} is required, must be nonsecret text, at most ${limit} characters, without control characters`);
  }
  if(typeof audit.operationId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(audit.operationId))
    throw new BootstrapError("--operation-id must be a UUID");
  return {operator:audit.operator.trim(),reason:audit.reason.trim(),operationId:audit.operationId};
}

/**
 * Submit this entire file ONCE through the verified remote D1 import path.
 * There is no manual BEGIN/COMMIT: D1 import owns rollback. SQLite exec alone
 * is not transactional; local tests must wrap execution in a transaction.
 * The final append-only audit records only the changed nonsecret facts.
 * A duplicate operation ID, audit outage, or changed account ID rolls back
 * provisioning, credentials, factor state, and session revocation together.
 */
export function operationalAccountSql(plan:OperationalAccountPlan):string {
  if(plan.role===DEFAULT_PLATFORM_ROLE)
    throw new BootstrapError("Refusing to bootstrap an ordinary account: those are created by signing up");
  if(plan.role==="admin"&&plan.sealedTotp===null)
    throw new BootstrapError("An administrator requires a sealed second factor");
  const audit=validateBootstrapAudit(plan.audit);
  if(!Number.isSafeInteger(plan.now)||plan.now<0)throw new BootstrapError("Invalid bootstrap timestamp");
  const username=quote(plan.username),email=quote(plan.email),id=quote(plan.id);
  const enrolled=plan.sealedTotp!==null;
  const totp=!enrolled
    ?"totp_secret=NULL,totp_enrolled_at=NULL,totp_last_used_step=NULL"
    :`totp_secret=${quote(plan.sealedTotp!)},totp_enrolled_at=${plan.now},totp_last_used_step=NULL`;
  return [
    // Guarded INSERT avoids partial-index conflict-target pitfalls.
    `INSERT INTO accounts(id,provider,subject,email,created_at,platform_role,username,email_verified_at)`,
    `SELECT ${id},'password',${email},${email},${plan.now},${quote(plan.role)},${username},${plan.now}`,
    `WHERE NOT EXISTS(SELECT 1 FROM accounts WHERE email=${email});`,
    `UPDATE accounts SET platform_role=${quote(plan.role)},username=${username},${totp}`,
    `WHERE id=${id} AND email=${email};`,
    `INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at)`,
    `SELECT id,${quote(plan.credential.algorithm)},${plan.credential.iterations},`,
    `${quote(plan.credential.salt)},${quote(plan.credential.hash)},${plan.now}`,
    `FROM accounts WHERE id=${id} AND email=${email}`,
    `ON CONFLICT(account_id) DO UPDATE SET algorithm=excluded.algorithm,`,
    `iterations=excluded.iterations,salt=excluded.salt,hash=excluded.hash,updated_at=excluded.updated_at;`,
    `UPDATE auth_sessions SET revoked_at=${plan.now},revoked_reason='password_changed'`,
    `WHERE revoked_at IS NULL AND account_id=${id};`,
    // actor_id=NULL is deliberate: CLI metadata is manual, not app authentication.
    // The scalar SELECT yields the actual row ID, or NULL (a NOT NULL failure)
    // if the ID pre-read before sealing is stale. Import rollback undoes all writes.
    // changes() is evaluated immediately after revocation, so the count is exact.
    `INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)`,
    `VALUES(${quote(`bootstrap:${audit.operationId}`)},NULL,'account.operational_provisioned',`,
    `(SELECT id FROM accounts WHERE id=${id} AND email=${email}),`,
    `json_object('source','trusted_manual_cli','operator',${quote(audit.operator)},`,
    `'reason',${quote(audit.reason)},'operationId',${quote(audit.operationId)},`,
    `'changedFacts',json_object('role',${quote(plan.role)},'username',${username},`,
    `'credentialReplaced',json('true'),`,
    `'factor',${quote(enrolled?"enrolled_or_replaced":"removed_or_absent")},`,
    `'totpReplayReset',json('true'),'sessionsRevoked',changes())),${plan.now});`,
  ].join("\n");
}

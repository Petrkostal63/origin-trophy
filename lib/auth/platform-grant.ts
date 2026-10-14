import { BootstrapError } from "./bootstrap-terminal.ts";
import { validateBootstrapAudit, type BootstrapAudit } from "./operational-account.ts";

/**
 * Granting and revoking the company-review platform roles (`reviewer`,
 * `operator` in `platform_roles`) through the trusted manual CLI
 * (scripts/grant-platform-role.ts).
 *
 * Until this existed there was no way at all to make a reviewer: the review
 * workspace (/review) and every approval endpoint check `platform_roles`, but
 * nothing in the product ever wrote to it, so a launch would have needed a raw
 * database edit before the first company could be approved (found by the local
 * end-to-end run of 2026-10-14). This is the narrow, audited replacement.
 *
 * It grants only to an account that already satisfies what the role checks at
 * use time (`requireVerifiedIdentity`): enabled, e-mail verified, and holding a
 * verified work-mailbox proof. The SQL is one remote D1 import, which owns
 * rollback: if the account does not qualify, the guarded INSERT/DELETE changes
 * nothing, the audit row's target resolves to NULL, its NOT NULL constraint
 * fails, and the import rolls back - so a refused grant leaves no trace but the
 * error, and an applied one never lacks its audit event.
 */
export const GRANTABLE_ROLES=["reviewer","operator"] as const;
export type GrantableRole=(typeof GRANTABLE_ROLES)[number];
export type PlatformGrantPlan={
  email:string;role:GrantableRole;action:"grant"|"revoke";now:number;audit:BootstrapAudit;
};

const quote=(value:string)=>`'${value.replace(/'/g,"''")}'`;
const EMAIL=/^[^\s@'"\\]{1,64}@[^\s@'"\\]{1,253}$/;

export function platformGrantSql(plan:PlatformGrantPlan):string {
  if(!(GRANTABLE_ROLES as readonly string[]).includes(plan.role))
    throw new BootstrapError(`--role must be one of ${GRANTABLE_ROLES.join(", ")}`);
  if(plan.action!=="grant"&&plan.action!=="revoke")throw new BootstrapError("Unknown action");
  const normalized=typeof plan.email==="string"?plan.email.trim().toLowerCase():"";
  if(!EMAIL.test(normalized))throw new BootstrapError("--email must be the account's sign-in e-mail");
  if(!Number.isSafeInteger(plan.now)||plan.now<0)throw new BootstrapError("Invalid timestamp");
  const audit=validateBootstrapAudit(plan.audit);
  const email=quote(normalized),role=quote(plan.role);
  const account=`(SELECT id FROM accounts WHERE lower(email)=${email} AND disabled_at IS NULL`
    +` AND email_verified_at IS NOT NULL AND work_email_verified_at IS NOT NULL)`;
  const change=plan.action==="grant"
    ?[`INSERT INTO platform_roles(account_id,role,created_at) SELECT ${account},${role},${plan.now}`,
      `WHERE ${account} IS NOT NULL AND NOT EXISTS(SELECT 1 FROM platform_roles WHERE account_id=${account} AND role=${role});`]
    :[`DELETE FROM platform_roles WHERE role=${role} AND account_id=(SELECT id FROM accounts WHERE lower(email)=${email});`];
  // The target is the account only when the end state actually holds: the role
  // present after a grant, absent after a revoke. Otherwise NULL, and the NOT
  // NULL audit column rolls the whole import back.
  const target=plan.action==="grant"
    ?`(SELECT account_id FROM platform_roles WHERE account_id=${account} AND role=${role})`
    :`(SELECT id FROM accounts WHERE lower(email)=${email} AND NOT EXISTS(SELECT 1 FROM platform_roles WHERE account_id=accounts.id AND role=${role}))`;
  return [
    ...change,
    `INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)`,
    `VALUES(${quote(`platform-role:${audit.operationId}`)},NULL,${quote(`platform_role.${plan.action === "grant" ? "granted" : "revoked"}`)},`,
    `${target},`,
    `json_object('source','trusted_manual_cli','operator',${quote(audit.operator)},'reason',${quote(audit.reason)},`,
    `'operationId',${quote(audit.operationId)},'role',${role}),${plan.now});`,
  ].join("\n");
}

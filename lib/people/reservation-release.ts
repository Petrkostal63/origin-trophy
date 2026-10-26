import { BootstrapError } from "../auth/bootstrap-terminal.ts";
import { validateBootstrapAudit, type BootstrapAudit } from "../auth/operational-account.ts";
import { cleanDisplayName, nameKey, NAME_MIN } from "./name-reservation.ts";

/**
 * Releasing a People name reservation through the trusted manual CLI
 * (scripts/release-name-reservation.ts), for impersonation reports.
 *
 * The row stays and only gets `released_at`, so its Founding Member ordinal is
 * never reissued and the name becomes free for its rightful holder. The name is
 * matched folded, as when it was reserved. One remote D1 import owns rollback:
 * with no active reservation under that name the UPDATE changes nothing, the
 * audit row's target resolves to NULL, its NOT NULL constraint fails, and the
 * import rolls back - so a release never lacks its audit event. The People
 * entry under that name, if any, is set back to rejected in the same import.
 */
export type ReleasePlan={displayName:string;now:number;audit:BootstrapAudit};

const quote=(value:string)=>`'${value.replace(/'/g,"''")}'`;

/** The folded key of the name an operator typed, or a refusal. */
export function releaseKey(displayName:unknown):string {
  const cleaned=cleanDisplayName(displayName);
  const key=cleaned?nameKey(cleaned):"";
  if(key.length<NAME_MIN)throw new BootstrapError("--name must be the reserved display name");
  return key;
}

export function reservationReleaseSql(plan:ReleasePlan):string {
  const key=quote(releaseKey(plan.displayName));
  if(!Number.isSafeInteger(plan.now)||plan.now<0)throw new BootstrapError("Invalid timestamp");
  const audit=validateBootstrapAudit(plan.audit);
  const released=`FROM person_name_reservations WHERE name_key=${key} AND released_at=${plan.now}`;
  return [
    `UPDATE person_name_reservations SET released_at=${plan.now} WHERE name_key=${key} AND released_at IS NULL;`,
    // A released name leaves its People entry too (review of #183, finding 1).
    `UPDATE person_profiles SET state='rejected',review_reason='The name was released after a report.',approved_day=NULL,`,
    `updated_at=${plan.now} WHERE reservation_id IN (SELECT id ${released});`,
    `INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)`,
    `VALUES(${quote(`name-release:${audit.operationId}`)},NULL,'person.name_released',`,
    `(SELECT account_id ${released}),`,
    `json_object('source','trusted_manual_cli','operator',${quote(audit.operator)},'reason',${quote(audit.reason)},`,
    `'operationId',${quote(audit.operationId)},'displayName',(SELECT display_name ${released}),`,
    `'foundingOrdinal',(SELECT founding_ordinal ${released})),${plan.now});`,
  ].join("\n");
}

import type { Database } from "../preseason/repository.ts";
import { DELETION_GRACE_PERIOD_MS } from "./lifecycle.ts";

/**
 * Account erasure after a deletion request (privacy policy §2: account data
 * "for the life of the account and 30 days after it is closed"; a People photo
 * "until it is replaced or the account is closed"). Runs once the 30-day
 * grace period has passed, for ordinary user accounts only.
 *
 * Removed: sign-in credentials, sessions, tokens, provider identities,
 * notification preferences, the People entry and photo bytes, company
 * memberships and work-email claims. Anonymised: the account's e-mail and
 * provider subject, the reserved People name, the person participant's
 * display name (made private and unranked). Kept, as the policy says:
 * payments, support, the ledger and the audit trail, which reference the
 * account id only.
 *
 * An account that is the only owner of a company is not erased: the company
 * would be left without an owner. It is reported as blocked until an operator
 * transfers ownership (npm run company:transfer-owner). Every erasure writes
 * one audit row, in the same batch, guarded by this run's own marker.
 */
export type ErasureResult={erased:number;blocked:number};

const SOLE_OWNER=`EXISTS (SELECT 1 FROM memberships m WHERE m.account_id=a.id AND m.role='owner'
  AND NOT EXISTS (SELECT 1 FROM memberships o WHERE o.company_id=m.company_id AND o.role='owner' AND o.account_id<>a.id))`;

export async function eraseDueAccounts(db:Database,now:number,limit=20):Promise<ErasureResult> {
  const due=(await db.prepare(`SELECT a.id,${SOLE_OWNER} AS soleOwner FROM accounts a
    WHERE a.lifecycle_state='deletion_requested' AND a.deletion_requested_at IS NOT NULL AND a.deletion_requested_at<=?
      AND a.platform_role='user' ORDER BY a.deletion_requested_at LIMIT ?`)
    .bind(now-DELETION_GRACE_PERIOD_MS,Math.min(Math.max(limit,1),100)).all<{id:string;soleOwner:number}>()).results;
  let erased=0,blocked=0;
  for(const row of due) {
    if(Number(row.soleOwner)){blocked++;continue;}
    const marker=crypto.randomUUID();
    const won=`EXISTS (SELECT 1 FROM accounts WHERE id=? AND lifecycle_state='deletion_completed' AND lifecycle_transition_id=?)`;
    const after=(sql:string,...bindings:unknown[])=>db.prepare(`${sql} AND ${won}`).bind(...bindings,row.id,marker);
    const [account]=await db.batch<{id:string}>([
      db.prepare(`UPDATE accounts SET lifecycle_state='deletion_completed',lifecycle_transition_id=?,
          email='deleted-'||id||'@accounts.invalid',subject='deleted:'||id,email_verified_at=NULL,work_email_verified_at=NULL
        WHERE id=? AND lifecycle_state='deletion_requested' AND deletion_requested_at<=? AND platform_role='user' RETURNING id`)
        .bind(marker,row.id,now-DELETION_GRACE_PERIOD_MS),
      after("DELETE FROM account_credentials WHERE account_id=?",row.id),
      after("DELETE FROM auth_sessions WHERE account_id=?",row.id),
      after("DELETE FROM auth_tokens WHERE account_id=?",row.id),
      after("DELETE FROM account_identities WHERE account_id=?",row.id),
      after("DELETE FROM account_notification_preferences WHERE account_id=?",row.id),
      after("DELETE FROM person_portraits WHERE account_id=?",row.id),
      after("DELETE FROM person_profiles WHERE account_id=?",row.id),
      after(`UPDATE person_name_reservations SET released_at=COALESCE(released_at,?),display_name='Deleted',
        name_key='deleted'||substr(replace(id,'-',''),1,30) WHERE account_id=?`,now,row.id),
      after(`UPDATE participants SET display_name='Deleted',publication_state='private',ranking_eligible=0,updated_at=?
        WHERE id IN (SELECT participant_id FROM person_participants WHERE owner_account_id=?)`,now,row.id),
      after("DELETE FROM business_work_email_claims WHERE account_id=?",row.id),
      after("DELETE FROM memberships WHERE account_id=?",row.id),
      db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,NULL,'account.erased',?,?,? WHERE ${won}`)
        .bind(`erasure:${marker}`,row.id,JSON.stringify({retained:["payments","support","ledger","audit"]}),now,row.id,marker),
    ]);
    if(account?.results.length)erased++;
  }
  return {erased,blocked};
}

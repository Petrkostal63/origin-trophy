import type { Database } from "../preseason/repository.ts";

/**
 * Sending a failed application mail again (P0.7: "email failure visibility and
 * safe resend"). An operator puts a parked `application_mail_outbox` row back
 * to pending; the mail Worker's normal sweep sends it.
 *
 * Only application mail can be resent this way. It carries no secret and is
 * rendered from the row alone, so a resend repeats the same message under the
 * same delivery key. Account mail (verification, password reset) and waitlist
 * confirmations carry links that expire; the person asks for a fresh one
 * themselves, and an operator must never revive an old token.
 *
 * Refused, and nothing written, when the row is not failed, its address is
 * suppressed (bounced or blocked by the provider), its account is disabled, or
 * the caller is not an enabled operator with a proved work mailbox. The requeue
 * and its audit event are one batch; the audit row is written only when the
 * requeue happened, so a refused or repeated call leaves no trace but the
 * error.
 */
export const MAX_RESEND_REASON=500;
export type FailedMail={id:string;purpose:string;companyName:string;recipientEmail:string;attempts:number;failedAt:number};
export type ResendResult={status:"requeued"}|{status:"rejected";reason:"forbidden"|"invalid_request"|"not_found"};

const OPERATOR=`EXISTS (SELECT 1 FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
  WHERE pr.account_id=? AND pr.role='operator' AND a.disabled_at IS NULL AND a.work_email_verified_at IS NOT NULL)`;
/** What may be resent, for a row named by `row` (an alias, or the table itself in an UPDATE). */
const resendable=(row:string)=>`${row}.state='failed'
  AND lower(${row}.recipient_email) NOT IN (SELECT email FROM mail_suppressions WHERE reason IN ('bounced','suppressed'))
  AND ${row}.account_id NOT IN (SELECT id FROM accounts WHERE disabled_at IS NOT NULL)`;

export class FailedMailService {
  readonly #db:Database;
  constructor(db:Database){this.#db=db;}

  /** Failed application mail that may be resent, newest first. Operator only. */
  async list(accountId:string,limit=20):Promise<FailedMail[]> {
    const allowed=await this.#db.prepare(`SELECT ${OPERATOR} AS ok`).bind(accountId).first<{ok:number}>();
    if(!allowed?.ok)throw new Error("Platform access denied");
    const rows=await this.#db.prepare(`SELECT o.id,o.purpose,o.company_name AS companyName,o.recipient_email AS recipientEmail,
        o.attempts,o.updated_at AS failedAt FROM application_mail_outbox o WHERE ${resendable("o")}
      ORDER BY o.updated_at DESC,o.id LIMIT ?`).bind(Math.min(Math.max(limit,1),100)).all<FailedMail>();
    return rows.results.map(row=>({...row,attempts:Number(row.attempts),failedAt:Number(row.failedAt)}));
  }

  async resend(accountId:string,outboxId:unknown,reason:unknown,now:number):Promise<ResendResult> {
    if(typeof outboxId!=="string"||!/^[A-Za-z0-9:_-]{1,128}$/.test(outboxId)||typeof reason!=="string")
      return {status:"rejected",reason:"invalid_request"};
    const text=reason.trim();
    if(!text||text.length>MAX_RESEND_REASON||/[\u0000-\u001f\u007f]/.test(text))return {status:"rejected",reason:"invalid_request"};
    const allowed=await this.#db.prepare(`SELECT ${OPERATOR} AS ok`).bind(accountId).first<{ok:number}>();
    if(!allowed?.ok)return {status:"rejected",reason:"forbidden"};
    const auditId=`mail-resend:${crypto.randomUUID()}`;
    const results=await this.#db.batch<{id:string}>([
      this.#db.prepare(`UPDATE application_mail_outbox SET state='pending',attempts=0,last_error_at=NULL,updated_at=?
        WHERE id=? AND ${resendable("application_mail_outbox")} AND ${OPERATOR} RETURNING id`).bind(now,outboxId,accountId),
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'mail.resend_requested',?,json_object('outbox','application_mail_outbox','reason',?),? WHERE changes()=1`)
        .bind(auditId,accountId,outboxId,text,now),
    ]);
    return results[0].results.length===1?{status:"requeued"}:{status:"rejected",reason:"not_found"};
  }
}

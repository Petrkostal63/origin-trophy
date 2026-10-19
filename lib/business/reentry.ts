import type { Database } from "../preseason/repository.ts";
import { CompanyWorkflow } from "../preseason/company-workflow.ts";
import { CHECKOUT_CAMPAIGN, lostDisputeOrder, lostMinorOf, type CheckoutMode } from "./checkout.ts";
import { BLOCKED_PAGE_LIMIT } from "./reentry-limits.ts";

/**
 * Operator approval for a company to check out again after it LOST a bank
 * dispute (founder decision, 2026-10-05: refunds only on request, disputes
 * accepted rather than contested, and re-entry after a lost dispute only when an
 * operator approves it, on the record).
 *
 * The block itself is derived (`lostDisputeOrder` in checkout.ts, from the lost
 * amount the reconciler records on each payment state); this stores only the
 * approval - per order and the lost amount it covered, so a further loss on the
 * same order blocks again - and the audit row that explains it. Approving moves no money and grants no support, rank or place:
 * it only lets the company start a new checkout, which still pays, and is still
 * confirmed, like any other.
 *
 * Authorization is the platform operator role, checked inside the writing
 * statement itself - an enabled account with a proved work mailbox, who is not a
 * member of the company - so a role removed between the page and the click
 * writes nothing.
 */
export const MAX_REENTRY_NOTE=2000;

export type BlockedCompany={companyId:string;companyName:string;domain:string;disputeOrderId:string;
  amountMinor:number;currency:string;lostAt:number};

export type ReentryResult=
  |{status:"approved"|"already_approved";disputeOrderId:string}
  |{status:"rejected";reason:"forbidden"|"invalid_request"|"not_found"|"own_company"};

export const OPERATOR_MAY_ACT=`(EXISTS (SELECT 1 FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
    WHERE pr.account_id=? AND pr.role='operator' AND a.disabled_at IS NULL AND a.lifecycle_state='active' AND a.work_email_verified_at IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.account_id=? AND m.company_id=?))`;

// The same test-provider campaign scope applies to entry and top-up disputes.
const REENTRY_ORDER_SCOPE="lost.campaign_id=? AND lost.mode=? AND lost.kind IN ('entry','topup')";
const REENTRY_AUDIT_DETAILS="json_object('disputeOrderId',ap.dispute_order_id,'lostMinor',ap.lost_minor,'note',ap.note)";
const REENTRY_AUDIT_MATCH=`a.id='reentry-approved:'||ap.dispute_order_id||':'||ap.lost_minor
  AND a.actor_id=ap.approved_by AND a.action='company.reentry_approved' AND a.target_id=ap.company_id
  AND a.details_json=${REENTRY_AUDIT_DETAILS} AND a.created_at=ap.approved_at`;

const identifierLike=(value:unknown):value is string=>
  typeof value==="string"&&value.length>0&&value.length<=100&&/^[A-Za-z0-9_-]+$/.test(value);

export class CompanyReentryService {
  readonly #db:Database;
  readonly #mode:CheckoutMode;
  constructor(db:Database,mode:CheckoutMode="test") { this.#db=db; this.#mode=mode; }

  /** Companies with a lost dispute still awaiting approval, oldest first. Throws "Platform access denied" for a non-operator. */
  async blocked(accountId:string):Promise<BlockedCompany[]> {
    await new CompanyWorkflow(this.#db).platformAccess(accountId,"operator");
    const {results}=await this.#db.prepare(`SELECT c.id AS companyId,c.name AS companyName,c.domain,
      lost.id AS disputeOrderId,${lostMinorOf("lost")} AS amountMinor,lost.currency,
      (SELECT MAX(pe.occurred_at) FROM payment_events pe WHERE pe.order_id=lost.id) AS lostAt
      FROM payment_orders lost JOIN companies c ON c.id=lost.company_id
      WHERE ${REENTRY_ORDER_SCOPE} AND ${lostDisputeOrder("lost")}
        AND NOT EXISTS (SELECT 1 FROM company_reentry_approvals ap WHERE ap.dispute_order_id=lost.id
          AND ap.company_id=lost.company_id AND ap.lost_minor>=${lostMinorOf("lost")})
      ORDER BY lostAt,lost.id LIMIT ${BLOCKED_PAGE_LIMIT}`).bind(CHECKOUT_CAMPAIGN,this.#mode).all<BlockedCompany>();
    return results;
  }

  /**
   * Approves re-entry for one lost dispute. The approval and its audit row are
   * one batch; a fresh permit carries the guards (operator, a dispute that
   * really is lost for this company), so a refused call writes nothing. A second
   * approval of the same dispute (same lost amount) changes nothing and keeps
   * the first approver; a dispute that has lost more since needs a new one.
   */
  async approve(accountId:string,companyId:unknown,disputeOrderId:unknown,note:unknown,now:number):Promise<ReentryResult> {
    if(!identifierLike(companyId)||!identifierLike(disputeOrderId)||typeof note!=="string")
      return {status:"rejected",reason:"invalid_request"};
    const text=note.trim();
    if(!text||text.length>MAX_REENTRY_NOTE)return {status:"rejected",reason:"invalid_request"};
    // Capture the amount, then recheck it together with authority in the batch.
    const lostNow=await this.#db.prepare(`SELECT ${lostMinorOf("lost")} AS lostMinor FROM payment_orders lost
      WHERE lost.id=? AND lost.company_id=? AND ${REENTRY_ORDER_SCOPE}`)
      .bind(disputeOrderId,companyId,CHECKOUT_CAMPAIGN,this.#mode).first<{lostMinor:number}>();
    const operator=await this.#db.prepare(`SELECT ${OPERATOR_MAY_ACT} AS allowed`)
      .bind(accountId,accountId,companyId).first<{allowed:number}>();
    if(!operator?.allowed||!lostNow||lostNow.lostMinor<=0)return this.#refusal(accountId,companyId);
    const lost=lostNow.lostMinor;
    const mutationId=crypto.randomUUID();
    const authorized="EXISTS (SELECT 1 FROM mutation_authorization_guards WHERE id=?)";
    const authorizationId=`reentry:${mutationId}:authorized`;
    const winnerId=`reentry:${mutationId}:won`;
    const integrityId=`reentry:${mutationId}:audited`;
    const coverage=`ap.dispute_order_id=? AND ap.company_id=? AND ap.lost_minor=(
      SELECT MIN(covered.lost_minor) FROM company_reentry_approvals covered
      WHERE covered.dispute_order_id=ap.dispute_order_id AND covered.company_id=ap.company_id AND covered.lost_minor>=?)`;
    // Replays also traverse this batch: current operator standing and the
    // caller's original mutationDatabase session may not be bypassed by a read.
    const results=await this.#db.batch<{id:string}>([
      this.#db.prepare(`INSERT INTO mutation_authorization_guards(id,allowed)
        SELECT ?,1 FROM payment_orders lost WHERE lost.id=? AND lost.company_id=? AND ${REENTRY_ORDER_SCOPE}
          AND ${lostDisputeOrder("lost")} AND ${lostMinorOf("lost")}=? AND ${OPERATOR_MAY_ACT} RETURNING id`)
        .bind(authorizationId,disputeOrderId,companyId,CHECKOUT_CAMPAIGN,this.#mode,lost,accountId,accountId,companyId),
      this.#db.prepare(`INSERT INTO company_reentry_approvals(dispute_order_id,lost_minor,company_id,approved_by,approved_at,note)
        SELECT ?,?,?,?,?,? WHERE ${authorized}
          AND NOT EXISTS (SELECT 1 FROM company_reentry_approvals ap
            WHERE ap.dispute_order_id=? AND ap.company_id=? AND ap.lost_minor>=?)
        ON CONFLICT(dispute_order_id,lost_minor) DO NOTHING RETURNING dispute_order_id AS id`)
        .bind(disputeOrderId,lost,companyId,accountId,now,text,authorizationId,disputeOrderId,companyId,lost),
      // Capture only this insertion's win; an existing approval is never a
      // permit to create or repair an audit under a stale caller's authority.
      this.#db.prepare("INSERT INTO mutation_authorization_guards(id,allowed) SELECT ?,1 WHERE changes()=1")
        .bind(winnerId),
      // A conflicting deterministic audit id MUST fail and roll the new
      // approval back. Canonical retries skip this because they did not win.
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,ap.approved_by,'company.reentry_approved',ap.company_id,${REENTRY_AUDIT_DETAILS},ap.approved_at
        FROM company_reentry_approvals ap WHERE ap.dispute_order_id=? AND ap.company_id=? AND ap.lost_minor=? AND ${authorized}`)
        .bind(`reentry-approved:${disputeOrderId}:${lost}`,disputeOrderId,companyId,lost,winnerId),
      // Validate the complete canonical pair even on replay. NULL violates
      // the guard table's NOT NULL key and rolls the batch back on a missing
      // or mismatched audit; it stays distinct from the session's CHECK error.
      this.#db.prepare(`INSERT INTO mutation_authorization_guards(id,allowed)
        SELECT CASE WHEN EXISTS (SELECT 1 FROM company_reentry_approvals ap WHERE ${coverage}
          AND EXISTS (SELECT 1 FROM audit_events a WHERE ${REENTRY_AUDIT_MATCH})) THEN ? ELSE NULL END,1
        WHERE ${authorized}`)
        .bind(disputeOrderId,companyId,lost,integrityId,authorizationId),
      this.#db.prepare("DELETE FROM mutation_authorization_guards WHERE id IN (?,?,?)")
        .bind(authorizationId,winnerId,integrityId),
    ]);
    if(!results[0].results.length)return this.#refusal(accountId,companyId);
    return {status:results[1].results.length?"approved":"already_approved",disputeOrderId};
  }

  /** Why nothing was written, for the operator: never more than the role already shows. */
  async #refusal(accountId:string,companyId:string):Promise<ReentryResult> {
    const member=await this.#db.prepare("SELECT 1 AS own FROM memberships WHERE account_id=? AND company_id=?")
      .bind(accountId,companyId).first();
    const operator=await this.#db.prepare(`SELECT 1 AS yes FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
      WHERE pr.account_id=? AND pr.role='operator' AND a.disabled_at IS NULL AND a.lifecycle_state='active' AND a.work_email_verified_at IS NOT NULL`)
      .bind(accountId).first();
    if(!operator)return {status:"rejected",reason:"forbidden"};
    return {status:"rejected",reason:member?"own_company":"not_found"};
  }
}

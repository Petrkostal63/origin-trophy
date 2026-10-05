import type { Database } from "../preseason/repository.ts";
import { CompanyWorkflow } from "../preseason/company-workflow.ts";
import { CHECKOUT_CAMPAIGN, CHECKOUT_MODE, lostDisputeOrder, lostMinorOf } from "./checkout.ts";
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
    WHERE pr.account_id=? AND pr.role='operator' AND a.disabled_at IS NULL AND a.work_email_verified_at IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.account_id=? AND m.company_id=?))`;

const identifierLike=(value:unknown):value is string=>
  typeof value==="string"&&value.length>0&&value.length<=100&&/^[A-Za-z0-9_-]+$/.test(value);

export class CompanyReentryService {
  readonly #db:Database;
  constructor(db:Database) { this.#db=db; }

  /** Companies with a lost dispute still awaiting approval, oldest first. Throws "Platform access denied" for a non-operator. */
  async blocked(accountId:string):Promise<BlockedCompany[]> {
    await new CompanyWorkflow(this.#db).platformAccess(accountId,"operator");
    const {results}=await this.#db.prepare(`SELECT c.id AS companyId,c.name AS companyName,c.domain,
      lost.id AS disputeOrderId,${lostMinorOf("lost")} AS amountMinor,lost.currency,
      (SELECT MAX(pe.occurred_at) FROM payment_events pe WHERE pe.order_id=lost.id) AS lostAt
      FROM payment_orders lost JOIN companies c ON c.id=lost.company_id
      WHERE lost.campaign_id=? AND lost.mode=? AND lost.kind='entry' AND ${lostDisputeOrder("lost")}
        AND NOT EXISTS (SELECT 1 FROM company_reentry_approvals ap WHERE ap.dispute_order_id=lost.id
          AND ap.company_id=lost.company_id AND ap.lost_minor>=${lostMinorOf("lost")})
      ORDER BY lostAt,lost.id LIMIT ${BLOCKED_PAGE_LIMIT}`).bind(CHECKOUT_CAMPAIGN,CHECKOUT_MODE).all<BlockedCompany>();
    return results;
  }

  /**
   * Approves re-entry for one lost dispute. The approval and its audit row are
   * one batch; the first statement carries the guards (operator, a dispute that
   * really is lost for this company), so a refused call writes nothing. A second
   * approval of the same dispute (same lost amount) changes nothing and keeps
   * the first approver; a dispute that has lost more since needs a new one.
   */
  async approve(accountId:string,companyId:unknown,disputeOrderId:unknown,note:unknown,now:number):Promise<ReentryResult> {
    if(!identifierLike(companyId)||!identifierLike(disputeOrderId)||typeof note!=="string")
      return {status:"rejected",reason:"invalid_request"};
    const text=note.trim();
    if(!text||text.length>MAX_REENTRY_NOTE)return {status:"rejected",reason:"invalid_request"};
    // What the order has lost so far; an approval covers exactly this amount.
    const lostNow=await this.#db.prepare(`SELECT ${lostMinorOf("lost")} AS lostMinor FROM payment_orders lost
      WHERE lost.id=? AND lost.company_id=? AND lost.kind='entry'`).bind(disputeOrderId,companyId).first<{lostMinor:number}>();
    const covered=(lostMinor:number)=>this.#db.prepare(`SELECT approved_by AS approvedBy FROM company_reentry_approvals
      WHERE dispute_order_id=? AND company_id=? AND lost_minor>=?`).bind(disputeOrderId,companyId,lostMinor).first<{approvedBy:string}>();
    const operator=await this.#db.prepare(`SELECT ${OPERATOR_MAY_ACT} AS allowed`)
      .bind(accountId,accountId,companyId).first<{allowed:number}>();
    if(!operator?.allowed)return this.#refusal(accountId,companyId);
    if(!lostNow||lostNow.lostMinor<=0)return this.#refusal(accountId,companyId);
    const lost=lostNow.lostMinor;
    if(await covered(lost))return {status:"already_approved",disputeOrderId};
    await this.#db.batch([
      this.#db.prepare(`INSERT OR IGNORE INTO company_reentry_approvals(dispute_order_id,lost_minor,company_id,approved_by,approved_at,note)
        SELECT lost.id,?,lost.company_id,?,?,? FROM payment_orders lost
        WHERE lost.id=? AND lost.company_id=? AND lost.kind='entry' AND ${lostDisputeOrder("lost")} AND ${lostMinorOf("lost")}=?
          AND ${OPERATOR_MAY_ACT}`)
        .bind(lost,accountId,now,text,disputeOrderId,companyId,lost,accountId,accountId,companyId),
      // Written from the approval row, with a deterministic id: the audit trail
      // names whoever approved first, once, however often this is repeated.
      this.#db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,ap.approved_by,'company.reentry_approved',ap.company_id,
          json_object('disputeOrderId',ap.dispute_order_id,'lostMinor',ap.lost_minor,'note',ap.note),ap.approved_at
        FROM company_reentry_approvals ap WHERE ap.dispute_order_id=? AND ap.lost_minor=?`)
        .bind(`reentry-approved:${disputeOrderId}:${lost}`,disputeOrderId,lost),
    ]);
    // Written by this call, or by one that raced it: either way it now exists.
    if(await covered(lost))return {status:"approved",disputeOrderId};
    return this.#refusal(accountId,companyId);
  }

  /** Why nothing was written, for the operator: never more than the role already shows. */
  async #refusal(accountId:string,companyId:string):Promise<ReentryResult> {
    const member=await this.#db.prepare("SELECT 1 AS own FROM memberships WHERE account_id=? AND company_id=?")
      .bind(accountId,companyId).first();
    const operator=await this.#db.prepare(`SELECT 1 AS yes FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
      WHERE pr.account_id=? AND pr.role='operator' AND a.disabled_at IS NULL AND a.work_email_verified_at IS NOT NULL`)
      .bind(accountId).first();
    if(!operator)return {status:"rejected",reason:"forbidden"};
    return {status:"rejected",reason:member?"own_company":"not_found"};
  }
}

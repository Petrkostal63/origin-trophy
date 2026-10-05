import type { Database } from "../preseason/repository.ts";
import { CompanyWorkflow } from "../preseason/company-workflow.ts";
import { CHECKOUT_CAMPAIGN, CHECKOUT_MODE, CHECKOUT_SETTLE_MS, DAY_MS } from "./checkout.ts";
import { OPERATOR_MAY_ACT } from "./reentry.ts";
import { MAX_TOPUP_CAP_NOTE, TOPUP_CAP_EXCEPTION_MAX_CAP, TOPUP_CAP_EXCEPTION_MAX_HOURS, TOPUP_CAP_PAGE_LIMIT, TOPUP_DAILY_CAP } from "./topup-cap-limits.ts";

/**
 * The daily cap on top-ups (founder decision, issue #6, 2026-10-05): a company
 * may have at most TOPUP_DAILY_CAP top-up orders that hold or have received
 * confirmed money in any rolling 24 hours - protection against card testing
 * through repeated small successful payments. It is separate from, and in
 * addition to, the limit of three UNPAID checkout attempts a day
 * (CHECKOUT_DAILY_LIMIT, shared with the entry); the entry checkout is not
 * subject to this cap at all.
 *
 * What counts ("used"), precisely. A `kind='topup'` order of this company,
 * campaign and mode, created in the last DAY_MS (rolling, measured from the
 * order's created_at), that is either
 *   (a) CONFIRMED: it has a payment_events row with confirmed_minor>0 (the same
 *       fact UNPAID_ATTEMPT reads; cumulative and never deleted, so a paid
 *       top-up later refunded or lost still counts), or
 *   (b) IN FLIGHT: it has no confirmed money yet but may still get some - its
 *       provider session was not closed (provider_closed_at IS NULL), it has not
 *       been ended for longer than the settling window (expires_at is later than
 *       now - CHECKOUT_SETTLE_MS), and it is either still open (expires_at>now)
 *       or has a provider session that may yet be paid and confirmed late.
 * So three top-ups open or settling at once cannot exceed the cap, and an order
 * that ended unpaid (closed, or expired and past its settling window) frees its
 * place. An in-flight order that is later paid keeps its place (it becomes
 * confirmed); one that ends unpaid gives it back. Evaluated inside INSERT_TOPUP
 * (race-safe, one statement) and in the quote.
 *
 * The EFFECTIVE cap is max(TOPUP_DAILY_CAP, cap of any operator exception that
 * is active at that instant: starts_at <= now < ends_at). An exception can only
 * raise the cap, and ends by expiring.
 */
export { TOPUP_DAILY_CAP, TOPUP_CAP_EXCEPTION_MAX_CAP, TOPUP_CAP_EXCEPTION_MAX_HOURS, MAX_TOPUP_CAP_NOTE, TOPUP_CAP_PAGE_LIMIT };

/**
 * Top-up orders counted toward the cap, for the company named by `company`
 * (a "?" placeholder or a column reference). Bindings, in order: [company, only
 * when `company` is "?"], campaign, mode, now-DAY_MS, now-CHECKOUT_SETTLE_MS, now
 * - see `topupUsedBindings`.
 */
export const topupUsedSql=(company:string)=>`(SELECT COUNT(*) FROM payment_orders tc WHERE tc.company_id=${company}
  AND tc.campaign_id=? AND tc.mode=? AND tc.kind='topup' AND tc.created_at>?
  AND (EXISTS (SELECT 1 FROM payment_events tce WHERE tce.order_id=tc.id AND tce.confirmed_minor>0)
    OR (tc.provider_closed_at IS NULL AND tc.expires_at>? AND (tc.expires_at>? OR tc.provider_checkout_id IS NOT NULL))))`;
export const topupUsedBindings=(now:number)=>[CHECKOUT_CAMPAIGN,CHECKOUT_MODE,now-DAY_MS,now-CHECKOUT_SETTLE_MS,now];

/** max(default, any active exception's cap) for the company named by `company`. Bindings: [company ("?" only), now, now] - see `topupCapBindings`. */
export const topupEffectiveCapSql=(company:string)=>`MAX(${TOPUP_DAILY_CAP},COALESCE((SELECT MAX(tx.cap)
  FROM company_topup_cap_exceptions tx WHERE tx.company_id=${company} AND tx.starts_at<=? AND tx.ends_at>?),0))`;

/** The single-statement guard: fewer than the effective cap are used. Bindings: company, ...topupUsedBindings, company, now, now. */
export const TOPUP_UNDER_CAP=`${topupUsedSql("?")}<${topupEffectiveCapSql("?")}`;
export const topupUnderCapBindings=(companyId:string,now:number)=>[companyId,...topupUsedBindings(now),companyId,now,now];

export type TopupCapStanding={used:number;cap:number};
/** Where the company stands against its cap right now. */
export async function topupCapStanding(db:Database,companyId:string,now:number):Promise<TopupCapStanding> {
  const row=await db.prepare(`SELECT ${topupUsedSql("?")} AS used,${topupEffectiveCapSql("?")} AS cap`)
    .bind(companyId,...topupUsedBindings(now),companyId,now,now).first<{used:number;cap:number}>();
  return {used:Number(row?.used??0),cap:Number(row?.cap??TOPUP_DAILY_CAP)};
}

export type CapCompany={companyId:string;companyName:string;domain:string;used:number;cap:number;
  exceptionCap:number|null;exceptionEndsAt:number|null};

export type GrantResult=
  |{status:"granted"|"already_granted";exceptionId:string}
  |{status:"rejected";reason:"forbidden"|"invalid_request"|"not_found"|"own_company"};

const identifierLike=(value:unknown):value is string=>
  typeof value==="string"&&value.length>0&&value.length<=100&&/^[A-Za-z0-9_-]+$/.test(value);

export class TopupCapService {
  readonly #db:Database;
  constructor(db:Database) { this.#db=db; }

  /**
   * Companies near (one below) or at their cap in the last 24 hours, or holding
   * an active exception, fullest first. Throws "Platform access denied" for a
   * non-operator.
   */
  async nearCap(accountId:string,now:number):Promise<CapCompany[]> {
    await new CompanyWorkflow(this.#db).platformAccess(accountId,"operator");
    const exceptionAt="(SELECT MAX(ax.cap) FROM company_topup_cap_exceptions ax WHERE ax.company_id=c.id AND ax.starts_at<=? AND ax.ends_at>?)";
    const {results}=await this.#db.prepare(`SELECT * FROM (SELECT c.id AS companyId,c.name AS companyName,c.domain,
        ${topupUsedSql("c.id")} AS used,${topupEffectiveCapSql("c.id")} AS cap,
        ${exceptionAt} AS exceptionCap,
        (SELECT MAX(ex.ends_at) FROM company_topup_cap_exceptions ex WHERE ex.company_id=c.id AND ex.starts_at<=? AND ex.ends_at>?) AS exceptionEndsAt
      FROM companies c WHERE EXISTS (SELECT 1 FROM payment_orders po WHERE po.company_id=c.id AND po.campaign_id=? AND po.mode=?
          AND po.kind='topup' AND po.created_at>?)
        OR EXISTS (SELECT 1 FROM company_topup_cap_exceptions xe WHERE xe.company_id=c.id AND xe.starts_at<=? AND xe.ends_at>?))
      WHERE used>=cap-1 OR exceptionCap IS NOT NULL
      ORDER BY (used>=cap) DESC,used DESC,companyName,companyId LIMIT ${TOPUP_CAP_PAGE_LIMIT}`)
      .bind(...topupUsedBindings(now),now,now,now,now,now,now,CHECKOUT_CAMPAIGN,CHECKOUT_MODE,now-DAY_MS,now,now).all<CapCompany>();
    return results.map(row=>({...row,used:Number(row.used),cap:Number(row.cap),
      exceptionCap:row.exceptionCap===null?null:Number(row.exceptionCap),
      exceptionEndsAt:row.exceptionEndsAt===null?null:Number(row.exceptionEndsAt)}));
  }

  /**
   * Grants a time-limited exception: the company's cap becomes `cap` (never
   * lower than the default) from now for `hours`. The exception and its audit
   * row are one batch; the first statement carries the guards (operator who is
   * not a member of the company, an existing company), so a refused call writes
   * nothing. `requestId` is the caller's idempotency key: repeating a request
   * with the same key changes nothing and keeps the first grant (and its one
   * audit row, whose id is derived from it).
   */
  async grant(accountId:string,input:{companyId:unknown;cap:unknown;hours:unknown;note:unknown;requestId:unknown},now:number):Promise<GrantResult> {
    const {companyId,cap,hours,note,requestId}=input;
    if(!identifierLike(companyId)||!identifierLike(requestId)||typeof note!=="string"
      ||typeof cap!=="number"||!Number.isSafeInteger(cap)||cap<=TOPUP_DAILY_CAP||cap>TOPUP_CAP_EXCEPTION_MAX_CAP
      ||typeof hours!=="number"||!Number.isSafeInteger(hours)||hours<1||hours>TOPUP_CAP_EXCEPTION_MAX_HOURS)
      return {status:"rejected",reason:"invalid_request"};
    const text=note.trim();
    if(!text||text.length>MAX_TOPUP_CAP_NOTE)return {status:"rejected",reason:"invalid_request"};
    const id=`topup-cap:${requestId}`;
    const existing=()=>this.#db.prepare("SELECT company_id AS companyId FROM company_topup_cap_exceptions WHERE id=?").bind(id).first<{companyId:string}>();
    const operator=await this.#db.prepare(`SELECT ${OPERATOR_MAY_ACT} AS allowed`).bind(accountId,accountId,companyId).first<{allowed:number}>();
    if(!operator?.allowed)return this.#refusal(accountId,companyId);
    const prior=await existing();
    // The key belongs to a grant for another company: never reported as this one's.
    if(prior)return prior.companyId===companyId?{status:"already_granted",exceptionId:id}:{status:"rejected",reason:"invalid_request"};
    await this.#db.batch([
      this.#db.prepare(`INSERT OR IGNORE INTO company_topup_cap_exceptions(id,company_id,cap,starts_at,ends_at,granted_by,note,created_at)
        SELECT ?,c.id,?,?,?,?,?,? FROM companies c WHERE c.id=? AND ${OPERATOR_MAY_ACT}`)
        .bind(id,cap,now,now+hours*60*60*1000,accountId,text,now,companyId,accountId,accountId,companyId),
      // Written from the exception row, with a deterministic id: one audit row per grant, however often it is repeated.
      this.#db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,x.granted_by,'company.topup_cap_exception_granted',x.company_id,
          json_object('exceptionId',x.id,'cap',x.cap,'startsAt',x.starts_at,'endsAt',x.ends_at,'note',x.note),x.created_at
        FROM company_topup_cap_exceptions x WHERE x.id=?`)
        .bind(`topup-cap-granted:${id}`,id),
    ]);
    const written=await existing();
    if(written?.companyId===companyId)return {status:"granted",exceptionId:id};
    return this.#refusal(accountId,companyId);
  }

  /** Why nothing was written, for the operator: never more than the role already shows. */
  async #refusal(accountId:string,companyId:string):Promise<GrantResult> {
    const member=await this.#db.prepare("SELECT 1 AS own FROM memberships WHERE account_id=? AND company_id=?")
      .bind(accountId,companyId).first();
    const operator=await this.#db.prepare(`SELECT 1 AS yes FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
      WHERE pr.account_id=? AND pr.role='operator' AND a.disabled_at IS NULL AND a.work_email_verified_at IS NOT NULL`)
      .bind(accountId).first();
    if(!operator)return {status:"rejected",reason:"forbidden"};
    return {status:"rejected",reason:member?"own_company":"not_found"};
  }
}

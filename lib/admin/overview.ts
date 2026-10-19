import type { Database } from "../preseason/repository.ts";
import { CompanyWorkflow } from "../preseason/company-workflow.ts";
import { AUTO_APPROVALS_PER_DAY } from "../business/auto-review.ts";

/**
 * The operating overview (founder, 19 October 2026: "one place with everything
 * about the site"): what is waiting for a decision, what the automatic review
 * refused and why, how verification was reached, who has signed up, and the
 * money.
 *
 * It only reads. Every number here is also reachable through the surface that
 * owns it, and nothing on this page can change anything: the decisions are
 * still made in the review queue, which authorises each write for itself.
 *
 * Two roles, because they are two different privileges:
 *
 * - `reviewer` sees the application and verification sections. That is the
 *   role that already decides which companies are listed, and it already sees
 *   every application in the queue.
 * - `money` is for `operator` only. A reviewer deciding companies has no
 *   reason to see revenue, and the two roles are granted separately through
 *   the audited terminal ceremony in scripts/grant-platform-role.ts.
 *
 * Both are read from `platform_roles` through `platformAccess`, the same guard
 * the review queue and the operator surfaces use, so a disabled account loses
 * the page with everything else.
 */

export type ApplicationCounts={draft:number;submitted:number;underReview:number;changesRequested:number;
  accepted:number;rejected:number;withdrawn:number};
export type RefusedApplication={companyName:string;country:string;at:number;failed:{name:string;detail:string}[];
  unknown:{name:string;detail:string}[]};
export type VerificationCounts={review:number;register:number;domain:number};
export type AutomationState={approvedToday:number;cap:number;waiting:number;givingUp:number};
export type PeopleCounts={reservations:number;waitlistConfirmed:number;waitlistPending:number};
export type MoneyTotals={confirmedMinor:number;currency:string;supporters:number;
  openOrders:number;disputedMinor:number}[];

export type Overview={
  applications:ApplicationCounts;
  refused:RefusedApplication[];
  verification:VerificationCounts;
  automation:AutomationState;
  people:PeopleCounts;
  /** Null when the viewer is a reviewer without the operator role. */
  money:MoneyTotals|null;
};

const count=(rows:{state:string;n:number}[],state:string):number=>
  Number(rows.find(row=>row.state===state)?.n??0);

type Signal={name:string;passed:boolean|null;detail:string};
const signalsOf=(json:string|null):Signal[]=>{
  try {
    const parsed=JSON.parse(json??"")as{signals?:unknown};
    return Array.isArray(parsed.signals)?parsed.signals.filter((signal):signal is Signal=>
      typeof signal==="object"&&signal!==null&&typeof (signal as Signal).name==="string"
      &&typeof (signal as Signal).detail==="string"):[];
  } catch { return []; }
};

export class OverviewService {
  readonly #db:Database;
  constructor(db:Database){this.#db=db;}

  /** Throws "Platform access denied" for anyone without the reviewer role. */
  async read(accountId:string,now:number):Promise<Overview> {
    const workflow=new CompanyWorkflow(this.#db);
    await workflow.platformAccess(accountId,"reviewer");
    const operator=await workflow.platformAccess(accountId,"operator").then(()=>true).catch(()=>false);
    const dayAgo=now-86_400_000;
    const [states,refused,bases,approvals,runs,people,money]=await Promise.all([
      this.#db.prepare("SELECT state,COUNT(*) AS n FROM applications GROUP BY state").all<{state:string;n:number}>(),
      // The automatic review's own findings, newest first: what it refused and
      // the reasons it recorded. Only while the application still waits, so a
      // company a person has since accepted is not listed as a problem.
      this.#db.prepare(`SELECT c.name AS companyName,c.country,e.created_at AS at,e.details_json AS detailsJson
        FROM audit_events e JOIN applications app ON app.id=e.target_id JOIN companies c ON c.id=app.company_id
        WHERE e.action='application.auto_review' AND app.state IN ('submitted','under_review','changes_requested')
        ORDER BY e.created_at DESC LIMIT 25`)
        .all<{companyName:string;country:string;at:number;detailsJson:string|null}>(),
      this.#db.prepare(`SELECT CASE WHEN latest.actor_id IS NOT NULL THEN 'review'
            ELSE COALESCE(json_extract(latest.details_json,'$.basis'),'domain') END AS basis,COUNT(*) AS n
        FROM (SELECT e.actor_id,e.details_json,app.company_id,
              ROW_NUMBER() OVER (PARTITION BY app.company_id ORDER BY e.created_at DESC) AS rank
            FROM audit_events e JOIN applications app ON app.id=e.target_id
            WHERE e.action='application.transition' AND json_extract(e.details_json,'$.to')='accepted') latest
        WHERE latest.rank=1 GROUP BY basis`).all<{basis:string;n:number}>(),
      this.#db.prepare(`SELECT COUNT(*) AS n FROM audit_events WHERE action='application.transition'
        AND actor_id IS NULL AND created_at>? AND json_extract(details_json,'$.auto')=1`).bind(dayAgo).first<{n:number}>(),
      this.#db.prepare(`SELECT SUM(CASE WHEN attempts<3 THEN 1 ELSE 0 END) AS waiting,
          SUM(CASE WHEN attempts>=3 THEN 1 ELSE 0 END) AS givingUp FROM auto_review_runs r
        JOIN applications app ON app.id=r.application_id WHERE app.state='submitted'`)
        .first<{waiting:number|null;givingUp:number|null}>(),
      this.#db.prepare(`SELECT
          (SELECT COUNT(*) FROM person_name_reservations WHERE released_at IS NULL) AS reservations,
          (SELECT COUNT(*) FROM waitlist_signups WHERE confirmed_at IS NOT NULL AND unsubscribed_at IS NULL) AS waitlistConfirmed,
          (SELECT COUNT(*) FROM waitlist_signups WHERE confirmed_at IS NULL AND unsubscribed_at IS NULL) AS waitlistPending`)
        .first<{reservations:number;waitlistConfirmed:number;waitlistPending:number}>(),
      operator?this.#db.prepare(`SELECT currency,
            SUM(CASE WHEN state='confirmed' THEN gross_minor ELSE 0 END) AS confirmedMinor,
            COUNT(DISTINCT CASE WHEN state='confirmed' THEN COALESCE(supporter_account_id,supporter_participant_id,id) END) AS supporters,
            SUM(CASE WHEN state='disputed' THEN gross_minor ELSE 0 END) AS disputedMinor
          FROM support_records GROUP BY currency ORDER BY confirmedMinor DESC`)
        .all<{currency:string;confirmedMinor:number|null;supporters:number;disputedMinor:number|null}>():null,
      ]);
    const openOrders=operator?await this.#db.prepare(`SELECT COUNT(*) AS n FROM payment_orders o
      WHERE o.provider_closed_at IS NULL AND o.expires_at>?
        AND NOT EXISTS (SELECT 1 FROM support_records s WHERE s.order_id=o.id)`).bind(now).first<{n:number}>():null;
    return {
      applications:{draft:count(states.results,"draft"),submitted:count(states.results,"submitted"),
        underReview:count(states.results,"under_review"),changesRequested:count(states.results,"changes_requested"),
        accepted:count(states.results,"accepted"),rejected:count(states.results,"rejected"),
        withdrawn:count(states.results,"withdrawn")},
      refused:refused.results.map(row=>{
        const signals=signalsOf(row.detailsJson);
        return {companyName:row.companyName,country:row.country,at:Number(row.at),
          failed:signals.filter(signal=>signal.passed===false).map(({name,detail})=>({name,detail})),
          unknown:signals.filter(signal=>signal.passed===null).map(({name,detail})=>({name,detail}))};
      }),
      verification:{review:count(bases.results.map(row=>({state:row.basis,n:row.n})),"review"),
        register:count(bases.results.map(row=>({state:row.basis,n:row.n})),"register"),
        domain:count(bases.results.map(row=>({state:row.basis,n:row.n})),"domain")},
      automation:{approvedToday:Number(approvals?.n??0),cap:AUTO_APPROVALS_PER_DAY,
        waiting:Number(runs?.waiting??0),givingUp:Number(runs?.givingUp??0)},
      people:{reservations:Number(people?.reservations??0),waitlistConfirmed:Number(people?.waitlistConfirmed??0),
        waitlistPending:Number(people?.waitlistPending??0)},
      money:money===null?null:money.results.map(row=>({currency:row.currency,confirmedMinor:Number(row.confirmedMinor??0),
        supporters:Number(row.supporters??0),openOrders:Number(openOrders?.n??0),disputedMinor:Number(row.disputedMinor??0)})),
    };
  }
}

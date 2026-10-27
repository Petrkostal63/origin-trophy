import { DELETION_GRACE_PERIOD_MS } from "../auth/lifecycle.ts";
import { PreseasonRepository, type Database } from "../preseason/repository.ts";
import { pendingRankEvents } from "../preseason/rank-events.ts";
import { CompanyWorkflow } from "../preseason/company-workflow.ts";
import { AUTO_APPROVALS_PER_DAY } from "../business/auto-review.ts";
import { FailedMailService, type FailedMail } from "../email/resend-failed.ts";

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
  accepted:number;rejected:number};
export type RefusedApplication={companyName:string;country:string;at:number;failed:{name:string;detail:string}[];
  unknown:{name:string;detail:string}[]};
export type VerificationCounts={review:number;register:number;domain:number};
export type AutomationState={approvedToday:number;cap:number;waiting:number;givingUp:number};
export type PeopleCounts={reservations:number;waitlistConfirmed:number;waitlistPending:number};
export type MoneyTotals={confirmedMinor:number;currency:string;
  /**
   * Distinct payers we can identify: the account when the order carried one,
   * else the participant. A confirmed record attributed to neither counts for
   * nobody here while its money still counts, so this can read below
   * `payments` - which is why it is labelled as identified payers rather than
   * as everyone who paid (independent review of #159).
   */
  payers:number;payments:number;
  openOrders:number;disputedMinor:number}[];

/**
 * What the operator watches day to day (P0.7): mail that did not go out,
 * addresses the provider stopped, the live Founding Ten, and the latest audit
 * events. Read only, like the rest of the page; the audit list shows what was
 * done and whether a person or the system did it, never the details, which
 * can hold notes and addresses.
 */
export type Operations={
  mail:{failedWeek:number;pending:number;suppressed:number};
  /** Payment provider events: failed in the last 7 days, and still unprocessed after 15 minutes. */
  paymentEvents:{failedWeek:number;stuck:number};
  /** Rank events the live board owes but nobody wrote: above zero means the ranking history is stale. */
  rankingBehind:number;
  foundingTen:{ordinal:number;companyName:string}[];
  /** Who holds a platform role, so the operator can see it without a database query. Granted only by the audited CLI. */
  roles:{email:string;roles:string[];disabled:boolean}[];
  /** Marketing consent and the addresses the provider stopped, as counts. */
  consents:{newsletterGranted:number;newsletterRevoked:number;waitlistUnsubscribed:number;
    bounced:number;suppressed:number;complained:number};
  /**
   * Money per company, live mode only, from the commercial ledger: received,
   * refunded, charged back, and the rank credit that remains. Net amounts, so
   * a refund that was later reversed nets out. Largest received first.
   */
  companyMoney:{companyName:string;currency:string;receivedMinor:number;refundedMinor:number;
    chargedBackMinor:number;rankCreditMinor:number;
    /** The company's ranking eligibility: rank credit counts on the board only while this is true. */
    rankingEligible:boolean}[];
  /**
   * Individuals' money, live mode (review of #184): the same ledger figures by
   * person, and whether the entry is still public. Rank credit that does not
   * rank - on an entry that is not public, or paid under an earlier, released
   * name - is flagged: refund it in Stripe unless the entry was removed for
   * deliberate impersonation or a deliberate breach of the rules (founder
   * decision 2026-10-27, lib/people/payment-terms.ts).
   */
  /**
   * Accounts past their 30-day deletion grace period that erasure holds back
   * because they are a company's only owner (lib/auth/erasure.ts): transfer
   * ownership (npm run company:transfer-owner) and the next run erases them.
   */
  erasureBlocked:{companyName:string;requestedAt:number}[];
  personMoney:{displayName:string;currency:string;receivedMinor:number;refundedMinor:number;chargedBackMinor:number;
    rankCreditMinor:number;listed:boolean;refundOwed:boolean;
    /** Why the entry was last rejected or released, so the operator can tell a deliberate breach (no refund) from any other case. */
    reason:string|null}[];
  /**
   * The Business funnel (MASTER_PLAN §19), counted from records the product
   * already keeps - no tracking, cookies or third party. Money steps are live
   * mode only. Visits, join clicks and shares are not counted: that would need
   * tracking the privacy policy does not describe.
   */
  funnel:BusinessFunnel;
  /** Failed application mail an operator may send again (lib/email/resend-failed.ts). */
  failedMail:FailedMail[];
  audit:{action:string;at:number;byPerson:boolean}[];
};

export type BusinessFunnel={accounts:number;verified:number;drafts:number;submitted:number;approved:number;
  checkout:number;paid:number;listed:number;toppedUp:number;rankChanges:number;podiumChanges:number};

export type Overview={
  applications:ApplicationCounts;
  refused:RefusedApplication[];
  verification:VerificationCounts;
  automation:AutomationState;
  people:PeopleCounts;
  /** Null when the viewer is a reviewer without the operator role. */
  money:MoneyTotals|null;
  /** Null when the viewer is a reviewer without the operator role. */
  operations:Operations|null;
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
      // Companies that are verified NOW: an acceptance that was later revoked
      // is not a verified company, and the three bases must sum to what
      // visitors can see. The id breaks a same-millisecond tie the same way
      // publicProfile does, so the two cannot disagree (review of #159).
      this.#db.prepare(`SELECT CASE WHEN latest.actor_id IS NOT NULL THEN 'review'
            ELSE COALESCE(json_extract(latest.details_json,'$.basis'),'domain') END AS basis,COUNT(*) AS n
        FROM (SELECT e.actor_id,e.details_json,app.company_id,
              ROW_NUMBER() OVER (PARTITION BY app.company_id ORDER BY e.created_at DESC,e.id DESC) AS rank
            FROM audit_events e JOIN applications app ON app.id=e.target_id
              JOIN companies c ON c.id=app.company_id AND c.verification='verified'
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
      // Live money only. A test checkout writes to these same tables, and a
      // test figure presented as revenue is the demo-values invariant broken on
      // the page the founder decides from (independent review of #159).
      // "supporters" is distinct payers: the account when there is one, else the
      // participant. A record attributed to neither is nobody identifiable and
      // is counted by none of them, rather than becoming its own supporter.
      operator?this.#db.prepare(`SELECT s.currency,
            SUM(CASE WHEN s.state='confirmed' THEN s.gross_minor ELSE 0 END) AS confirmedMinor,
            COUNT(DISTINCT CASE WHEN s.state='confirmed' THEN COALESCE(s.supporter_account_id,s.supporter_participant_id) END) AS payers,
            SUM(CASE WHEN s.state='confirmed' THEN 1 ELSE 0 END) AS payments,
            SUM(CASE WHEN s.state='disputed' THEN s.gross_minor ELSE 0 END) AS disputedMinor
          FROM support_records s JOIN ranking_universes u ON u.id=s.universe_id AND u.mode='live'
          GROUP BY s.currency ORDER BY confirmedMinor DESC`)
        .all<{currency:string;confirmedMinor:number|null;payers:number;payments:number|null;disputedMinor:number|null}>():null,
      ]);
    // Per currency, never one number shown under every heading (finding 2).
    const openOrders=operator?await this.#db.prepare(`SELECT o.currency,COUNT(*) AS n FROM payment_orders o
      WHERE o.mode='live' AND o.provider_closed_at IS NULL AND o.expires_at>?
        AND NOT EXISTS (SELECT 1 FROM support_records s WHERE s.order_id=o.id)
      GROUP BY o.currency`).bind(now).all<{currency:string;n:number}>():null;
    const operations=operator?await this.#operations(accountId,now):null;
    return {
      operations,
      applications:{draft:count(states.results,"draft"),submitted:count(states.results,"submitted"),
        underReview:count(states.results,"under_review"),changesRequested:count(states.results,"changes_requested"),
        accepted:count(states.results,"accepted"),rejected:count(states.results,"rejected")},
      refused:refused.results.map(row=>{
        // Only the checks that failed or could not be run. That is also why no
        // work e-mail appears here: the claim signal names the mailbox only
        // when it passed, and a passed signal is never rendered (review of #159).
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
      money:money===null?null:(()=>{
        const open=new Map((openOrders?.results??[]).map(row=>[row.currency,Number(row.n)]));
        const rows=money.results.map(row=>({currency:row.currency,confirmedMinor:Number(row.confirmedMinor??0),
          payers:Number(row.payers??0),payments:Number(row.payments??0),openOrders:open.get(row.currency)??0,
          disputedMinor:Number(row.disputedMinor??0)}));
        for(const [currency,n] of open)
          if(!rows.some(row=>row.currency===currency))
            rows.push({currency,confirmedMinor:0,payers:0,payments:0,openOrders:n,disputedMinor:0});
        return rows;
      })(),
    };
  }

  async #operations(accountId:string,now:number):Promise<Operations> {
    const weekAgo=now-7*86_400_000;
    const outboxes=["auth_mail_outbox","application_mail_outbox","waitlist_mail_outbox","payment_mail_outbox","ranking_mail_outbox","listing_notice_outbox","moderation_notice_outbox"];
    const [mail,suppressed,founding,audit,webhooks]=await Promise.all([
      this.#db.prepare(`SELECT SUM(failed) AS failed, SUM(pending) AS pending FROM (${outboxes.map(table=>
        `SELECT SUM(CASE WHEN state='failed' AND created_at>? THEN 1 ELSE 0 END) AS failed,
          SUM(CASE WHEN state='pending' THEN 1 ELSE 0 END) AS pending FROM ${table}`).join(" UNION ALL ")})`)
        .bind(...outboxes.map(()=>weekAgo)).first<{failed:number|null;pending:number|null}>(),
      this.#db.prepare("SELECT COUNT(*) AS n FROM mail_suppressions").first<{n:number}>(),
      // Live mode only, the same rule as the money: a test entry is not a founder.
      this.#db.prepare(`SELECT f.ordinal, c.name AS companyName FROM founding_entries f JOIN companies c ON c.id=f.company_id
        WHERE f.mode='live' AND f.founding_ten=1 ORDER BY f.ordinal`).all<{ordinal:number;companyName:string}>(),
      this.#db.prepare("SELECT action, created_at AS at, actor_id IS NOT NULL AS byPerson FROM audit_events ORDER BY created_at DESC, id DESC LIMIT 30")
        .all<{action:string;at:number;byPerson:number}>(),
      this.#db.prepare(`SELECT SUM(CASE WHEN state='failed' AND received_at>? THEN 1 ELSE 0 END) AS failed,
          SUM(CASE WHEN state='pending' AND received_at<? THEN 1 ELSE 0 END) AS stuck FROM webhook_inbox`)
        .bind(weekAgo,now-15*60_000).first<{failed:number|null;stuck:number|null}>(),
    ]);
    return {
      mail:{failedWeek:Number(mail?.failed??0),pending:Number(mail?.pending??0),suppressed:Number(suppressed?.n??0)},
      paymentEvents:{failedWeek:Number(webhooks?.failed??0),stuck:Number(webhooks?.stuck??0)},
      rankingBehind:(await pendingRankEvents(this.#db,{campaignId:"preseason",mode:"live",currency:"EUR"}))?.events.length??0,
      foundingTen:founding.results.map(row=>({ordinal:Number(row.ordinal),companyName:row.companyName})),
      audit:audit.results.map(row=>({action:row.action,at:Number(row.at),byPerson:Boolean(row.byPerson)})),
      ...await this.#rolesAndConsents(),
      companyMoney:await this.#companyMoney(),
      personMoney:await this.#personMoney(),
      erasureBlocked:(await this.#db.prepare(`SELECT c.name AS companyName,a.deletion_requested_at AS requestedAt FROM accounts a
          JOIN memberships m ON m.account_id=a.id AND m.role='owner' JOIN companies c ON c.id=m.company_id
          WHERE a.lifecycle_state='deletion_requested' AND a.deletion_requested_at<=? AND a.platform_role='user'
            AND NOT EXISTS (SELECT 1 FROM memberships o WHERE o.company_id=m.company_id AND o.role='owner' AND o.account_id<>a.id)
          ORDER BY a.deletion_requested_at LIMIT 50`).bind(now-DELETION_GRACE_PERIOD_MS)
        .all<{companyName:string;requestedAt:number}>()).results.map(row=>({companyName:row.companyName,requestedAt:Number(row.requestedAt)})),
      funnel:await this.#funnel(),
      failedMail:await new FailedMailService(this.#db).list(accountId),
    };
  }

  async #rolesAndConsents():Promise<Pick<Operations,"roles"|"consents">> {
    const [roles,counts]=await Promise.all([
      this.#db.prepare(`SELECT a.email,group_concat(pr.role,',') AS roles,a.disabled_at IS NOT NULL AS disabled
        FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id GROUP BY a.id ORDER BY a.email`)
        .all<{email:string;roles:string;disabled:number}>(),
      this.#db.prepare(`SELECT
          (SELECT COUNT(*) FROM email_consents WHERE purpose='newsletter' AND status='granted') AS newsletterGranted,
          (SELECT COUNT(*) FROM email_consents WHERE purpose='newsletter' AND status='revoked') AS newsletterRevoked,
          (SELECT COUNT(*) FROM waitlist_signups WHERE unsubscribed_at IS NOT NULL) AS waitlistUnsubscribed,
          (SELECT COUNT(*) FROM mail_suppressions WHERE reason='bounced') AS bounced,
          (SELECT COUNT(*) FROM mail_suppressions WHERE reason='suppressed') AS suppressed,
          (SELECT COUNT(*) FROM mail_suppressions WHERE reason='complained') AS complained`)
        .first<Record<string,number>>(),
    ]);
    const n=(key:string)=>Number(counts?.[key]??0);
    return {
      roles:roles.results.map(row=>({email:row.email,roles:row.roles.split(",").sort(),disabled:Boolean(row.disabled)})),
      consents:{newsletterGranted:n("newsletterGranted"),newsletterRevoked:n("newsletterRevoked"),
        waitlistUnsubscribed:n("waitlistUnsubscribed"),bounced:n("bounced"),suppressed:n("suppressed"),complained:n("complained")},
    };
  }

  async #funnel():Promise<BusinessFunnel> {
    const row=await this.#db.prepare(`SELECT
        (SELECT COUNT(*) FROM accounts) AS accounts,
        (SELECT COUNT(*) FROM accounts WHERE email_verified_at IS NOT NULL) AS verified,
        (SELECT COUNT(*) FROM business_application_drafts) AS drafts,
        (SELECT COUNT(*) FROM applications WHERE state<>'draft') AS submitted,
        (SELECT COUNT(*) FROM applications WHERE state='accepted') AS approved,
        (SELECT COUNT(DISTINCT company_id) FROM payment_orders WHERE mode='live' AND kind='entry') AS checkout,
        (SELECT COUNT(*) FROM founding_entries WHERE mode='live') AS paid,
        (SELECT COUNT(DISTINCT o.company_id) FROM payment_orders o WHERE o.mode='live' AND o.kind='topup'
          AND EXISTS (SELECT 1 FROM payment_events e WHERE e.order_id=o.id AND e.confirmed_minor>0)) AS toppedUp,
        (SELECT COUNT(*) FROM participant_events pe JOIN ranking_universes u ON u.id=pe.universe_id
          WHERE u.mode='live' AND pe.kind='rank_changed') AS rankChanges,
        (SELECT COUNT(*) FROM participant_events pe JOIN ranking_universes u ON u.id=pe.universe_id
          WHERE u.mode='live' AND pe.kind='podium_changed') AS podiumChanges`)
      .first<Record<string,number|null>>();
    const listed=(await new PreseasonRepository(this.#db).board({campaignId:"preseason",mode:"live",currency:"EUR"})).length;
    const n=(key:string)=>Number(row?.[key]??0);
    return {accounts:n("accounts"),verified:n("verified"),drafts:n("drafts"),submitted:n("submitted"),approved:n("approved"),
      checkout:n("checkout"),paid:n("paid"),listed,toppedUp:n("toppedUp"),rankChanges:n("rankChanges"),podiumChanges:n("podiumChanges")};
  }

  async #companyMoney():Promise<Operations["companyMoney"]> {
    // Each category in its natural direction: support and rank credit are
    // credits, refunds and chargebacks debits; the opposite direction undoes.
    const net=(category:string,natural:"credit"|"debit")=>`SUM(CASE WHEN l.category='${category}'
      THEN CASE WHEN l.direction='${natural}' THEN l.amount_minor ELSE -l.amount_minor END ELSE 0 END)`;
    const rows=await this.#db.prepare(`SELECT c.name AS companyName,l.currency,
        ${net("gross_support","credit")} AS receivedMinor,${net("refund","debit")} AS refundedMinor,
        ${net("chargeback","debit")} AS chargedBackMinor,${net("eligible_rank_credit","credit")} AS rankCreditMinor,
        MAX(c.ranking_eligible) AS rankingEligible
      FROM commercial_ledger_entries l JOIN payment_orders o ON o.id=l.order_id AND o.mode='live'
        JOIN business_participants bp ON bp.participant_id=l.participant_id JOIN companies c ON c.id=bp.company_id
      GROUP BY c.id,l.currency ORDER BY receivedMinor DESC,c.name LIMIT 50`)
      .all<Operations["companyMoney"][number]>();
    return rows.results.map(row=>({companyName:row.companyName,currency:row.currency,receivedMinor:Number(row.receivedMinor),
      refundedMinor:Number(row.refundedMinor),chargedBackMinor:Number(row.chargedBackMinor),rankCreditMinor:Number(row.rankCreditMinor),
      rankingEligible:Boolean(Number(row.rankingEligible))}));
  }

  async #personMoney():Promise<Operations["personMoney"]> {
    const net=(category:string,natural:"credit"|"debit")=>`SUM(CASE WHEN l.category='${category}'
      THEN CASE WHEN l.direction='${natural}' THEN l.amount_minor ELSE -l.amount_minor END ELSE 0 END)`;
    const rows=await this.#db.prepare(`SELECT COALESCE(r.display_name,p.display_name) AS displayName,l.currency,
        ${net("gross_support","credit")} AS receivedMinor,${net("refund","debit")} AS refundedMinor,
        ${net("chargeback","debit")} AS chargedBackMinor,${net("eligible_rank_credit","credit")} AS rankCreditMinor,
        cur.since IS NOT NULL AS listed,MAX(pr.review_reason) AS reason,
        SUM(CASE WHEN l.category='eligible_rank_credit' AND (cur.since IS NULL OR o.created_at<cur.since)
          THEN CASE WHEN l.direction='credit' THEN l.amount_minor ELSE -l.amount_minor END ELSE 0 END) AS staleCreditMinor
      -- person_profiles.account_id is the primary key, so cur and pr add at most one row per ledger row.
      FROM commercial_ledger_entries l JOIN payment_orders o ON o.id=l.order_id AND o.mode='live'
        JOIN participants p ON p.id=l.participant_id AND p.type='person'
        JOIN person_participants o2 ON o2.participant_id=p.id
        -- The public entry now, if any, and since when its name is held: money paid before it does not rank.
        LEFT JOIN (SELECT pp.account_id,ar.created_at AS since FROM person_profiles pp JOIN person_name_reservations ar
          ON ar.id=pp.reservation_id AND ar.account_id=pp.account_id AND ar.released_at IS NULL
          JOIN accounts a ON a.id=pp.account_id AND a.disabled_at IS NULL WHERE pp.state='approved') cur ON cur.account_id=o2.owner_account_id
        LEFT JOIN person_profiles pr ON pr.account_id=o2.owner_account_id
        LEFT JOIN person_name_reservations r ON r.id=pr.reservation_id
      GROUP BY p.id,l.currency ORDER BY receivedMinor DESC LIMIT 50`)
      .all<{displayName:string;currency:string;receivedMinor:number;refundedMinor:number;chargedBackMinor:number;rankCreditMinor:number;listed:number;staleCreditMinor:number;reason:string|null}>();
    return rows.results.map(row=>{
      const listed=Boolean(Number(row.listed)),rankCreditMinor=Number(row.rankCreditMinor);
      return {displayName:row.displayName,currency:row.currency,receivedMinor:Number(row.receivedMinor),refundedMinor:Number(row.refundedMinor),
        chargedBackMinor:Number(row.chargedBackMinor),rankCreditMinor,listed,refundOwed:Number(row.staleCreditMinor)>0,reason:row.reason??null};
    });
  }
}

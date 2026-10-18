import type { Database } from "../preseason/repository.ts";
import {
  CompanyWorkflow, REVIEWER_MAY_ACT, reviewerMayActBindings,
} from "../preseason/company-workflow.ts";
import { transitionApplication, type ApplicationState } from "../preseason/authorization.ts";

/**
 * The reviewer side of a Business application: picking one up, and sending it
 * back with the changes that are needed.
 *
 * Sending back is not just a state. A `changes_requested` application with no
 * readable reason is a dead end for the applicant, so the state and the
 * reviewer's notes are written in ONE transaction - there is no ordering in
 * which the applicant can see "changes requested" and not see what to change.
 * That is why this does not go through `CompanyWorkflow.transition`, whose `to`
 * is narrowed to exclude it: a transition that writes the state alone would be a
 * way around the record.
 *
 * Every decision here is authorized server-side against the platform reviewer
 * role, and a reviewer may never act on a company they belong to. Nothing here
 * touches money, pricing, support or ranking: the company stays unverified and
 * not ranking-eligible until the accepted path in `CompanyWorkflow.transition`
 * runs, which this slice does not change.
 */

export const MIN_CHANGE_REQUEST_NOTES=20;
export const MAX_REVIEW_NOTES=2000;

export type ReviewRejection=
  |"not_found"|"revision_conflict"|"not_reviewable"|"notes_required"
  |"own_company"|"forbidden"|"change_request_outstanding"|"checks_required";

export type ReviewedApplication={
  applicationId:string; companyId:string; companyName:string; domain:string;
  state:ApplicationState; revision:number; updatedAt:number;
  evidence:{legalName:string;registrationNumber:string;country:string;sector:string;
    summary:string;website:string|null;attestedAt:number|null;termsVersion:string|null;
    /** The automatic review's latest findings (lib/business/auto-review.ts), when it left this for a person. */
    autoReview:{name:string;passed:boolean|null;detail:string}[]|null};
  outstandingChangeRequest:{id:string;notes:string;requestedAt:number}|null;
};

export type ReviewResult=
  |{status:"reviewing";application:ReviewedApplication}
  |{status:"changes_requested";application:ReviewedApplication}
  |{status:"rejected";reason:ReviewRejection};

const APPLICATION_COLUMNS=`app.id AS applicationId,app.company_id AS companyId,
  c.name AS companyName,c.domain,app.state,app.revision,app.updated_at AS updatedAt,
  c.legal_name AS legalName,c.registration_number AS registrationNumber,c.country,c.sector,
  c.summary,c.website,app.attested_at AS attestedAt,app.terms_version AS termsVersion,
  cr.id AS changeRequestId,cr.notes AS changeRequestNotes,cr.requested_at AS changeRequestedAt,
  (SELECT e.details_json FROM audit_events e WHERE e.target_id=app.id AND e.action='application.auto_review'
    ORDER BY e.created_at DESC LIMIT 1) AS autoReviewJson`;

type ApplicationRow={
  applicationId:string;companyId:string;companyName:string;domain:string;
  state:ApplicationState;revision:number;updatedAt:number;
  legalName:string;registrationNumber:string;country:string;sector:string;summary:string;
  website:string|null;attestedAt:number|null;termsVersion:string|null;
  changeRequestId:string|null;changeRequestNotes:string|null;changeRequestedAt:number|null;
  autoReviewJson:string|null;
};

/** The recorded findings, read defensively: anything malformed shows as none. */
function autoFindings(json:string|null):{name:string;passed:boolean|null;detail:string}[]|null {
  if(!json)return null;
  try {
    const signals=(JSON.parse(json) as {signals?:unknown}).signals;
    if(!Array.isArray(signals))return null;
    return signals.filter((s):s is {name:string;passed:boolean|null;detail:string}=>!!s&&typeof s==="object"
      &&typeof (s as {name?:unknown}).name==="string"&&typeof (s as {detail?:unknown}).detail==="string")
      .map(s=>({name:s.name,passed:s.passed===true?true:s.passed===false?false:null,detail:s.detail.slice(0,300)}));
  } catch { return null; }
}

const asApplication=(row:ApplicationRow):ReviewedApplication=>({
  applicationId:row.applicationId,companyId:row.companyId,companyName:row.companyName,
  domain:row.domain,state:row.state,revision:row.revision,updatedAt:row.updatedAt,
  evidence:{legalName:row.legalName,registrationNumber:row.registrationNumber,country:row.country,
    sector:row.sector,summary:row.summary,website:row.website,
    attestedAt:row.attestedAt,termsVersion:row.termsVersion,autoReview:autoFindings(row.autoReviewJson)},
  outstandingChangeRequest:row.changeRequestId!==null&&row.changeRequestNotes!==null
    &&row.changeRequestedAt!==null
    ?{id:row.changeRequestId,notes:row.changeRequestNotes,requestedAt:row.changeRequestedAt}
    :null,
});

export class BusinessReviewService {
  readonly #db:Database;
  readonly #companies:CompanyWorkflow;
  constructor(db:Database) {
    this.#db=db;
    this.#companies=new CompanyWorkflow(db);
  }

  /**
   * What is waiting for a reviewer.
   *
   * Companies the reviewer belongs to are left out rather than listed and
   * refused: they could not act on them anyway, and a row that answers
   * "own_company" to every button is a dead control.
   */
  async queue(reviewerId:string,limit=50):Promise<ReviewedApplication[]> {
    await this.#requireReviewer(reviewerId);
    const rows=await this.#db.prepare(`SELECT ${APPLICATION_COLUMNS}
      FROM applications app
      JOIN companies c ON c.id=app.company_id
      LEFT JOIN application_change_requests cr
        ON cr.application_id=app.id AND cr.resolved_at IS NULL
      WHERE app.state IN ('submitted','under_review','changes_requested')
        AND NOT EXISTS (SELECT 1 FROM memberships m
          WHERE m.company_id=app.company_id AND m.account_id=?)
      ORDER BY app.updated_at ASC LIMIT ?`)
      .bind(reviewerId,Math.min(Math.max(limit,1),200)).all<ApplicationRow>();
    return rows.results.map(asApplication);
  }

  /** One application, with the revision a decision has to be made against. */
  async read(reviewerId:string,companyId:string):Promise<ReviewedApplication|null> {
    await this.#requireReviewer(reviewerId);
    if(await this.#belongsTo(reviewerId,companyId))return null;
    const row=await this.#db.prepare(`SELECT ${APPLICATION_COLUMNS}
      FROM applications app
      JOIN companies c ON c.id=app.company_id
      LEFT JOIN application_change_requests cr
        ON cr.application_id=app.id AND cr.resolved_at IS NULL
      WHERE app.company_id=?`).bind(companyId).first<ApplicationRow>();
    return row?asApplication(row):null;
  }

  /**
   * Picking an application up: submitted -> under_review.
   *
   * Delegated to the reviewed `CompanyWorkflow.transition`, which owns the
   * revision compare-and-swap, the reviewer role check, the refusal to review
   * one's own company and the audit row. Nothing extra has to become durable
   * with it, so there is nothing here to make atomic.
   */
  async startReview(reviewerId:string,companyId:string,expectedRevision:number,
    notes:string,now:number):Promise<ReviewResult> {
    const refusal=this.#checkNotes(notes,1);
    if(refusal)return refusal;
    try { await this.#companies.transition(reviewerId,companyId,expectedRevision,"under_review",{notes},now); }
    catch(error) { return this.#explain(error); }
    const application=await this.read(reviewerId,companyId);
    return application?{status:"reviewing",application}:{status:"rejected",reason:"not_found"};
  }

  /**
   * Sending it back: under_review -> changes_requested, with the reason.
   *
   * The state and the notes land in the same transaction. The application UPDATE
   * is the winner marker - a fresh random mutation id only the winning update
   * writes - and both the audit row and the change request are conditional on
   * it, so a losing or replayed attempt writes nothing at all rather than
   * leaving a second change request or an unexplained state.
   */
  async requestChanges(reviewerId:string,companyId:string,expectedRevision:number,
    notes:string,now:number):Promise<ReviewResult> {
    const refusal=this.#checkNotes(notes,MIN_CHANGE_REQUEST_NOTES);
    if(refusal)return refusal;
    try { await this.#requireReviewer(reviewerId); }
    catch { return {status:"rejected",reason:"forbidden"}; }
    if(await this.#belongsTo(reviewerId,companyId))return {status:"rejected",reason:"own_company"};

    const application=await this.#db.prepare(`SELECT id,state,revision,attested_at AS attestedAt
      FROM applications WHERE company_id=?`).bind(companyId)
      .first<{id:string;state:ApplicationState;revision:number;attestedAt:number|null}>();
    if(!application)return {status:"rejected",reason:"not_found"};
    if(application.revision!==expectedRevision)return {status:"rejected",reason:"revision_conflict"};
    // The state machine stays the single authority on whether this is legal.
    try { transitionApplication(application.state,"changes_requested","reviewer",application.attestedAt!==null); }
    catch { return {status:"rejected",reason:"not_reviewable"}; }
    // A second outstanding round would make "the thing you must fix" ambiguous.
    // The partial unique index is the backstop; this is the answer.
    const outstanding=await this.#db.prepare(`SELECT 1 AS found FROM application_change_requests
      WHERE application_id=? AND resolved_at IS NULL`).bind(application.id).first();
    if(outstanding)return {status:"rejected",reason:"change_request_outstanding"};

    const mutationId=crypto.randomUUID();
    const won="EXISTS (SELECT 1 FROM applications WHERE id=? AND mutation_id=?)";
    const wonBindings=[application.id,mutationId];
    const authorized=reviewerMayActBindings(reviewerId,companyId);
    const trimmed=notes.trim();
    const results=await this.#db.batch<{id:string}>([
      // The authorization is re-evaluated by the update itself, not merely
      // before it: a reviewer added to this company, disabled, or stripped of
      // the role while this request is in flight must write nothing.
      this.#db.prepare(`UPDATE applications SET state='changes_requested',revision=revision+1,
        mutation_id=?,updated_at=? WHERE id=? AND revision=? AND state='under_review'
        AND ${REVIEWER_MAY_ACT} RETURNING id`)
        .bind(mutationId,now,application.id,expectedRevision,...authorized),
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'application.transition',?,?,? WHERE ${won}`)
        .bind(mutationId,reviewerId,application.id,
          JSON.stringify({from:application.state,to:"changes_requested",notes:trimmed,checks:null}),
          now,...wonBindings),
      this.#db.prepare(`INSERT INTO application_change_requests(id,application_id,company_id,reviewer_id,
        notes,requested_at,requested_revision) SELECT ?,?,?,?,?,?,? WHERE ${won}`)
        .bind(crypto.randomUUID(),application.id,companyId,reviewerId,trimmed,now,
          expectedRevision+1,...wonBindings),
    ]);
    if((results[0]?.results.length??0)!==1)return this.#explainLoss(reviewerId,companyId);
    const updated=await this.read(reviewerId,companyId);
    return updated?{status:"changes_requested",application:updated}:{status:"rejected",reason:"not_found"};
  }

  /**
   * Final review is a thin adapter over the accepted transaction. The actor
   * comes from the authenticated server boundary; checks are literal booleans.
   * Return the committed revision directly: a post-commit read could race with
   * a role revocation and falsely report a committed decision as unsuccessful.
   */
  async finalize(reviewerId:string,companyId:string,expectedRevision:number,
    decision:"accepted"|"rejected",notes:unknown,checks:unknown,now:number):Promise<
      {status:"decided";decision:"accepted"|"rejected";companyId:string;revision:number}
      |{status:"rejected";reason:ReviewRejection}> {
    // Refuse before even inspecting a company's revision for an unprivileged
    // caller. The accepted transition repeats authorization atomically.
    try { await this.#requireReviewer(reviewerId); }
    catch(error) { return this.#explain(error); }
    if(await this.#belongsTo(reviewerId,companyId))return {status:"rejected",reason:"own_company"};
    const refusal=this.#checkNotes(notes,1);
    if(refusal)return refusal;
    const supplied=checks&&typeof checks==="object"?checks as Record<string,unknown>:{};
    if(decision==="accepted"&&(supplied.legalEntity!==true||supplied.domain!==true||supplied.authority!==true))
      return {status:"rejected",reason:"checks_required"};
    const confirmed=decision==="accepted"?{legalEntity:true,domain:true,authority:true}:undefined;
    try {
      const result=await this.#companies.transition(reviewerId,companyId,expectedRevision,decision,
        {notes:(notes as string).trim(),checks:confirmed},now);
      return {status:"decided",decision,companyId,revision:result.revision};
    } catch(error) { return this.#explain(error); }
  }

  /**
   * Why a guarded change request wrote nothing.
   *
   * The update's condition covers staleness AND authorization, so the reason is
   * re-derived rather than assumed: answering "reload and try again" to what was
   * actually a security refusal would be a misleading answer.
   */
  async #explainLoss(reviewerId:string,companyId:string):Promise<ReviewResult> {
    if(await this.#belongsTo(reviewerId,companyId))return {status:"rejected",reason:"own_company"};
    try { await this.#requireReviewer(reviewerId); }
    catch { return {status:"rejected",reason:"forbidden"}; }
    return {status:"rejected",reason:"revision_conflict"};
  }

  #checkNotes(notes:unknown,minimum:number):{status:"rejected";reason:ReviewRejection}|null {
    if(typeof notes!=="string")return {status:"rejected",reason:"notes_required"};
    const trimmed=notes.trim();
    if(trimmed.length<minimum||notes.length>MAX_REVIEW_NOTES)
      return {status:"rejected",reason:"notes_required"};
    return null;
  }

  async #requireReviewer(reviewerId:string):Promise<void> {
    await this.#companies.platformAccess(reviewerId,"reviewer");
  }

  async #belongsTo(accountId:string,companyId:string):Promise<boolean> {
    return Boolean(await this.#db.prepare("SELECT 1 AS found FROM memberships WHERE account_id=? AND company_id=?")
      .bind(accountId,companyId).first());
  }

  /**
   * The reviewed transition helper signals by throwing. Its messages are the
   * contract it has always had, so they are mapped rather than re-derived, and
   * anything unrecognised is rethrown instead of being reported as a refusal.
   */
  #explain(error:unknown):{status:"rejected";reason:ReviewRejection} {
    const message=error instanceof Error?error.message:"";
    if(message.includes("Application changed"))return {status:"rejected",reason:"revision_conflict"};
    if(message.includes("Platform access denied")||message==="Verified work-email identity required")
      return {status:"rejected",reason:"forbidden"};
    if(message.includes("own company"))return {status:"rejected",reason:"own_company"};
    if(message.includes("transition denied"))return {status:"rejected",reason:"not_reviewable"};
    if(message.includes("Review notes"))return {status:"rejected",reason:"notes_required"};
    throw error;
  }
}

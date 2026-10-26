import type { Database } from "../preseason/repository.ts";
import { PERSON_CATEGORIES, type PersonCategory, type PersonProfileState, type PersonProfile, type ReviewablePersonProfile } from "./profile-shared.ts";

/**
 * People profiles (P0.3P; founder decision 2026-10-26). A person's public
 * entry is built from their active name reservation plus a country and a
 * category, with two attestations: 18 or over, and this is me (no one else's
 * name). Nothing about it is public until a reviewer approves it. A reviewer
 * who recognises a well-known name sends it to verification instead of
 * approving it. Approvals are capped per UTC day (PUBLIC_NAMES_PER_DAY), so
 * names never go public faster than moderation can follow.
 *
 * Changing a submitted profile sends it back to review. Every decision is
 * written in the same transaction as an `audit_events` row, and the decision
 * only lands if, at that moment, the actor still holds the reviewer role, is
 * not the profile's own account, the revision is the one they saw and the day's
 * cap is not reached. This module never publishes anything and takes no money.
 */
export const PUBLIC_NAMES_PER_DAY=50;
export { PERSON_CATEGORIES, type PersonCategory, type PersonProfileState, type PersonProfile, type ReviewablePersonProfile };

export type SubmitResult=|{status:"submitted";profile:PersonProfile}
  |{status:"refused";reason:"invalid_request"|"adult_required"|"self_required"|"no_reservation"|"approved_locked"};
export type DecisionResult=|{status:"decided";state:PersonProfileState}
  |{status:"refused";reason:"invalid_request"|"reason_required"|"forbidden"|"not_found"|"not_reviewable"|"revision_conflict"|"daily_cap"|"name_released"};

const COUNTRY=/^[A-Z]{2}$/;
const DAY=(now:number)=>new Date(now).toISOString().slice(0,10);
const SELECT=`SELECT account_id AS accountId,display_name AS displayName,country,category,state,revision,
  review_reason AS reviewReason,updated_at AS updatedAt FROM person_profiles`;
/** The actor may decide: an enabled reviewer, and never on their own profile. Re-evaluated inside the write. */
const REVIEWER_MAY_DECIDE=`(EXISTS (SELECT 1 FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
    WHERE pr.account_id=? AND pr.role='reviewer' AND a.disabled_at IS NULL) AND person_profiles.account_id<>?)`;
/** The profile still stands on an active reservation of its own account (review of #183, finding 1). */
const RESERVATION_ACTIVE=`EXISTS (SELECT 1 FROM person_name_reservations r WHERE r.id=person_profiles.reservation_id
    AND r.account_id=person_profiles.account_id AND r.released_at IS NULL)`;

export class PersonProfileService {
  private db:Database;
  constructor(db:Database) { this.db=db; }

  async read(accountId:string):Promise<PersonProfile|null> {
    return await this.db.prepare(`${SELECT} WHERE account_id=?`).bind(accountId).first<PersonProfile>();
  }

  async submit(accountId:string,input:{country:unknown;category:unknown;adult:unknown;self:unknown},now:number):Promise<SubmitResult> {
    if(typeof input.country!=="string"||!COUNTRY.test(input.country)
      ||!PERSON_CATEGORIES.includes(input.category as PersonCategory))return {status:"refused",reason:"invalid_request"};
    if(input.adult!==true)return {status:"refused",reason:"adult_required"};
    if(input.self!==true)return {status:"refused",reason:"self_required"};
    const reservation=await this.db.prepare(`SELECT id,display_name AS displayName FROM person_name_reservations
      WHERE account_id=? AND released_at IS NULL`).bind(accountId).first<{id:string;displayName:string}>();
    if(!reservation)return {status:"refused",reason:"no_reservation"};
    const existing=await this.read(accountId);
    // An approved name stays as approved; a change after that is a matter for support, not a silent edit.
    if(existing?.state==="approved")return {status:"refused",reason:"approved_locked"};
    const action=existing?"person_profile.resubmitted":"person_profile.submitted";
    const mutation=crypto.randomUUID();
    const [written]=await this.db.batch<{accountId:string}>([
      this.db.prepare(`INSERT INTO person_profiles(account_id,reservation_id,display_name,country,category,adult_attested_at,
          self_attested_at,state,revision,review_mutation_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,'pending',1,?,?,?)
        ON CONFLICT(account_id) DO UPDATE SET reservation_id=excluded.reservation_id,display_name=excluded.display_name,
          country=excluded.country,category=excluded.category,adult_attested_at=excluded.adult_attested_at,
          self_attested_at=excluded.self_attested_at,state='pending',revision=person_profiles.revision+1,review_reason=NULL,
          reviewed_by=NULL,reviewed_at=NULL,review_mutation_id=excluded.review_mutation_id,updated_at=excluded.updated_at WHERE person_profiles.state<>'approved'
        RETURNING account_id AS accountId`)
        .bind(accountId,reservation.id,reservation.displayName,input.country,input.category,now,now,mutation,now,now),
      // Written only if the upsert above wrote (review of #183, finding 2): an
      // approval that landed in between leaves no false "resubmitted" row.
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM person_profiles WHERE account_id=? AND state='pending'
          AND review_mutation_id=?)`)
        .bind(mutation,accountId,action,accountId,JSON.stringify({country:input.country,category:input.category}),now,accountId,mutation),
    ]);
    const profile=await this.read(accountId);
    if(!written?.results.length||!profile||profile.state!=="pending")return {status:"refused",reason:"approved_locked"};
    return {status:"submitted",profile};
  }

  /** Profiles waiting for a reviewer, oldest first. Callers check the reviewer role first. */
  async queue(reviewerId:string,limit=50):Promise<ReviewablePersonProfile[]> {
    return (await this.db.prepare(`${SELECT} WHERE state IN ('pending','verification_required') AND account_id<>? ORDER BY updated_at LIMIT ?`)
      .bind(reviewerId,Math.min(Math.max(limit,1),200)).all<ReviewablePersonProfile>()).results;
  }

  async approvedToday(now:number):Promise<number> {
    const row=await this.db.prepare("SELECT count(*) AS n FROM person_profiles WHERE approved_day=?").bind(DAY(now)).first<{n:number}>();
    return Number(row?.n??0);
  }

  async decide(reviewerId:string,input:{accountId:unknown;revision:unknown;decision:unknown;reason:unknown},now:number):Promise<DecisionResult> {
    const {accountId,revision,decision}=input;
    if(typeof accountId!=="string"||!accountId||!Number.isSafeInteger(revision)
      ||!["approve","reject","verify"].includes(decision as string))return {status:"refused",reason:"invalid_request"};
    const reason=typeof input.reason==="string"?input.reason.trim().slice(0,500):"";
    if(decision!=="approve"&&reason.length<10)return {status:"refused",reason:"reason_required"};
    const role=await this.db.prepare(`SELECT 1 AS ok FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
      WHERE pr.account_id=? AND pr.role='reviewer' AND a.disabled_at IS NULL`).bind(reviewerId).first();
    if(!role||accountId===reviewerId)return {status:"refused",reason:"forbidden"};
    const current=await this.read(accountId);
    if(!current)return {status:"refused",reason:"not_found"};
    if(current.state!=="pending"&&current.state!=="verification_required")return {status:"refused",reason:"not_reviewable"};
    if(!await this.reservationActive(accountId))return {status:"refused",reason:"name_released"};
    if(current.revision!==revision)return {status:"refused",reason:"revision_conflict"};
    const day=DAY(now);
    if(decision==="approve"&&await this.approvedToday(now)>=PUBLIC_NAMES_PER_DAY)return {status:"refused",reason:"daily_cap"};
    const state:PersonProfileState=decision==="approve"?"approved":decision==="verify"?"verification_required":"rejected";
    const mutation=crypto.randomUUID();
    const cap=decision==="approve"?` AND (SELECT count(*) FROM person_profiles p WHERE p.approved_day=?)<${PUBLIC_NAMES_PER_DAY}`:"";
    const [updated]=await this.db.batch<{accountId:string}>([
      this.db.prepare(`UPDATE person_profiles SET state=?,review_reason=?,reviewed_by=?,reviewed_at=?,approved_day=?,
          review_mutation_id=?,updated_at=?
        WHERE account_id=? AND revision=? AND state IN ('pending','verification_required') AND ${REVIEWER_MAY_DECIDE}
          AND ${RESERVATION_ACTIVE}${cap} RETURNING account_id AS accountId`)
        .bind(state,reason||null,reviewerId,now,state==="approved"?day:null,mutation,now,accountId,revision,reviewerId,reviewerId,...(cap?[day]:[])),
      // The audit row is written only if this decision's own update won (its mutation id).
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'person_profile.reviewed',?,?,? WHERE EXISTS (SELECT 1 FROM person_profiles WHERE account_id=? AND review_mutation_id=?)`)
        .bind(mutation,reviewerId,accountId,JSON.stringify({state,revision,reason:reason||null}),now,accountId,mutation),
    ]);
    if(!updated?.results.length)return {status:"refused",reason:await this.whyLost(reviewerId,accountId,revision as number,now,decision==="approve")};
    return {status:"decided",state};
  }

  private async reservationActive(accountId:string):Promise<boolean> {
    return Boolean(await this.db.prepare(`SELECT 1 AS ok FROM person_profiles WHERE account_id=? AND ${RESERVATION_ACTIVE}`).bind(accountId).first());
  }

  /** Why a decision's update matched nothing, read again after the fact (review of #183, finding 3). */
  private async whyLost(reviewerId:string,accountId:string,revision:number,now:number,approve:boolean):Promise<NonNullable<Extract<DecisionResult,{status:"refused"}>["reason"]>> {
    const role=await this.db.prepare(`SELECT 1 AS ok FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
      WHERE pr.account_id=? AND pr.role='reviewer' AND a.disabled_at IS NULL`).bind(reviewerId).first();
    if(!role)return "forbidden";
    const current=await this.read(accountId);
    if(!current)return "not_found";
    if(current.revision!==revision)return "revision_conflict";
    if(current.state!=="pending"&&current.state!=="verification_required")return "not_reviewable";
    if(!await this.reservationActive(accountId))return "name_released";
    if(approve&&await this.approvedToday(now)>=PUBLIC_NAMES_PER_DAY)return "daily_cap";
    return "revision_conflict";
  }
}

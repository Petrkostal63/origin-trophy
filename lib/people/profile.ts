import type { Database } from "../preseason/repository.ts";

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
export const PERSON_CATEGORIES=["creator","sport","music","art","business","science","other"] as const;
export type PersonCategory=typeof PERSON_CATEGORIES[number];
export type PersonProfileState="pending"|"approved"|"rejected"|"verification_required";
export type PersonProfile={displayName:string;country:string;category:PersonCategory;state:PersonProfileState;
  revision:number;reviewReason:string|null;updatedAt:number};
export type ReviewablePersonProfile=PersonProfile&{accountId:string};

export type SubmitResult=|{status:"submitted";profile:PersonProfile}
  |{status:"refused";reason:"invalid_request"|"adult_required"|"self_required"|"no_reservation"|"approved_locked"};
export type DecisionResult=|{status:"decided";state:PersonProfileState}
  |{status:"refused";reason:"invalid_request"|"reason_required"|"forbidden"|"not_found"|"not_reviewable"|"revision_conflict"|"daily_cap"};

const COUNTRY=/^[A-Z]{2}$/;
const DAY=(now:number)=>new Date(now).toISOString().slice(0,10);
const SELECT=`SELECT account_id AS accountId,display_name AS displayName,country,category,state,revision,
  review_reason AS reviewReason,updated_at AS updatedAt FROM person_profiles`;
/** The actor may decide: an enabled reviewer, and never on their own profile. Re-evaluated inside the write. */
const REVIEWER_MAY_DECIDE=`(EXISTS (SELECT 1 FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
    WHERE pr.account_id=? AND pr.role='reviewer' AND a.disabled_at IS NULL) AND person_profiles.account_id<>?)`;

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
    await this.db.batch([
      this.db.prepare(`INSERT INTO person_profiles(account_id,reservation_id,display_name,country,category,adult_attested_at,
          self_attested_at,state,revision,created_at,updated_at) VALUES (?,?,?,?,?,?,?,'pending',1,?,?)
        ON CONFLICT(account_id) DO UPDATE SET reservation_id=excluded.reservation_id,display_name=excluded.display_name,
          country=excluded.country,category=excluded.category,adult_attested_at=excluded.adult_attested_at,
          self_attested_at=excluded.self_attested_at,state='pending',revision=person_profiles.revision+1,review_reason=NULL,
          reviewed_by=NULL,reviewed_at=NULL,updated_at=excluded.updated_at WHERE person_profiles.state<>'approved'`)
        .bind(accountId,reservation.id,reservation.displayName,input.country,input.category,now,now,now,now),
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,?,?,?,?)`)
        .bind(crypto.randomUUID(),accountId,action,accountId,JSON.stringify({country:input.country,category:input.category}),now),
    ]);
    const profile=await this.read(accountId);
    return profile?{status:"submitted",profile}:{status:"refused",reason:"approved_locked"};
  }

  /** Profiles waiting for a reviewer, oldest first. Callers check the reviewer role first. */
  async queue(limit=50):Promise<ReviewablePersonProfile[]> {
    return (await this.db.prepare(`${SELECT} WHERE state IN ('pending','verification_required') ORDER BY updated_at LIMIT ?`)
      .bind(Math.min(Math.max(limit,1),200)).all<ReviewablePersonProfile>()).results;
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
    if(current.revision!==revision)return {status:"refused",reason:"revision_conflict"};
    const day=DAY(now);
    if(decision==="approve"&&await this.approvedToday(now)>=PUBLIC_NAMES_PER_DAY)return {status:"refused",reason:"daily_cap"};
    const state:PersonProfileState=decision==="approve"?"approved":decision==="verify"?"verification_required":"rejected";
    const mutation=crypto.randomUUID();
    const cap=decision==="approve"?` AND (SELECT count(*) FROM person_profiles p WHERE p.approved_day=?)<${PUBLIC_NAMES_PER_DAY}`:"";
    const [updated]=await this.db.batch<{accountId:string}>([
      this.db.prepare(`UPDATE person_profiles SET state=?,review_reason=?,reviewed_by=?,reviewed_at=?,approved_day=?,updated_at=?
        WHERE account_id=? AND revision=? AND state IN ('pending','verification_required') AND ${REVIEWER_MAY_DECIDE}${cap}
        RETURNING account_id AS accountId`)
        .bind(state,reason||null,reviewerId,now,state==="approved"?day:null,now,accountId,revision,reviewerId,reviewerId,...(cap?[day]:[])),
      // The audit row is written only if the update above won (same transaction, same check).
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'person_profile.reviewed',?,?,? WHERE EXISTS (SELECT 1 FROM person_profiles WHERE account_id=? AND reviewed_at=? AND reviewed_by=? AND state=?)`)
        .bind(mutation,reviewerId,accountId,JSON.stringify({state,revision,reason:reason||null}),now,accountId,now,reviewerId,state),
    ]);
    if(!updated?.results.length)return {status:"refused",reason:decision==="approve"?"daily_cap":"revision_conflict"};
    return {status:"decided",state};
  }
}

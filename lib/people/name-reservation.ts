import type { Database } from "../preseason/repository.ts";

/**
 * People name reservations (founder decision 2026-10-14, migration 0034).
 *
 * Before payments for individuals open, a signed-up adult with a verified
 * e-mail reserves the public display name they will appear under on the People
 * board. The reservation is private, carries no support, rank or payment, and
 * the first 100 receive the non-ranking Founding Member ordinal.
 *
 * Names are compared folded (case, diacritics, spacing and punctuation
 * removed), so near-identical names cannot be taken twice. Names that would
 * pass for the platform itself are refused. Impersonating a real person is
 * forbidden by the rules shown on the form; a reservation can be released by an
 * operator, which keeps the row and never reissues the ordinal.
 */
export const FOUNDING_MEMBER_LIMIT=100;
export const NAME_MIN=2, NAME_MAX=40;

export type Reservation={displayName:string;foundingOrdinal:number|null;createdAt:number};
export type ReserveResult=
  |{status:"reserved";reservation:Reservation}
  |{status:"refused";reason:"invalid_name"|"name_blocked"|"name_taken"|"adult_required"|"already_reserved"};

/** The name as it will be shown: Unicode-normalized, single spaces, trimmed. */
export function cleanDisplayName(input:unknown):string|null {
  if(typeof input!=="string")return null;
  const name=input.normalize("NFC").replace(/\s+/gu," ").trim();
  if(name.length<NAME_MIN||name.length>NAME_MAX)return null;
  // Letters (any script), combining marks, digits, spaces and . - _ ' only, and at least one letter.
  if(!/^[\p{L}\p{M}\p{Nd} .\-_']+$/u.test(name)||!/\p{L}/u.test(name))return null;
  return name;
}

/** The comparison key: no case, no diacritics, letters and digits only. */
export function nameKey(displayName:string):string {
  return displayName.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{Nd}]/gu,"");
}

const BLOCKED_EXACT=new Set(["origin","trophy","ot","admin","administrator","support","podpora","help","moderator",
  "official","oficialni","staff","system","root","reviewer","operator","founder","zakladatel","test","null","undefined"]);
const BLOCKED_PART=["origintrophy","originteam","admin","moderator","oficialni","official"];

export function isBlockedName(key:string):boolean {
  return BLOCKED_EXACT.has(key)||BLOCKED_PART.some(part=>key.includes(part));
}

export class NameReservationService {
  private db:Database;
  constructor(db:Database) { this.db=db; }

  async read(accountId:string):Promise<Reservation|null> {
    return await this.db.prepare(`SELECT display_name AS displayName,founding_ordinal AS foundingOrdinal,created_at AS createdAt
      FROM person_name_reservations WHERE account_id=? AND released_at IS NULL`).bind(accountId).first<Reservation>();
  }

  /** Active reservations, for an honest public count. */
  async count():Promise<number> {
    const row=await this.db.prepare("SELECT count(*) AS n FROM person_name_reservations WHERE released_at IS NULL").first<{n:number}>();
    return row?.n??0;
  }

  async reserve(accountId:string,input:{displayName:unknown;adult:unknown},now:number,id:string):Promise<ReserveResult> {
    if(input.adult!==true)return {status:"refused",reason:"adult_required"};
    const displayName=cleanDisplayName(input.displayName);
    if(!displayName)return {status:"refused",reason:"invalid_name"};
    const key=nameKey(displayName);
    if(key.length<NAME_MIN)return {status:"refused",reason:"invalid_name"};
    if(isBlockedName(key))return {status:"refused",reason:"name_blocked"};
    if(await this.read(accountId))return {status:"refused",reason:"already_reserved"};
    // Two attempts: a concurrent reservation can take the same next ordinal, and
    // the unique index then refuses this one; the second attempt reads it again.
    for(let attempt=0;attempt<2;attempt++) {
      try {
        await this.db.batch([
          this.db.prepare(`INSERT INTO person_name_reservations(id,account_id,display_name,name_key,adult_attested_at,founding_ordinal,created_at)
            SELECT ?,?,?,?,?,
              CASE WHEN (SELECT COALESCE(MAX(founding_ordinal),0) FROM person_name_reservations)<${FOUNDING_MEMBER_LIMIT}
                THEN (SELECT COALESCE(MAX(founding_ordinal),0)+1 FROM person_name_reservations) ELSE NULL END,?`)
            .bind(id,accountId,displayName,key,now,now),
          this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
            SELECT ?,?,'person.name_reserved',?,json_object('foundingOrdinal',founding_ordinal),?
            FROM person_name_reservations WHERE id=?`)
            .bind(`name-reservation:${id}`,accountId,accountId,now,id),
        ]);
        const reservation=await this.read(accountId);
        return reservation?{status:"reserved",reservation}:{status:"refused",reason:"already_reserved"};
      } catch(error) {
        const message=error instanceof Error?error.message:String(error);
        if(/person_name_reservations\.name_key|person_name_reservations_key/.test(message))return {status:"refused",reason:"name_taken"};
        if(/person_name_reservations\.account_id|person_name_reservations_account/.test(message))return {status:"refused",reason:"already_reserved"};
        if(attempt===0&&/founding_ordinal|person_name_reservations_founding/.test(message))continue;
        throw error;
      }
    }
    throw new Error("Name reservation could not be recorded");
  }
}

import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { NameReservationService, type Reservation } from "./name-reservation.ts";
import { PersonProfileService, type PersonProfile } from "./profile.ts";
import { personBoard, personStanding, type PersonRow } from "./board.ts";
import { PersonPortraitService, type PortraitInfo } from "./portrait.ts";

const service=()=>{
  const db=(env as {DB?:D1Database}).DB;
  return db?new NameReservationService(db as unknown as Database):null;
};

/** The viewer's active reservation; null when there is none or the database is unreachable. */
export async function readReservationFor(accountId:string):Promise<Reservation|null> {
  try { return await service()?.read(accountId)??null; } catch { return null; }
}

/** The real number of active reservations, or null when it cannot be read (then nothing is shown). */
export async function reservationCount():Promise<number|null> {
  try { return await service()?.count()??null; } catch { return null; }
}

/** The viewer's People profile; `value` is null when there is none or it cannot be read. */
export async function readPersonProfileFor(accountId:string):Promise<{value:PersonProfile|null}> {
  const db=(env as {DB?:D1Database}).DB;
  try { return {value:db?await new PersonProfileService(db as unknown as Database).read(accountId):null}; } catch { return {value:null}; }
}

/** The live People board, or null when it cannot be read (then the page says nothing about it). */
export async function readPersonBoard():Promise<PersonRow[]|null> {
  const db=(env as {DB?:D1Database}).DB;
  if(!db)return null;
  try { return await personBoard(db as unknown as Database,"live"); }
  catch { console.error("person_board_unavailable"); return null; }
}

/** The viewer's own portrait record (no bytes), or null. */
export async function readPersonPortraitFor(accountId:string):Promise<PortraitInfo|null> {
  const db=(env as {DB?:D1Database}).DB;
  try { return db?await new PersonPortraitService(db as unknown as Database).read(accountId):null; } catch { return null; }
}

/** The viewer's own place on the People board of this deployment's money, and what it takes to pass the one above; null when not listed. */
export async function readPersonStanding(accountId:string):Promise<{rank:number;passMinor:number|null}|null> {
  const db=(env as {DB?:D1Database}).DB;
  if(!db)return null;
  // The live board, like the public /people page: a test ledger never reads as real standing (review of #190).
  try { return await personStanding(db as unknown as Database,accountId,"live"); } catch { return null; }
}

import { env } from "cloudflare:workers";
import type { Database } from "../preseason/repository.ts";
import { NameReservationService, type Reservation } from "./name-reservation.ts";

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

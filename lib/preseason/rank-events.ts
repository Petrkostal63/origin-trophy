import { PreseasonRepository, type Database } from "./repository.ts";

/**
 * P0.6 rank-change events. After a payment state is committed, the board is
 * recalculated from the ledger and compared with the ranks last recorded in
 * `participant_events`; each difference becomes an event: rank_changed,
 * entered/left_top_10, entered/left_top_3, new_number_one, podium_changed,
 * participant_overtaken and highest_rank_reached.
 *
 * The previous state is read from the events themselves, not kept in memory,
 * so this is replayable: running it again with nothing changed writes
 * nothing, and a run that failed after the payment committed is caught up by
 * the next one. Every event is keyed by its cause, so a retry of the same
 * cause cannot write it twice.
 */
export type RankState={rank:number|null;best:number|null};
export type RankEvent={participantId:string;kind:string;payload:Record<string,unknown>};

/** The events that turn the recorded ranks into the board's current ranks. */
export function rankEvents(previous:ReadonlyMap<string,RankState>,current:ReadonlyMap<string,number>):RankEvent[] {
  const events:RankEvent[]=[];
  const ids=new Set([...previous.keys(),...current.keys()]);
  const before=(id:string)=>previous.get(id)?.rank??null;
  const after=(id:string)=>current.get(id)??null;
  const within=(rank:number|null,limit:number)=>rank!==null&&rank<=limit;
  for(const id of [...ids].sort()) {
    const from=before(id),to=after(id);
    if(from===to)continue;
    events.push({participantId:id,kind:"rank_changed",payload:{from,to}});
    for(const limit of [10,3]) {
      if(!within(from,limit)&&within(to,limit))events.push({participantId:id,kind:`entered_top_${limit}`,payload:{rank:to}});
      if(within(from,limit)&&!within(to,limit))events.push({participantId:id,kind:`left_top_${limit}`,payload:{rank:to}});
    }
    const best=previous.get(id)?.best??null;
    if(to!==null&&(best===null||to<best))events.push({participantId:id,kind:"highest_rank_reached",payload:{rank:to}});
    // Who this participant passed: those it was behind (or absent from) and is now ahead of.
    if(to!==null)for(const other of ids) {
      if(other===id)continue;
      const otherFrom=before(other),otherTo=after(other);
      const wasAhead=otherFrom!==null&&(from===null||from>otherFrom);
      if(wasAhead&&otherTo!==null&&to<otherTo)events.push({participantId:other,kind:"participant_overtaken",payload:{by:id,rank:otherTo}});
    }
  }
  const leader=(ranks:(id:string)=>number|null)=>[...ids].find(id=>ranks(id)===1)??null;
  const podium=(ranks:(id:string)=>number|null)=>[...ids].filter(id=>within(ranks(id),3)).sort((a,b)=>ranks(a)!-ranks(b)!);
  const newLeader=leader(after);
  if(newLeader&&newLeader!==leader(before))events.push({participantId:newLeader,kind:"new_number_one",payload:{previous:leader(before)}});
  const podiumBefore=podium(before),podiumAfter=podium(after);
  if(podiumAfter.length&&podiumAfter.join("|")!==podiumBefore.join("|"))
    events.push({participantId:podiumAfter[0],kind:"podium_changed",payload:{before:podiumBefore,after:podiumAfter}});
  return events;
}

/**
 * Record the rank events for the board an order belongs to. `causeId` is what
 * moved the board (the provider event); it keys every event written.
 * Returns how many events were written.
 */
export async function recordRankEvents(db:Database,orderId:string,causeId:string,now:number):Promise<number> {
  const order=await db.prepare("SELECT campaign_id AS campaignId, mode, currency FROM payment_orders WHERE id=?")
    .bind(orderId).first<{campaignId:string;mode:"test"|"live";currency:string}>();
  if(!order)return 0;
  const pending=await pendingRankEvents(db,order);
  if(!pending)return 0;
  const {universe,events}=pending;
  if(!events.length)return 0;
  await db.batch(events.map(event=>db.prepare(`INSERT OR IGNORE INTO participant_events
    (id, participant_id, universe_id, kind, deduplication_key, payload_json, occurred_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(crypto.randomUUID(),event.participantId,universe.id,event.kind,`${event.kind}:${event.participantId}:${causeId}${event.kind==="participant_overtaken"?`:${String(event.payload.by)}`:""}`,
      JSON.stringify(event.payload),now,now)));
  return events.length;
}

/**
 * The rank events the board owes for one scope: what the recorded ranks lack
 * against the current board. Empty when the recorded events are up to date;
 * non-empty means a payment moved the board and its events were not written
 * (the operator overview reports that as a stale ranking).
 */
export async function pendingRankEvents(db:Database,order:{campaignId:string;mode:"test"|"live";currency:string}):
  Promise<{universe:{id:string};events:RankEvent[]}|null> {
  const universe=await db.prepare(`SELECT id FROM ranking_universes WHERE participant_type='business' AND campaign_id=? AND mode=? AND currency=?`)
    .bind(order.campaignId,order.mode,order.currency).first<{id:string}>();
  if(!universe)return null;
  const board=await new PreseasonRepository(db).board(order);
  // A company's participant, from its orders in this campaign: the board is by company, the events by participant.
  const links=(await db.prepare(`SELECT DISTINCT company_id AS companyId, participant_id AS participantId FROM payment_orders
    WHERE campaign_id=? AND mode=? AND currency=? AND company_id IS NOT NULL`).bind(order.campaignId,order.mode,order.currency)
    .all<{companyId:string;participantId:string}>()).results;
  const participantOf=new Map(links.map(link=>[link.companyId,link.participantId]));
  const current=new Map<string,number>();
  for(const row of board) {const id=participantOf.get(row.id);if(id)current.set(id,row.rank);}
  const recorded=(await db.prepare(`SELECT participant_id AS participantId, payload_json AS payload FROM participant_events
    WHERE universe_id=? AND kind IN ('rank_changed','highest_rank_reached') ORDER BY occurred_at, created_at, rowid`)
    .bind(universe.id).all<{participantId:string;payload:string}>()).results;
  const previous=new Map<string,RankState>();
  for(const row of recorded) {
    const payload=JSON.parse(row.payload) as {to?:number|null;rank?:number};
    const state=previous.get(row.participantId)??{rank:null,best:null};
    if("to" in payload)state.rank=payload.to??null;
    else if(typeof payload.rank==="number")state.best=state.best===null?payload.rank:Math.min(state.best,payload.rank);
    previous.set(row.participantId,state);
  }
  return {universe,events:rankEvents(previous,current)};
}

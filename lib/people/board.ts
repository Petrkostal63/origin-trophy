import type { Database } from "../preseason/repository.ts";

/**
 * The People board (P0.3P): individuals ranked by descending net eligible
 * rank credit in the person universe's commercial ledger - the same ledger
 * whose guard refuses credit beyond confirmed eligible support, and where a
 * refund or chargeback writes the debit that takes the credit away.
 *
 * A person is listed only when every gate holds at once: a published,
 * ranking-eligible, moderation-clear person participant owned by an account
 * whose People entry a reviewer approved, under a reservation that is still
 * active. The name shown is the reservation's (review of #183, finding 5).
 * One board is one universe: the published person universe of PEOPLE_BOARD
 * (campaign, currency) in the given mode - never several currencies or a draft
 * universe added together (review of #183, board findings 1-2). Support that
 * is reversed or disputed does not count, and a ledger row must belong to its
 * support's recipient and currency. Ties go to whoever reached their total
 * first (the earlier final change), then the participant id. Only orders made
 * since the current reservation count, so support paid under a name that was
 * later released never ranks under the account's next name. Nothing is invented: an
 * empty result is an empty board.
 */
export type PersonRow={rank:number;displayName:string;country:string;category:string;portraitId:string|null};
/** A row with its support total and owner: server-side only, for the owner's own standing (never rendered for others). */
type RankedRow=PersonRow&{netMinor:number;accountId:string};
/** The People launch board's universe. Nothing creates it yet: the individuals' payment slice must create exactly this campaign and currency, or the board stays empty. */
export const PEOPLE_BOARD={campaignId:"people-launch",currency:"EUR"} as const;

export async function personBoard(db:Database,mode:"test"|"live",limit=100,scope:{campaignId:string;currency:string}=PEOPLE_BOARD):Promise<PersonRow[]> {
  return (await rankedPeople(db,mode,limit,scope)).map(row=>({rank:row.rank,displayName:row.displayName,country:row.country,
    category:row.category,portraitId:row.portraitId}));
}

/**
 * The owner's own place and an amount that passes the person above, from the
 * same ranking as the public board. The amount is rounded up to whole tens of
 * euros and is never below the EUR 10 minimum, so it is enough, it is payable,
 * and it does not reveal the neighbour's exact total (review of #190). Null
 * when the person is not among the first 500.
 */
export async function personStanding(db:Database,accountId:string,mode:"test"|"live"):Promise<{rank:number;passMinor:number|null}|null> {
  const rows=await rankedPeople(db,mode,500,PEOPLE_BOARD);
  const own=rows.find(row=>row.accountId===accountId);
  if(!own)return null;
  const above=rows.find(row=>row.rank===own.rank-1);
  const exact=above?above.netMinor-own.netMinor+1:null;
  return {rank:own.rank,passMinor:exact===null?null:Math.max(1000,Math.ceil(exact/1000)*1000)};
}

async function rankedPeople(db:Database,mode:"test"|"live",limit:number,scope:{campaignId:string;currency:string}):Promise<RankedRow[]> {
  const rows=(await db.prepare(`SELECT p.id AS participantId,pp.account_id AS accountId,r.display_name AS displayName,pp.country,pp.category,
      SUM(CASE l.direction WHEN 'credit' THEN l.amount_minor ELSE -l.amount_minor END) AS net,
      MAX(l.effective_at) AS reachedAt,MAX(pt.id) AS portraitId
    FROM commercial_ledger_entries l
    JOIN support_records s ON s.id=l.support_id AND s.recipient_participant_id=l.participant_id AND s.currency=l.currency
      AND s.state IN ('confirmed','partially_reversed')
    JOIN ranking_universes u ON u.id=s.universe_id AND u.participant_type='person' AND u.mode=? AND u.state='published'
      AND u.campaign_id=? AND u.currency=? AND l.currency=u.currency
    JOIN participants p ON p.id=l.participant_id AND p.type='person' AND p.ranking_eligible=1
      AND p.publication_state='published' AND p.moderation_state='clear'
    JOIN person_participants o ON o.participant_id=p.id
    JOIN person_profiles pp ON pp.account_id=o.owner_account_id AND pp.state='approved'
    JOIN person_name_reservations r ON r.id=pp.reservation_id AND r.account_id=pp.account_id AND r.released_at IS NULL
    JOIN accounts a ON a.id=pp.account_id AND a.disabled_at IS NULL
    -- Only money paid under the name shown now: support never follows a released name to the next one (founder decision 2026-10-27).
    -- Rank credit is always written for one order (lib/preseason/reconcile.ts); a row without one would not rank.
    JOIN payment_orders po ON po.id=l.order_id AND po.created_at>=r.created_at
    LEFT JOIN person_portraits pt ON pt.account_id=pp.account_id AND pt.state='approved'
    WHERE l.category='eligible_rank_credit'
    GROUP BY p.id HAVING SUM(CASE l.direction WHEN 'credit' THEN l.amount_minor ELSE -l.amount_minor END)>0
    ORDER BY net DESC,reachedAt ASC,p.id ASC LIMIT ?`).bind(mode,scope.campaignId,scope.currency,Math.min(Math.max(limit,1),500))
    .all<{participantId:string;accountId:string;displayName:string;country:string;category:string;portraitId:string|null;net:number}>()).results;
  return rows.map((row,i)=>({rank:i+1,displayName:row.displayName,country:row.country,category:row.category,portraitId:row.portraitId??null,
    netMinor:Number(row.net),accountId:row.accountId}));
}

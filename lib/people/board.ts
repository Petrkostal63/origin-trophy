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
 * Ties go to whoever reached the total first (the latest credit is earliest),
 * then the participant id, so the order is stable. Nothing is invented: an
 * empty result is an empty board.
 */
export type PersonRow={rank:number;participantId:string;displayName:string;country:string;category:string};

export async function personBoard(db:Database,mode:"test"|"live",limit=100):Promise<PersonRow[]> {
  const rows=(await db.prepare(`SELECT p.id AS participantId,r.display_name AS displayName,pp.country,pp.category,
      SUM(CASE l.direction WHEN 'credit' THEN l.amount_minor ELSE -l.amount_minor END) AS net,
      MAX(l.effective_at) AS reachedAt
    FROM commercial_ledger_entries l
    JOIN support_records s ON s.id=l.support_id
    JOIN ranking_universes u ON u.id=s.universe_id AND u.participant_type='person' AND u.mode=?
    JOIN participants p ON p.id=l.participant_id AND p.type='person' AND p.ranking_eligible=1
      AND p.publication_state='published' AND p.moderation_state='clear'
    JOIN person_participants o ON o.participant_id=p.id
    JOIN person_profiles pp ON pp.account_id=o.owner_account_id AND pp.state='approved'
    JOIN person_name_reservations r ON r.id=pp.reservation_id AND r.account_id=pp.account_id AND r.released_at IS NULL
    JOIN accounts a ON a.id=pp.account_id AND a.disabled_at IS NULL
    WHERE l.category='eligible_rank_credit'
    GROUP BY p.id HAVING net>0
    ORDER BY net DESC,reachedAt ASC,p.id ASC LIMIT ?`).bind(mode,Math.min(Math.max(limit,1),500))
    .all<{participantId:string;displayName:string;country:string;category:string}>()).results;
  return rows.map((row,i)=>({rank:i+1,participantId:row.participantId,displayName:row.displayName,country:row.country,category:row.category}));
}

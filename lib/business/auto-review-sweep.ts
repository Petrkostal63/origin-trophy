import type { Database } from "../preseason/repository.ts";
import { AutoReviewService, type AutoReviewMode } from "./auto-review.ts";
import type { AiJudge } from "./ai-review.ts";

/**
 * Runs the automatic review (lib/business/auto-review.ts) from the mail
 * Worker's minute-by-minute cron, where a run may take minutes, instead of
 * after the submit response, which Cloudflare cuts off after about 30 seconds
 * (independent review of #155, finding A).
 *
 * It takes first submissions waiting for a decision that nobody has decided
 * on and the automatic review has not yet finished: no human transition, no
 * automatic transition, no findings row. Each run is claimed in SQL first, so
 * two overlapping sweeps never review the same application, and an
 * application is tried at most MAX_ATTEMPTS times, ten minutes apart. A run
 * that failed only on an unreachable source is retried; the last attempt
 * always leaves a findings row.
 *
 * The clock is read for every claim and run, not once per sweep: a sweep can
 * take minutes, and a stale timestamp would let the next sweep claim an
 * application that is still being reviewed (review of #156, finding 1).
 */
export const MAX_ATTEMPTS=3;
export const RETRY_AFTER_MS=10*60*1000;
export const PER_SWEEP=5;

type Fetch=(input:string,init?:RequestInit)=>Promise<Response>;

export async function sweepAutoReview(db:Database,clock:()=>number,mode:AutoReviewMode,judge:AiJudge|null,
  fetcher:Fetch=fetch,limit=PER_SWEEP):Promise<{reviewed:number;approved:number;retrying:number}> {
  if(mode==="off")return {reviewed:0,approved:0,retrying:0};
  const now=clock();
  const waiting=await db.prepare(`SELECT app.id AS applicationId,app.company_id AS companyId FROM applications app
    WHERE app.state='submitted' AND app.attested_at IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM audit_events e WHERE e.target_id=app.id
        AND (e.action='application.auto_review'
          OR (e.action='application.transition' AND (e.actor_id IS NULL OR e.actor_id<>app.applicant_id))))
      AND NOT EXISTS (SELECT 1 FROM auto_review_runs r WHERE r.application_id=app.id
        AND (r.attempts>=? OR r.last_started_at>?))
    ORDER BY app.updated_at LIMIT ?`).bind(MAX_ATTEMPTS,now-RETRY_AFTER_MS,limit)
    .all<{applicationId:string;companyId:string}>();
  const service=new AutoReviewService(db);
  let reviewed=0,approved=0,retrying=0;
  for(const {applicationId,companyId} of waiting.results) {
    const startedAt=clock();
    // The claim: only the sweep whose write lands reviews this application now.
    const claim=await db.prepare(`INSERT INTO auto_review_runs(application_id,attempts,last_started_at) VALUES (?,1,?)
      ON CONFLICT(application_id) DO UPDATE SET attempts=attempts+1,last_started_at=excluded.last_started_at
        WHERE auto_review_runs.attempts<? AND auto_review_runs.last_started_at<=?
      RETURNING application_id AS applicationId,attempts`).bind(applicationId,startedAt,MAX_ATTEMPTS,startedAt-RETRY_AFTER_MS)
      .all<{applicationId:string;attempts:number}>();
    if(claim.results.length!==1)continue;
    reviewed++;
    try {
      const result=await service.run(companyId,startedAt,mode,fetcher,judge,
        {retryUnavailable:Number(claim.results[0].attempts)<MAX_ATTEMPTS});
      if(result.status==="approved")approved++;
      if(result.status==="retry")retrying++;
    } catch { console.error(JSON.stringify({event:"auto_review.failed"})); }
  }
  return {reviewed,approved,retrying};
}

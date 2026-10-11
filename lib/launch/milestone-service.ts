import { PreseasonRepository, type Database } from "../preseason/repository.ts";
import { launchPricing, type Pricing } from "../preseason/rules.ts";
import { confirmedWaitlistCount, nthWaitlistConfirmationAt } from "../waitlist/service.ts";
import {
  currentCountFor, milestoneDefinitions, milestonePosts, milestoneTitle, reachedMilestones,
  type MilestoneCounts, type MilestoneDefinition, type MilestoneKind, type MilestonePost, type MilestoneTitle,
} from "./milestones.ts";

/**
 * Where milestones meet the database: the real counts go in, the stored
 * "first reached" records and the ready-to-post texts come out.
 *
 * The live campaign is the only source of company numbers. A test-mode payment
 * is never a company, so it can never reach a milestone.
 */

/** The public address every post links to. Not the deployment's own origin: a preview host is not for sharing. */
export const PUBLIC_SITE_URL="https://origintrophy.com";
export const LAUNCH_CAMPAIGN={campaignId:"preseason",mode:"live"} as const;

export type ReachedMilestoneView={
  id:string;kind:MilestoneKind;threshold:number;title:MilestoneTitle;
  /** The real number now, which may be past the threshold. */
  currentCount:number;
  /** When the Nth company or sign-up was confirmed: the real moment, not the moment somebody looked. */
  reachedAt:number;
  /** When an operator's page first saw it. Null only if the record could not be written. */
  recordedAt:number|null;
  posts:MilestonePost[];
};
export type UpcomingMilestoneView={id:string;kind:MilestoneKind;threshold:number;title:MilestoneTitle;currentCount:number};
/**
 * A milestone that was recorded when the count reached it, and whose live count is
 * now below the threshold (refunds, say). The record stays - it is history - but
 * nothing here may be presented, or reposted, as reached today.
 */
export type RetractedMilestoneView={
  id:string;kind:MilestoneKind;threshold:number;title:MilestoneTitle;currentCount:number;reachedAt:number;recordedAt:number;
};
export type MilestoneReport={
  counts:MilestoneCounts;reached:ReachedMilestoneView[];upcoming:UpcomingMilestoneView[];
  noLongerReached:RetractedMilestoneView[];
};

type StoredMilestone={id:string;reachedAt:number;recordedAt:number};

export class LaunchMilestoneService {
  private readonly db:Database;
  private readonly repository:PreseasonRepository;
  constructor(db:Database) { this.db=db;this.repository=new PreseasonRepository(db); }

  private async pricing():Promise<Pricing> {
    return (await this.repository.pricing(LAUNCH_CAMPAIGN.campaignId))??launchPricing;
  }

  /** The real, confirmed numbers. */
  async counts():Promise<MilestoneCounts> {
    const [confirmedCompanies,confirmedWaitlist]=await Promise.all([
      this.repository.confirmedEntryCount(LAUNCH_CAMPAIGN),confirmedWaitlistCount(this.db)]);
    return {confirmedCompanies,confirmedWaitlist};
  }

  private async reachedAt(definition:MilestoneDefinition):Promise<number|null> {
    return definition.kind==="waitlist"
      ?nthWaitlistConfirmationAt(this.db,definition.threshold)
      :this.repository.nthEntryConfirmedAt(LAUNCH_CAMPAIGN,definition.threshold);
  }

  /**
   * Records every milestone the real counts have reached and returns the report.
   *
   * Idempotent: a milestone is written once, for ever, by `INSERT OR IGNORE` on
   * its id, so a second run, a second operator or a later, larger count changes
   * nothing already recorded. The audit event has a fixed id for the same reason
   * and is written only by the statement that actually recorded the row. The
   * write itself re-checks, in SQL, that the actor is an enabled administrator.
   */
  async sync(actorAccountId:string,now:number):Promise<MilestoneReport> {
    const pricing=await this.pricing();
    const counts=await this.counts();
    const reached=reachedMilestones(counts,pricing);
    for(const definition of reached) {
      const reachedAt=(await this.reachedAt(definition))??now;
      const count=currentCountFor(definition,counts);
      await this.db.batch([
        this.db.prepare(`INSERT OR IGNORE INTO launch_milestones(id,kind,threshold,reached_at,reached_count,recorded_at,recorded_by)
          SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM accounts WHERE id=? AND platform_role='admin' AND disabled_at IS NULL)`)
          .bind(definition.id,definition.kind,definition.threshold,reachedAt,count,now,actorAccountId,actorAccountId),
        this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
          SELECT 'launch-milestone:'||id,?,'launch.milestone_recorded',id,?,? FROM launch_milestones
          WHERE id=? AND recorded_at=? AND recorded_by=?`)
          .bind(actorAccountId,JSON.stringify({kind:definition.kind,threshold:definition.threshold,
            reachedAt,reachedCount:count}),now,definition.id,now,actorAccountId),
      ]);
    }
    return this.report(pricing,counts,reached);
  }

  /** The report without writing anything. */
  async read():Promise<MilestoneReport> {
    const pricing=await this.pricing();
    const counts=await this.counts();
    return this.report(pricing,counts,reachedMilestones(counts,pricing));
  }

  private async report(pricing:Pricing,counts:MilestoneCounts,reached:MilestoneDefinition[]):Promise<MilestoneReport> {
    const stored=await this.db.prepare("SELECT id,reached_at AS reachedAt,recorded_at AS recordedAt FROM launch_milestones")
      .all<StoredMilestone>();
    const byId=new Map(stored.results.map(row=>[row.id,row]));
    const reachedIds=new Set(reached.map(definition=>definition.id));
    const views:ReachedMilestoneView[]=[];
    for(const definition of reached) {
      const record=byId.get(definition.id);
      views.push({id:definition.id,kind:definition.kind,threshold:definition.threshold,title:milestoneTitle(definition),
        currentCount:currentCountFor(definition,counts),
        reachedAt:record?Number(record.reachedAt):((await this.reachedAt(definition))??0),
        recordedAt:record?Number(record.recordedAt):null,
        posts:milestonePosts(definition,PUBLIC_SITE_URL)});
    }
    // Most recently reached first: that is the one an operator is about to post.
    views.sort((a,b)=>b.reachedAt-a.reachedAt||b.threshold-a.threshold||a.id.localeCompare(b.id));
    const definitions=milestoneDefinitions(pricing);
    // Recorded, but the live count is below the threshold now: kept apart from
    // both "reached" (no posts to repost) and "not reached yet" (it was once).
    const noLongerReached=definitions.filter(definition=>!reachedIds.has(definition.id)&&byId.has(definition.id))
      .map(definition=>{
        const record=byId.get(definition.id)!;
        return {id:definition.id,kind:definition.kind,threshold:definition.threshold,title:milestoneTitle(definition),
          currentCount:currentCountFor(definition,counts),reachedAt:Number(record.reachedAt),recordedAt:Number(record.recordedAt)};
      }).sort((a,b)=>b.reachedAt-a.reachedAt||a.id.localeCompare(b.id));
    const upcoming=definitions.filter(definition=>!reachedIds.has(definition.id)&&!byId.has(definition.id))
      .map(definition=>({id:definition.id,kind:definition.kind,threshold:definition.threshold,
        title:milestoneTitle(definition),currentCount:currentCountFor(definition,counts)}));
    return {counts,reached:views,upcoming,noLongerReached};
  }
}

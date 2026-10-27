import type { Database } from "../preseason/repository.ts";
import { BootstrapError } from "../auth/bootstrap-terminal.ts";
import { validateBootstrapAudit, type BootstrapAudit } from "../auth/operational-account.ts";

/**
 * Advertising (MASTER_PLAN §2.10). A separate commercial system: a placement
 * (a slot on a page, with a price, a sales window and a disclosure) holds
 * campaigns; a campaign shows one company's approved logo, a short line and a
 * link to an https address. Nothing here reads or writes support, the ledger
 * or a ranking, so an ad purchase never changes a sponsored position.
 *
 * A campaign renders only when all of this holds at the moment of the request:
 * its placement is active and inside its window, the campaign is approved and
 * inside its own dates, the company is verified, and the logo it was approved
 * with is still the company's approved logo. Anything else renders nothing.
 * Approving a campaign refuses an overlap with another approved campaign in the
 * same placement. Impressions and clicks are daily counts only.
 */
export type LiveAd={campaignId:string;companyName:string;headline:string;assetId:string};

/** An https address on a public host name: no credentials, no IP literals, no localhost. */
export function validDestination(value:unknown):string|null {
  if(typeof value!=="string"||value.length>500)return null;
  let url:URL;
  try { url=new URL(value); } catch { return null; }
  if(url.protocol!=="https:"||url.username||url.password||url.port)return null;
  const host=url.hostname.toLowerCase();
  if(!host.includes(".")||host.endsWith(".localhost")||host==="localhost"||/^[\d.]+$/.test(host)||host.startsWith("["))return null;
  return url.toString();
}

const day=(now:number)=>new Date(now).toISOString().slice(0,10);

export async function liveAd(db:Database,surface:string,now:number):Promise<LiveAd|null> {
  return await db.prepare(`SELECT c.id AS campaignId,co.name AS companyName,c.headline,c.asset_id AS assetId
    FROM ad_campaigns c JOIN ad_placements p ON p.id=c.placement_id
    JOIN companies co ON co.id=c.company_id AND co.verification='verified'
    JOIN brand_assets b ON b.id=c.asset_id AND b.company_id=c.company_id AND b.state='approved'
    WHERE p.surface=? AND p.active=1 AND p.starts_at<=? AND p.ends_at>? AND c.state='approved' AND c.starts_at<=? AND c.ends_at>?
    ORDER BY c.starts_at,c.id LIMIT 1`).bind(surface,now,now,now,now).first<LiveAd>();
}

export async function countAd(db:Database,campaignId:string,kind:"impressions"|"clicks",now:number):Promise<void> {
  await db.prepare(`INSERT INTO ad_stats(campaign_id,day,${kind}) SELECT ?,?,1 WHERE EXISTS (SELECT 1 FROM ad_campaigns WHERE id=?)
    ON CONFLICT(campaign_id,day) DO UPDATE SET ${kind}=${kind}+1`).bind(campaignId,day(now),campaignId).all();
}

/** The destination of a campaign that renders now, for the click route; null otherwise. */
export async function liveDestination(db:Database,campaignId:string,now:number):Promise<string|null> {
  // The same conditions as liveAd: a click works exactly while the ad renders (review of #188).
  const row=await db.prepare(`SELECT c.destination FROM ad_campaigns c JOIN ad_placements p ON p.id=c.placement_id
    JOIN companies co ON co.id=c.company_id AND co.verification='verified'
    JOIN brand_assets b ON b.id=c.asset_id AND b.company_id=c.company_id AND b.state='approved'
    WHERE c.id=? AND c.state='approved' AND c.starts_at<=? AND c.ends_at>? AND p.active=1 AND p.starts_at<=? AND p.ends_at>?`)
    .bind(campaignId,now,now,now,now).first<{destination:string}>();
  return row?validDestination(row.destination):null;
}

// Operator SQL for scripts/ads.ts: one atomic D1 import each, audited. A
// guarded change that matches nothing leaves the audit row's target NULL, its
// NOT NULL constraint fails and the import rolls back.
const q=(value:string)=>`'${value.replace(/'/g,"''")}'`;
const auditRow=(audit:BootstrapAudit,action:string,target:string,details:Record<string,string|number>,now:number)=>
  `INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES(${q(`${action}:${audit.operationId}`)},NULL,${q(action)},${target},`+
  `json_object('source','trusted_manual_cli','operator',${q(audit.operator)},'reason',${q(audit.reason)},'operationId',${q(audit.operationId)}${
    Object.entries(details).map(([k,v])=>`,${q(k)},${typeof v==="number"?v:q(v)}`).join("")}),${now});`;
const slug=/^[a-z0-9-]{3,64}$/;
const whole=(v:unknown,min=0)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min;

export type PlacementInput={id:string;name:string;surface:string;priceMinor:number;startsAt:number;endsAt:number;disclosure:string};
export function placementSql(input:PlacementInput,now:number,auditInput:BootstrapAudit):string {
  const audit=validateBootstrapAudit(auditInput);
  if(!slug.test(input.id)||!slug.test(input.surface))throw new BootstrapError("Placement id and surface must be lowercase slugs");
  if(typeof input.name!=="string"||!input.name.trim()||input.name.length>80)throw new BootstrapError("Placement name is required (80 characters at most)");
  if(typeof input.disclosure!=="string"||!input.disclosure.trim()||input.disclosure.length>40)throw new BootstrapError("A disclosure label is required");
  if(!whole(input.priceMinor)||!whole(input.startsAt)||!whole(input.endsAt)||input.endsAt<=input.startsAt)throw new BootstrapError("Invalid price or window");
  return [`INSERT INTO ad_placements(id,name,surface,price_minor,currency,starts_at,ends_at,active,disclosure) VALUES(${q(input.id)},${q(input.name.trim())},${q(input.surface)},${input.priceMinor},'EUR',${input.startsAt},${input.endsAt},1,${q(input.disclosure.trim())});`,
    auditRow(audit,"ad.placement_created",q(input.id),{priceMinor:input.priceMinor},now)].join("\n");
}

export type CampaignInput={id:string;placementId:string;companySlug:string;headline:string;destination:string;startsAt:number;endsAt:number;paymentReference?:string};
export function campaignSql(input:CampaignInput,now:number,auditInput:BootstrapAudit):string {
  const audit=validateBootstrapAudit(auditInput);
  if(!slug.test(input.id)||!slug.test(input.placementId))throw new BootstrapError("Campaign and placement ids must be lowercase slugs");
  if(typeof input.companySlug!=="string"||!/^[a-z0-9-]{1,100}$/.test(input.companySlug))throw new BootstrapError("Company slug is required");
  if(typeof input.headline!=="string"||!input.headline.trim()||input.headline.length>80)throw new BootstrapError("Headline is required (80 characters at most)");
  const destination=validDestination(input.destination);
  if(!destination)throw new BootstrapError("Destination must be an https address on a public host");
  if(!whole(input.startsAt)||!whole(input.endsAt)||input.endsAt<=input.startsAt)throw new BootstrapError("Invalid campaign dates");
  if(input.paymentReference!==undefined&&(typeof input.paymentReference!=="string"||input.paymentReference.length>120))
    throw new BootstrapError("Payment reference: text, 120 characters at most");
  const reference=input.paymentReference?q(input.paymentReference):"NULL";
  // The company's approved logo at creation is the creative; the campaign never renders another one.
  return [`INSERT INTO ad_campaigns(id,placement_id,company_id,asset_id,order_id,destination,state,starts_at,ends_at,headline,payment_reference,created_at,updated_at)
SELECT ${q(input.id)},p.id,c.id,b.id,NULL,${q(destination)},'pending',${input.startsAt},${input.endsAt},${q(input.headline.trim())},${reference},${now},${now}
FROM ad_placements p JOIN companies c ON c.slug=${q(input.companySlug)} AND c.verification='verified'
JOIN brand_assets b ON b.id=(SELECT ba.id FROM brand_assets ba WHERE ba.company_id=c.id AND ba.state='approved' ORDER BY ba.approved_at DESC LIMIT 1)
WHERE p.id=${q(input.placementId)} AND p.starts_at<=${input.startsAt} AND p.ends_at>=${input.endsAt};`,
    auditRow(audit,"ad.campaign_created",`(SELECT id FROM ad_campaigns WHERE id=${q(input.id)} AND created_at=${now})`,{placementId:input.placementId},now)].join("\n");
}

export function decideCampaignSql(campaignId:string,decision:"approve"|"reject"|"pause",reason:string,now:number,auditInput:BootstrapAudit):string {
  const audit=validateBootstrapAudit(auditInput);
  if(!slug.test(campaignId))throw new BootstrapError("Campaign id must be a lowercase slug");
  const state=decision==="approve"?"approved":decision==="reject"?"rejected":"paused";
  const from=decision==="pause"?"('approved')":"('pending','paused')";
  // An approval may not overlap another approved campaign in the same placement.
  // Per surface, not per placement: two placements on one page must not show two ads at once (review of #188).
  const overlap=decision==="approve"?` AND NOT EXISTS (SELECT 1 FROM ad_campaigns o JOIN ad_placements op ON op.id=o.placement_id
  WHERE op.surface=(SELECT surface FROM ad_placements WHERE id=ad_campaigns.placement_id)
  AND o.id<>ad_campaigns.id AND o.state='approved' AND o.starts_at<ad_campaigns.ends_at AND o.ends_at>ad_campaigns.starts_at)`:"";
  return [`UPDATE ad_campaigns SET state='${state}',review_reason=${q(reason.slice(0,500))},reviewed_at=${now},updated_at=${now}
WHERE id=${q(campaignId)} AND state IN ${from}${overlap};`,
    auditRow(audit,`ad.campaign_${state}`,`(SELECT id FROM ad_campaigns WHERE id=${q(campaignId)} AND reviewed_at=${now} AND state='${state}')`,{},now)].join("\n");
}

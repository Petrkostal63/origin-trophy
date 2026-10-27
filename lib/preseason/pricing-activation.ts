import { BootstrapError } from "../auth/bootstrap-terminal.ts";
import { validateBootstrapAudit, type BootstrapAudit } from "../auth/operational-account.ts";
import { pricingSchema, type Pricing } from "./rules.ts";

/**
 * Activating a new price list through the trusted manual CLI
 * (scripts/activate-pricing.ts), so prices change without a code release.
 *
 * The config is validated with the same schema the checkout reads
 * (lib/preseason/rules.ts). One D1 import deactivates the campaign's current
 * version, stores and activates the new one and writes the audit row; the
 * import rolls back as a whole. A version id is used once: activating an id
 * that already exists fails, so a stored price list is never rewritten. Orders
 * already placed keep the version they name. A price list may not lower an
 * entry tier's minimum below EUR 10, the floor the founder approved for any
 * paid place.
 */
export type ActivationPlan={pricing:unknown;now:number;audit:BootstrapAudit};
export const MIN_ANY_TIER_MINOR=1000;
/** Campaigns whose checkout reads the active version (lib/business/checkout.ts). The floor applies to tiers; business top-ups have their own minimum (BUSINESS_TOPUP_MINIMUM_MINOR). */
export const ACTIVATABLE_CAMPAIGNS:readonly string[]=["preseason"];

const quote=(value:string)=>`'${value.replace(/'/g,"''")}'`;

export function parsePricing(value:unknown):Pricing {
  const parsed=pricingSchema.safeParse(value);
  if(!parsed.success)throw new BootstrapError(`Invalid price list: ${parsed.error.issues.map(i=>i.message).join("; ")}`);
  if(!/^[a-z0-9-]{3,64}$/.test(parsed.data.id))throw new BootstrapError("The price list id must be lowercase letters, digits and dashes");
  if(parsed.data.tiers.some(tier=>tier.minimumMinor<MIN_ANY_TIER_MINOR))throw new BootstrapError("No tier may be below EUR 10");
  // Only the company campaign reads its active version today; People checkout charges its fixed price list (review of #187).
  if(!ACTIVATABLE_CAMPAIGNS.includes(parsed.data.campaignId))throw new BootstrapError(`Only these campaigns can be repriced: ${ACTIVATABLE_CAMPAIGNS.join(", ")}`);
  return parsed.data;
}

export function pricingActivationSql(plan:ActivationPlan):string {
  const pricing=parsePricing(plan.pricing);
  if(!Number.isSafeInteger(plan.now)||plan.now<0)throw new BootstrapError("Invalid timestamp");
  const audit=validateBootstrapAudit(plan.audit);
  const campaign=quote(pricing.campaignId),id=quote(pricing.id);
  // Each statement guards itself, so even a non-atomic run cannot leave the campaign without its active version:
  // nothing is deactivated unless the new id is free, and the insert fails loudly when it is not.
  const auditId=quote(`pricing-activate:${audit.operationId}`);
  const fresh=`NOT EXISTS (SELECT 1 FROM pricing_versions WHERE id=${id}) AND NOT EXISTS (SELECT 1 FROM audit_events WHERE id=${auditId})`;
  return [
    `UPDATE pricing_versions SET active=0 WHERE campaign_id=${campaign} AND active=1 AND ${fresh};`,
    // The version id is checked by the unique key (a reuse fails loudly); the operation id by the guard.
    `INSERT INTO pricing_versions(id,campaign_id,config_json,active,created_at) SELECT ${id},${campaign},${quote(JSON.stringify(pricing))},1,${plan.now} WHERE NOT EXISTS (SELECT 1 FROM audit_events WHERE id=${auditId});`,
    `INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES(${quote(`pricing-activate:${audit.operationId}`)},NULL,'pricing.activated',${id},`,
    `json_object('source','trusted_manual_cli','operator',${quote(audit.operator)},'reason',${quote(audit.reason)},'operationId',${quote(audit.operationId)},'campaignId',${campaign}),${plan.now});`,
  ].join("\n");
}

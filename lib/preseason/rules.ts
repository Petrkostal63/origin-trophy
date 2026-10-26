import { z } from "zod";

const money = z.number().int().safe().nonnegative();
export const pricingSchema = z.object({
  id: z.string().min(1), campaignId: z.string().min(1), currency: z.literal("EUR"),
  startsAt: z.number().int().nonnegative(), endsAt: z.number().int().positive().nullable(),
  topupsEnabled: z.boolean(), minimumTopupMinor: money.positive(),
  foundingBadgeLimit: z.number().int().nonnegative(),
  tiers: z.array(z.object({ id:z.string().min(1), throughOrdinal:z.number().int().positive().nullable(), minimumMinor:money.positive() })).min(1),
}).superRefine((c,ctx)=>{
  let previous=0;
  const ids=new Set<string>();
  c.tiers.forEach((tier,i)=>{
    if(ids.has(tier.id)|| (i<c.tiers.length-1 && tier.throughOrdinal===null) ||
      (tier.throughOrdinal!==null && tier.throughOrdinal<=previous))
      ctx.addIssue({code:"custom",message:"Tier IDs and thresholds must be unique and ordered."});
    ids.add(tier.id); previous=tier.throughOrdinal??previous;
  });
  if(c.tiers.at(-1)?.throughOrdinal!==null) ctx.addIssue({code:"custom",message:"Final tier must be unbounded."});
  if(c.endsAt!==null&&c.endsAt<=c.startsAt) ctx.addIssue({code:"custom",message:"Invalid campaign window."});
});
export type Pricing = z.infer<typeof pricingSchema>;
export const launchPricing: Pricing = {
  id:"preseason-eur-v1",campaignId:"preseason",currency:"EUR",startsAt:0,endsAt:null,
  topupsEnabled:true,minimumTopupMinor:100/* individuals only; business top-ups use BUSINESS_TOPUP_MINIMUM_MINOR */,foundingBadgeLimit:10,
  tiers:[{id:"founding-ten",throughOrdinal:10,minimumMinor:2500},{id:"early-founders",throughOrdinal:100,minimumMinor:5000},{id:"standard",throughOrdinal:null,minimumMinor:10000}],
};
/**
 * The smallest top-up a BUSINESS may pay: EUR 10.00, founder-approved
 * 2026-10-05, issue #6. EUR 1.00 (`launchPricing.minimumTopupMinor`) is for
 * individuals only. A server-side value separate from the stored pricing
 * version, so a pricing version stored before this decision cannot lower it:
 * the business floor is never below this, whatever the version says.
 */
export const BUSINESS_TOPUP_MINIMUM_MINOR=1000;
/** The business top-up floor under a pricing version: the version's own minimum, but never below the business minimum. */
export const businessTopupMinimumMinor=(pricing:Pricing):number=>Math.max(pricing.minimumTopupMinor,BUSINESS_TOPUP_MINIMUM_MINOR);
export type EntryTier={from:number;through:number|null;minimumMinor:number;badge:boolean};
/**
 * A pricing's tiers as ordinal ranges for display: each tier runs from the
 * entry after the previous bound to its own bound (the last is open) - the
 * same ordinals `quoteEntry` uses. A tier carries the Founding Ten badge only
 * when every entry in it is within the badge limit, so a tier that runs past
 * the limit, or never ends, never promises the badge to entries that will not
 * get it.
 */
export function tiersOf(pricing:Pick<Pricing,"foundingBadgeLimit"|"tiers">):EntryTier[] {
  let from=1;
  return pricing.tiers.map(tier=>{
    const badge=tier.throughOrdinal!==null&&tier.throughOrdinal<=pricing.foundingBadgeLimit;
    const row={from,through:tier.throughOrdinal,minimumMinor:tier.minimumMinor,badge};
    from=(tier.throughOrdinal??from)+1;
    return row;
  });
}
/** Whether a pricing's campaign takes entries at `now` - the window `quoteEntry` enforces. */
export function campaignOpen(pricing:Pick<Pricing,"startsAt"|"endsAt">,now:number):boolean {
  return now>=pricing.startsAt&&(pricing.endsAt===null||now<pricing.endsAt);
}
export function quoteEntry(config:unknown, paidCompanyCount:number, now:number) {
  const c=pricingSchema.parse(config);
  if(!Number.isSafeInteger(paidCompanyCount)||paidCompanyCount<0) throw new Error("Invalid company count");
  if(now<c.startsAt||(c.endsAt!==null&&now>=c.endsAt)) throw new Error("Campaign is closed");
  const ordinal=paidCompanyCount+1;
  const tier=c.tiers.find(t=>t.throughOrdinal===null||ordinal<=t.throughOrdinal)!;
  return {pricingVersionId:c.id,pricingTierId:tier.id,minimumMinor:tier.minimumMinor,currency:c.currency,
    estimatedOrdinal:ordinal,foundingSpotsRemaining:Math.max(0,c.foundingBadgeLimit-paidCompanyCount)};
}

export type Order = {id:string;companyId:string;campaignId:string;mode:"test"|"live";kind:"entry"|"topup"|"advertising"|"games";amountMinor:number;supportMinor:number;currency:string};
export type PaymentEvent = {id:string;providerEventId:string;orderId:string;sequence:number;kind:"confirmed"|"refunded"|"disputed"|"reinstated";confirmedMinor:number;reversedMinor:number;occurredAt:number;recordedAt:number;payloadHash:string};
export type Company = {id:string;slug:string;name:string;country:string;sector:string;summary:string;website:string|null;verification:string;rankingEligible:boolean};
export type BoardRow = Company & {rank:number;supportMinor:number;attainedAt:number};
export function validateEvent(order:Order,event:PaymentEvent) {
  money.positive().parse(order.amountMinor); money.parse(order.supportMinor);
  money.parse(event.confirmedMinor);money.parse(event.reversedMinor);
  if(event.orderId!==order.id||order.supportMinor>order.amountMinor||
    event.confirmedMinor>order.amountMinor||event.reversedMinor>event.confirmedMinor||
    !Number.isSafeInteger(event.sequence)||event.sequence<1||
    !Number.isSafeInteger(event.occurredAt)||event.occurredAt<0)
    throw new Error("Invalid payment state");
}
// Conservative reversal allocation: refund/dispute reduces eligible support first.
// An explicit future allocation policy must version this rule before changing it.
export function eligibleSupport(order:Order,event:PaymentEvent) {
  validateEvent(order,event);
  return Math.max(0,Math.min(order.supportMinor,event.confirmedMinor)-event.reversedMinor);
}
/**
 * The Sponsored Founding Board. A company is listed only while it holds a LIVE
 * founding entry (`liveEntryCompanyIds`, read from founding_entries by the
 * repository): founder decision 2026-10-05, issue #6. A company whose entry was
 * removed - refunded in full or lost to a dispute - is not listed even while
 * top-up credit remains on the ledger. This filters the listing only; the
 * ledger and every total are unchanged.
 */
export function calculateBoard(companies:Company[],orders:Order[],events:PaymentEvent[],scope:{campaignId:string;mode:"test"|"live";currency:string},
  liveEntryCompanyIds:ReadonlySet<string>):BoardRow[] {
  const selected=new Map(orders.filter(o=>o.campaignId===scope.campaignId&&o.mode===scope.mode&&o.currency===scope.currency).map(o=>[o.id,o]));
  const seen=new Map<string,string>(); const versions=new Map<string,number>();
  const balances=new Map<string,number>();const totals=new Map<string,{value:number;time:number}>();
  // recordedAt gives stable applied order; provider sequence prevents stale delivery resurrecting credit.
  const sorted=[...events].sort((a,b)=>a.recordedAt-b.recordedAt||a.sequence-b.sequence||a.id.localeCompare(b.id));
  for(const e of sorted) {
    const o=selected.get(e.orderId); if(!o) continue;
    const fingerprint=JSON.stringify([e.orderId,e.sequence,e.kind,e.confirmedMinor,e.reversedMinor,e.occurredAt,e.payloadHash]);
    if(seen.has(e.providerEventId)) {if(seen.get(e.providerEventId)!==fingerprint)throw new Error("Conflicting provider replay");continue;}
    seen.set(e.providerEventId,fingerprint); validateEvent(o,e);
    if(e.sequence<=(versions.get(o.id)??0)) continue;
    versions.set(o.id,e.sequence);
    const value=eligibleSupport(o,e),delta=value-(balances.get(o.id)??0);
    balances.set(o.id,value);
    const total=totals.get(o.companyId)??{value:0,time:0};
    // A delayed state for another order cannot make the aggregate predate a
    // change already applied to it. Keep recorded/sequence replay order, but
    // carry its causal time forward; stale and zero-delta states do not attain
    // a new total. Refunds/reinstatements still attain their changed total anew.
    if(delta!==0) {total.value+=delta;total.time=Math.max(total.time,e.occurredAt);}
    if(!Number.isSafeInteger(total.value)||total.value<0)throw new Error("Invalid aggregate support");
    totals.set(o.companyId,total);
  }
  return companies.filter(c=>liveEntryCompanyIds.has(c.id)&&c.verification==="verified"&&c.rankingEligible&&(totals.get(c.id)?.value??0)>0)
    .map(c=>({...c,supportMinor:totals.get(c.id)!.value,attainedAt:totals.get(c.id)!.time}))
    .sort((a,b)=>b.supportMinor-a.supportMinor||a.attainedAt-b.attainedAt||a.id.localeCompare(b.id))
    .map((c,i)=>({...c,rank:i+1}));
}
/**
 * What a proposed top-up would change on the board as it stands, assuming it
 * were confirmed at `now`. PROVISIONAL: it is computed from the confirmed
 * eligible support of the other companies today, and the real position is set
 * only by confirmed support at the moment of confirmation - others may add or
 * lose support before then. Commercial visibility, not a quality or
 * competitive result.
 *
 * `listable` is decided by the caller from the same rules as the board: verified,
 * ranking-eligible and holding a live founding entry. A company that is not
 * listable has no position before or after, whatever support it holds.
 *
 * Tie rule as in calculateBoard: at an equal total, the company whose total
 * was confirmed earlier stays ahead, so a top-up that only equals another
 * company's total does not pass it. A company that cannot be listed (not
 * verified or not ranking-eligible) has no position before or after.
 *
 * This is an APPROXIMATION of the board, and says "provisional" for that
 * reason. The board's final tiebreak at an equal total is `id.localeCompare`;
 * a projection cannot know the moment the top-up would be confirmed, so it
 * assumes `now` and treats a competitor whose total was attained at or before
 * `now` as ahead. Every such competitor attained its total before the top-up
 * could be confirmed, so the earlier-attainment rule puts it ahead and the id
 * tiebreak is never reached; only an equal `attainedAt` (both at `now`) is
 * decided here in the competitor's favour rather than by id. The effect is at
 * worst a pessimistic position, and the displayed rank is never a promise.
 */
export type ProvisionalRankEffect={listable:boolean;amountMinor:number;currentSupportMinor:number;projectedSupportMinor:number;
  currentRank:number|null;projectedRank:number|null;boardSize:number};
export function provisionalRankEffect(board:BoardRow[],companyId:string,amountMinor:number,now:number,listable:boolean):ProvisionalRankEffect {
  if(!Number.isSafeInteger(amountMinor)||amountMinor<=0) throw new Error("Invalid top-up amount");
  const own=board.find(row=>row.id===companyId);
  const current=own?.supportMinor??0, projected=current+amountMinor;
  if(!Number.isSafeInteger(projected)) throw new Error("Invalid projected support");
  const others=board.filter(row=>row.id!==companyId);
  const ahead=others.filter(row=>row.supportMinor>projected||(row.supportMinor===projected&&row.attainedAt<=now)).length;
  return {listable,amountMinor,currentSupportMinor:current,projectedSupportMinor:projected,
    currentRank:listable&&own?own.rank:null,projectedRank:listable?ahead+1:null,
    boardSize:others.length+(listable?1:0)};
}
export function podiumChanged(before:BoardRow[],after:BoardRow[]) {
  return before.slice(0,3).map(c=>c.id).join("|")!==after.slice(0,3).map(c=>c.id).join("|");
}

/**
 * Places still open in each bounded price tier, counted from confirmed entry
 * ordinals only (a pending checkout takes nothing). The open-ended last tier
 * has no count. Only ever shown once payments are open, so it is never
 * scarcity nobody can act on.
 */
export function tierAvailability(tiers:readonly EntryTier[],ordinals:readonly number[]):(number|null)[] {
  return tiers.map(tier=>tier.through===null?null
    :Math.max(0,tier.through-tier.from+1-ordinals.filter(n=>n>=tier.from&&n<=tier.through!).length));
}

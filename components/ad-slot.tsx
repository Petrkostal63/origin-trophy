import { readAdFor } from "@/lib/ads/server";
import { brandAssetContentPath } from "@/lib/business/brand-assets";

/**
 * A labelled ad slot (lib/ads/inventory.ts). It renders only a live, approved
 * campaign; otherwise nothing at all - no placeholder, no "your ad here".
 * The label is always shown, and the link is marked sponsored.
 */
export async function AdSlot({surface,label}:{surface:string;label:string}) {
  const ad=await readAdFor(surface);
  if(!ad)return null;
  const id=`ad-label-${surface}`;
  return <aside className="ad-slot" aria-labelledby={id}>
    <span className="ad-label" id={id}>{label}</span>
    <a href={`/ad/${encodeURIComponent(ad.campaignId)}`} rel="sponsored noopener noreferrer" target="_blank">
      {/* eslint-disable-next-line @next/next/no-img-element -- an approved logo from the hardened content route */}
      <img src={brandAssetContentPath(ad.assetId)} alt="" width={40} height={40} loading="lazy"/>
      <span><bdi translate="no">{ad.companyName}</bdi> · <bdi>{ad.headline}</bdi></span>
    </a>
  </aside>;
}

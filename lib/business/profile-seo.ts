import type { PublicBusinessProfile } from "./public-profile.ts";

export type PublicBusinessSeo={
  title:string;
  description:string;
  canonical:string;
};

function compact(value:string,max=180):string {
  const normalized=value.replace(/\s+/g," ").trim();
  if(normalized.length<=max)return normalized;
  const sliced=normalized.slice(0,max-1).trimEnd();
  const boundary=sliced.lastIndexOf(" ");
  return (boundary>=100?sliced.slice(0,boundary):sliced)+"…";
}

/**
 * Search/social metadata for an already-approved public Business profile.
 *
 * It deliberately contains no rank/support claims: those are campaign state,
 * may change independently and are not part of the stable public identity.
 */
export function publicBusinessSeo(profile:PublicBusinessProfile):PublicBusinessSeo {
  const title=`${profile.name} — Origin Trophy`;
  const factualFallback=`${profile.name} · ${profile.country} · ${profile.sector} — Origin Trophy`;
  return {
    title,
    description:compact(profile.summary)||factualFallback,
    canonical:`https://origintrophy.com/companies/${encodeURIComponent(profile.slug)}`,
  };
}

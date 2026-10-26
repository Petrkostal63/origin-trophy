import { supportInfoCopy } from "@/lib/i18n/support-info";
import { experienceLabels } from "@/lib/i18n/experience";
import { SiteLink } from "@/components/site-link";
import { passGap } from "@/lib/rankings/view";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import type { BoardRow } from "@/lib/preseason/rules";
import type { ReactNode } from "react";
import type { PublicBrandLogo } from "@/lib/business/brand-assets";
import { getLanguage } from "@/lib/i18n/server";
import { PodiumPreview } from "./podium-preview";
import { EmptyBoardAction } from "./empty-board-action";
export const euro=(minor:number,locale="en")=>new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"}).format(minor/100);
export async function SponsoredDisclosure() {
  const {t,locale}=await getLanguage();
  // The voice's one line of wit sits above the disclosure, never inside it: the
  // lead says the same thing plainly enough to smile at, and the legal text that
  // follows is unchanged.
  return <aside className="method-note"><span>{t.sponsored}</span><p><strong className="disclosure-lead">{t.disclosureLead}</strong> {t.disclosure} <SiteLink href="/policies/commercial">{t.commercial} ↗</SiteLink>{" · "}<SiteLink href="/support">{supportInfoCopy(locale).title} ↗</SiteLink></p></aside>;
}
/** An approved logo beside a name on the board; nothing at all without one (see CompanyLogo). */
function BoardLogo({logo,className}:{logo:PublicBrandLogo|undefined;className:string}) {
  // eslint-disable-next-line @next/next/no-img-element -- served by the hardened brand-asset route, see CompanyLogo
  return logo?<img className={className} src={logo.contentPath} alt="" width={logo.width} height={logo.height} loading="lazy" decoding="async"/>:null;
}
export async function SponsoredBoard({rows,state,podium=false,logos={},ownId=null,emptyOverride}:{rows:BoardRow[];state:"ready"|"unavailable";podium?:boolean;
  /** Approved logos by company id (readPublicLogosFor); absent means no logo. */
  logos?:Readonly<Record<string,PublicBrandLogo>>;
  /** The viewer's own company, marked on its row. */
  ownId?:string|null;
  /** What an empty result says instead of the empty board, e.g. for a search. */
  emptyOverride?:ReactNode}) {
  const {t,locale}=await getLanguage();
  if(state==="unavailable")return <div className="board-empty" role="status"><h2>{t.unavailable}</h2><p>{t.retry}</p></div>;
  const emptyText=<><p className="eyebrow">{t.chapter}</p><h2>{t.empty}</h2><p>{t.emptyDesc}</p><p className="board-empty-note">{t.emptyNote}</p></>;
  // The empty board invites; see EmptyBoardAction for when it may show a price.
  const join=<EmptyBoardAction/>;
  // Where the podium would stand, the empty podium: the fact the copy states,
  // drawn - with a field to picture your own company on its first place, as a
  // preview on your own screen only. Only on the surface that shows a podium
  // once companies exist.
  if(!rows.length&&emptyOverride)return <div className="board-empty" role="status">{emptyOverride}</div>;
  if(!rows.length)return podium
    ?<PodiumPreview locale={locale} copy={{prompt:t.previewPrompt,placeholder:t.previewPlaceholder,note:t.previewNote,tag:t.previewTag,
        clear:t.previewClear,join:experienceLabels(locale).join}}
        action={join}>{emptyText}</PodiumPreview>
    :<div className="board-empty">{emptyText}{join}</div>;
  return <>
    {podium&&<div className="podium-grid">{rows.slice(0,3).map(c=><article className="podium-card" data-rank={c.rank} data-sonic="glass" data-glow key={c.id}><BoardLogo logo={logos[c.id]} className="podium-logo"/><p className="eyebrow">{t.position}</p><span className="podium-rank"><bdi>{new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(c.rank)}</bdi></span><h2><SiteLink href={`/companies/${encodeURIComponent(c.slug)}`}><bdi translate="no">{c.name}</bdi></SiteLink></h2><p><bdi>{c.country} · {c.sector}</bdi></p><strong><bdi>{euro(c.supportMinor,locale)}</bdi></strong><p>{t.support}</p></article>)}</div>}
    <div className="table-shell"><Table><TableHeader><TableRow><TableHead>{t.position}</TableHead><TableHead>{t.company}</TableHead><TableHead>{t.countries} / {t.sectors}</TableHead><TableHead>{t.support}</TableHead></TableRow></TableHeader><TableBody>{rows.map((c,i)=><TableRow key={c.id} id={`rank-${c.rank}`} data-own={c.id===ownId?"":undefined} data-sonic={c.rank<=3?"glass":undefined}><TableCell><bdi>#{c.rank}</bdi></TableCell><TableCell><SiteLink className="company-link" href={`/companies/${encodeURIComponent(c.slug)}`}><BoardLogo logo={logos[c.id]} className="board-logo"/><bdi translate="no">{c.name}</bdi></SiteLink></TableCell><TableCell><bdi>{c.country} / {c.sector}</bdi></TableCell><TableCell><bdi>{euro(c.supportMinor,locale)}</bdi>{(()=>{const gap=passGap(rows[i-1],c);
      return gap===null?null:<small className="rank-gap"><bdi>↑ #{c.rank-1} · +{euro(gap,locale)}</bdi></small>;})()}</TableCell></TableRow>)}</TableBody></Table></div>
  </>;
}

import Link from "next/link";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import type { BoardRow } from "@/lib/preseason/rules";
import { getLanguage } from "@/lib/i18n/server";
export const euro=(minor:number,locale="en")=>new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"}).format(minor/100);
export async function SponsoredDisclosure() {
  const {t}=await getLanguage();
  return <aside className="method-note"><span>{t.sponsored}</span><p>{t.disclosure} <Link href="/policies/commercial">{t.commercial} ↗</Link></p></aside>;
}
export async function SponsoredBoard({rows,state,podium=false}:{rows:BoardRow[];state:"ready"|"unavailable";podium?:boolean}) {
  const {t,locale}=await getLanguage();
  if(state==="unavailable")return <div className="board-empty" role="status"><h2>{t.unavailable}</h2><p>{t.retry}</p></div>;
  if(!rows.length)return <div className="board-empty"><p className="eyebrow">{t.chapter}</p><h2>{t.empty}</h2><p>{t.emptyDesc}</p><Link className="nav-cta" href="/join">{t.discover}</Link></div>;
  return <>
    {podium&&<div className="podium-grid">{rows.slice(0,3).map(c=><article className="podium-card" key={c.id}><p className="eyebrow">{t.position}</p><span className="podium-rank"><bdi>{new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(c.rank)}</bdi></span><h2><Link href={"/companies/"+c.slug}><bdi translate="no">{c.name}</bdi></Link></h2><p><bdi>{c.country} · {c.sector}</bdi></p><strong><bdi>{euro(c.supportMinor,locale)}</bdi></strong><p>{t.support}</p></article>)}</div>}
    <div className="table-shell"><Table><TableHeader><TableRow><TableHead>{t.position}</TableHead><TableHead>{t.company}</TableHead><TableHead>{t.countries} / {t.sectors}</TableHead><TableHead>{t.support}</TableHead></TableRow></TableHeader><TableBody>{rows.map(c=><TableRow key={c.id}><TableCell><bdi>#{c.rank}</bdi></TableCell><TableCell><Link className="company-link" href={"/companies/"+c.slug}><bdi translate="no">{c.name}</bdi></Link></TableCell><TableCell><bdi>{c.country} / {c.sector}</bdi></TableCell><TableCell><bdi>{euro(c.supportMinor,locale)}</bdi></TableCell></TableRow>)}</TableBody></Table></div>
  </>;
}

import Link from "next/link";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import type { BoardRow } from "@/lib/preseason/rules";
export const euro=(minor:number)=>new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"}).format(minor/100);
export function SponsoredDisclosure() {
  return <aside className="method-note"><span>SPONSORED / COMMERCIAL</span><p>Position reflects total confirmed eligible paid promotional support, not an independent assessment of company quality. Higher support means a higher sponsored position. Equal totals use the earlier time the current total was confirmed, then company ID. Payment does not buy future Games results or the annual Trophy. <Link href="/policies/commercial">Read the disclosure</Link>.</p></aside>;
}
export function SponsoredBoard({rows,state,podium=false}:{rows:BoardRow[];state:"ready"|"unavailable";podium?:boolean}) {
  if(state==="unavailable")return <div className="board-empty" role="status"><h2>Board temporarily unavailable</h2><p>Confirmed standings could not be loaded. Please try again shortly.</p></div>;
  if(!rows.length)return <div className="board-empty"><p className="eyebrow">THE FOUNDING FIELD</p><h2>The first places are still ahead.</h2><p>No approved companies with confirmed eligible live support are listed yet.</p><Link className="nav-cta" href="/join">Explore founding entry</Link></div>;
  return <>
    {podium&&<div className="podium-grid">{rows.slice(0,3).map(c=><article className="podium-card" key={c.id}><p className="eyebrow">SPONSORED POSITION</p><span className="podium-rank">0{c.rank}</span><h2><Link href={"/companies/"+c.slug}>{c.name}</Link></h2><p>{c.country} · {c.sector}</p><strong>{euro(c.supportMinor)}</strong><p>Confirmed eligible support</p></article>)}</div>}
    <div className="table-shell"><Table><TableHeader><TableRow><TableHead>Position</TableHead><TableHead>Company</TableHead><TableHead>Country / sector</TableHead><TableHead>Eligible support</TableHead></TableRow></TableHeader><TableBody>{rows.map(c=><TableRow key={c.id}><TableCell>#{c.rank}</TableCell><TableCell><Link className="company-link" href={"/companies/"+c.slug}>{c.name}</Link></TableCell><TableCell>{c.country} / {c.sector}</TableCell><TableCell>{euro(c.supportMinor)}</TableCell></TableRow>)}</TableBody></Table></div>
  </>;
}

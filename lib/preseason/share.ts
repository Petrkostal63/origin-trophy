import type { BoardRow } from "./rules.ts";
export const xml=(value:string)=>value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[char]!));
/**
 * What a card celebrates beyond the position itself, only ever from real data:
 * `founding` for a company holding a confirmed live Founding Ten seat, `leader`
 * for the company at sponsored #1 right now, `country`/`sector` for the first in
 * its country or sector. Callers decide eligibility from
 * the board; the card never claims it on its own.
 */
export type ShareMoment={kind:"founding";ordinal:number;limit:number}|{kind:"leader"}|{kind:"country"|"sector";name:string};
export function shareMomentLabel(moment:ShareMoment):string {
  if(moment.kind==="leader")return "NEW SPONSORED #1";
  if("name" in moment)return `#1 IN ${Array.from(moment.name.toLocaleUpperCase("en")).slice(0,28).join("")}`;
  return `FOUNDING COMPANY NO. ${moment.ordinal} OF ${moment.limit}`;
}
export function sponsoredShareCard(company:BoardRow,moment:ShareMoment|null=null) {
  const label=Array.from(company.name).slice(0,38).join("");
  const support=new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"}).format(company.supportMinor/100);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${xml(company.name)} sponsored position ${company.rank}">
<defs>
  <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f3e4ba"/><stop offset=".4" stop-color="#8f7645"/><stop offset=".72" stop-color="#e9d3a1"/><stop offset="1" stop-color="#6b5835"/></linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e9edf9" stop-opacity=".22"/><stop offset=".5" stop-color="#8e98b4" stop-opacity=".04"/><stop offset="1" stop-color="#d6dff2" stop-opacity=".18"/></linearGradient>
  <radialGradient id="halo"><stop stop-color="#6b7495" stop-opacity=".2"/><stop offset="1" stop-color="#0a0a0c" stop-opacity="0"/></radialGradient>
  <clipPath id="name"><rect x="70" y="215" width="690" height="85"/></clipPath>
</defs>
<rect width="1200" height="630" fill="#0a0a0c"/>
<ellipse cx="970" cy="280" rx="430" ry="350" fill="url(#halo)"/>
<rect x="24" y="24" width="1152" height="582" rx="20" fill="none" stroke="#ffffff" stroke-opacity=".14"/>
<path d="M70 116H1130M70 499H1130" stroke="#ffffff" stroke-opacity=".14"/>
<text x="70" y="81" fill="#e5e5ed" font-family="Arial,sans-serif" font-size="20" letter-spacing="6">ORIGIN TROPHY</text>
<text x="70" y="174" fill="#c9b985" font-family="Arial,sans-serif" font-size="13" letter-spacing="3">SPONSORED / COMMERCIAL${moment?` · ${xml(shareMomentLabel(moment))}`:""}</text>
<text x="70" y="271" fill="#f2f2f5" font-family="Arial,sans-serif" font-size="${Array.from(label).length>24?34:48}" clip-path="url(#name)">${xml(label)}</text>
<text x="70" y="324" fill="#a5a7b6" font-family="Arial,sans-serif" font-size="20">${xml(company.country)} / ${xml(company.sector.slice(0,36))}</text>
<text x="70" y="408" fill="#e4d3a8" font-family="Arial,sans-serif" font-size="30">${xml(support)}</text>
<text x="70" y="441" fill="#a5a7b6" font-family="Arial,sans-serif" font-size="15">Confirmed eligible promotional support</text>
<ellipse cx="966" cy="278" rx="138" ry="169" transform="rotate(24 966 278)" fill="url(#glass)" stroke="url(#metal)" stroke-width="2"/>
<ellipse cx="966" cy="278" rx="119" ry="146" transform="rotate(24 966 278)" fill="none" stroke="#e5eafa" stroke-opacity=".15"/>
<text x="966" y="265" text-anchor="middle" fill="#a5a7b6" font-family="Arial,sans-serif" font-size="12" letter-spacing="2">SPONSORED POSITION</text>
<text x="966" y="344" text-anchor="middle" fill="url(#metal)" font-family="Arial,sans-serif" font-size="${String(company.rank).length>4?50:72}">#${company.rank}</text>
<text x="70" y="542" fill="#b2b4c3" font-family="Arial,sans-serif" font-size="17">Paid visibility. Not an independent quality or competitive ranking.</text>
<text x="70" y="577" fill="#a5a7b6" font-family="Arial,sans-serif" font-size="14" letter-spacing="2">origintrophy.com</text>
</svg>`;
}

/**
 * The current podium as a share card: the top three of the live board, in
 * order, with each sponsored position. Only from real rows; with no company
 * on the board there is no card.
 */
export function podiumShareCard(rows:readonly BoardRow[]):string|null {
  const top=rows.filter(row=>row.rank<=3).slice(0,3);
  if(!top.length)return null;
  const name=(value:string)=>xml(Array.from(value).slice(0,30).join(""));
  const step=[{x:600,h:250,label:"#1"},{x:310,h:190,label:"#2"},{x:890,h:150,label:"#3"}];
  const blocks=top.map((row,i)=>{const s=step[i];const y=520-s.h;
    return `<rect x="${s.x-130}" y="${y}" width="260" height="${s.h}" rx="10" fill="#14141a" stroke="#ffffff" stroke-opacity=".14"/>
<text x="${s.x}" y="${y+62}" text-anchor="middle" fill="url(#metal)" font-family="Arial,sans-serif" font-size="46">${s.label}</text>
<text x="${s.x}" y="${y-22}" text-anchor="middle" fill="#f2f2f5" font-family="Arial,sans-serif" font-size="${Array.from(row.name).length>18?20:26}">${name(row.name)}</text>
<text x="${s.x}" y="${y+100}" text-anchor="middle" fill="#a5a7b6" font-family="Arial,sans-serif" font-size="16">${xml(row.country)}</text>`;}).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="Origin Trophy sponsored podium: ${xml(top.map(row=>`#${row.rank} ${row.name}`).join(", "))}">
<defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f3e4ba"/><stop offset=".4" stop-color="#8f7645"/><stop offset=".72" stop-color="#e9d3a1"/><stop offset="1" stop-color="#6b5835"/></linearGradient></defs>
<rect width="1200" height="630" fill="#0a0a0c"/>
<rect x="24" y="24" width="1152" height="582" rx="20" fill="none" stroke="#ffffff" stroke-opacity=".14"/>
<text x="70" y="81" fill="#e5e5ed" font-family="Arial,sans-serif" font-size="20" letter-spacing="6">ORIGIN TROPHY</text>
<text x="1130" y="81" text-anchor="end" fill="#c9b985" font-family="Arial,sans-serif" font-size="13" letter-spacing="3">SPONSORED / COMMERCIAL · PODIUM</text>
${blocks}
<path d="M70 540H1130" stroke="#ffffff" stroke-opacity=".14"/>
<text x="70" y="577" fill="#b2b4c3" font-family="Arial,sans-serif" font-size="17">Paid visibility. Not an independent quality or competitive ranking.</text>
<text x="1130" y="577" text-anchor="end" fill="#a5a7b6" font-family="Arial,sans-serif" font-size="14" letter-spacing="2">origintrophy.com</text>
</svg>`;
}

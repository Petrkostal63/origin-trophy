import type { BoardRow } from "./rules.ts";
export const xml=(value:string)=>value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[char]!));
export function sponsoredShareCard(company:BoardRow) {
  const label=Array.from(company.name).slice(0,38).join("");
  const support=new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"}).format(company.supportMinor/100);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${xml(company.name)} sponsored position ${company.rank}">
<rect width="1200" height="630" fill="#080808"/>
<path d="M64 110H1136M64 518H1136" stroke="#55534e"/>
<text x="64" y="78" fill="#ece8df" font-family="Georgia,serif" font-size="36" font-style="italic">Origin Trophy</text>
<text x="64" y="164" fill="#b7b1a1" font-family="Arial,sans-serif" font-size="18" letter-spacing="3">SPONSORED FOUNDING BOARD</text>
<text x="64" y="292" fill="#f5f2ec" font-family="Arial,sans-serif" font-size="64">${xml(label)}</text>
<text x="64" y="348" fill="#aaa69e" font-family="Arial,sans-serif" font-size="25">${xml(company.country)} / ${xml(company.sector.slice(0,45))}</text>
<text x="64" y="432" fill="#f5f2ec" font-family="Arial,sans-serif" font-size="32">${xml(support)} confirmed eligible support</text>
<text x="1136" y="460" text-anchor="end" fill="#c8c2b4" font-family="Georgia,serif" font-size="78">#${company.rank}</text>
<text x="64" y="559" fill="#aaa69e" font-family="Arial,sans-serif" font-size="19">Paid visibility. Not an independent quality or competitive ranking.</text>
<text x="64" y="595" fill="#aaa69e" font-family="Arial,sans-serif" font-size="17">origintrophy.com</text>
</svg>`;
}

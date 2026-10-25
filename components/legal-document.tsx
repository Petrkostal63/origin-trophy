import type { ReactNode } from "react";

/**
 * Renders a legal document written in a small Markdown subset (lib/legal):
 * "# " and "## " headings, paragraphs, **bold**, "- " lists and pipe tables.
 * Anything else is a paragraph, so a stray character can never hide text.
 * Tables scroll inside their own box on a phone instead of widening the page.
 */
function inline(text:string):ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean)
    .map((part,index)=>part.startsWith("**")&&part.endsWith("**")?<strong key={index}>{part.slice(2,-2)}</strong>:part);
}
const cells=(row:string)=>row.trim().replace(/^\||\|$/g,"").split("|").map(cell=>cell.trim());

export function LegalDocument({source,lang,dir="ltr"}:{source:string;lang:string;dir?:"ltr"|"rtl"}) {
  const blocks=source.trim().split(/\n\s*\n/);
  return <div className="legal-document" lang={lang} dir={dir}>
    {blocks.map((block,index)=>{
      const lines=block.split("\n").map(line=>line.trimEnd());
      const first=lines[0];
      if(first.startsWith("# "))return <h1 key={index}>{inline(first.slice(2))}</h1>;
      if(first.startsWith("## "))return <h2 key={index}>{inline(first.slice(3))}</h2>;
      if(lines.every(line=>line.startsWith("- ")))return <ul key={index} className="policy-points">{lines.map((line,i)=><li key={i}>{inline(line.slice(2))}</li>)}</ul>;
      if(first.startsWith("|")&&lines.length>2&&/^\|[\s|:-]+\|$/.test(lines[1])) {
        const [head,,...rows]=lines;
        return <div key={index} className="legal-table"><table>
          <thead><tr>{cells(head).map((cell,i)=><th key={i} scope="col">{inline(cell)}</th>)}</tr></thead>
          <tbody>{rows.map((row,r)=><tr key={r}>{cells(row).map((cell,i)=><td key={i}>{inline(cell)}</td>)}</tr>)}</tbody>
        </table></div>;
      }
      return <p key={index}>{inline(lines.join(" "))}</p>;
    })}
  </div>;
}

import { OT_MARK } from "./brand-mark.ts";

/** Roughly how wide a line sets, to size the badge: a wide (CJK) character one em, a capital .72, anything else .56. */
const textWidth=(text:string,size:number,tracking=0)=>[...text].reduce((ems,char)=>ems+tracking+(/[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/u.test(char)?1:/\p{Lu}/u.test(char)?.72:char===" "?.3:.56),0)*size;

const escape=(text:string)=>text.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[char]!);

/**
 * The badge a company may put on its own website: the ring, the name, and its
 * sponsored position - said to be sponsored, in the visitor's chosen language.
 * A plain label, never a seal: no laurel, no star, no crown, because a paid
 * place is visibility, not an award. Self-contained SVG: no fonts or images to
 * fetch, nothing that could run.
 */
export function siteBadge({rank,label,rtl=false}:{rank:number;label:string;rtl?:boolean}):string {
  const place=`#${Math.trunc(rank)}`;
  const line=`${label} ${place}`;
  const height=64, mark=36, pad=14, gap=12;
  const textLeft=pad+mark+gap;
  const width=Math.max(220,Math.ceil(textLeft+Math.max(textWidth(line,13),textWidth("ORIGIN TROPHY",11,.24))+pad+6));
  // Right to left the ring stands on the right; the label then starts at its
  // right edge ("start" under direction=rtl), the Latin name ends there.
  const markX=rtl?width-pad-mark:pad, textX=rtl?width-textLeft:textLeft, anchor=rtl?"end":"start";
  const stops=OT_MARK.stops.map(([offset,colour])=>`<stop offset="${offset}" stop-color="${colour}"/>`).join("");
  const scale=mark/OT_MARK.viewBox;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Origin Trophy — ${escape(line)}">`
    +`<title>Origin Trophy — ${escape(line)}</title>`
    +`<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="30" y1="20" x2="170" y2="180">${stops}</linearGradient></defs>`
    +`<rect x=".5" y=".5" width="${width-1}" height="${height-1}" rx="14" fill="#0b0b0e" stroke="#d2b976" stroke-opacity=".45"/>`
    +`<g transform="translate(${markX} ${pad}) scale(${scale})"><path d="${OT_MARK.path}" fill="url(#g)"/><circle cx="${OT_MARK.centre.cx}" cy="${OT_MARK.centre.cy}" r="${OT_MARK.centre.r}" fill="${OT_MARK.centre.fill}"/></g>`
    +`<text x="${textX}" y="27" text-anchor="${anchor}" font-family="Georgia,'Times New Roman',serif" font-size="11" letter-spacing="2.6" fill="#e9dcbc">ORIGIN TROPHY</text>`
    +`<text x="${textX}" y="47" text-anchor="start"${rtl?` direction="rtl"`:""} font-family="system-ui,-apple-system,'Segoe UI',Arial,sans-serif" font-size="13" fill="#f4f2ed">${escape(label)} <tspan fill="#e2c887" font-weight="700" direction="ltr" unicode-bidi="embed">${place}</tspan></text>`
    +`</svg>`;
}

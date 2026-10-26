import { OT_MARK } from "./brand-mark.ts";

/** Roughly how wide a line sets, to size the badge: a wide (CJK) character one em, a capital .72, anything else .56. */
const textWidth=(text:string,size:number,tracking=0)=>[...text].reduce((ems,char)=>ems+tracking+(/[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/u.test(char)?1:/\p{Lu}/u.test(char)?.72:char===" "?.3:.56),0)*size;

/** Bidirectional controls a name could carry to reorder what is shown around it. */
const BIDI_CONTROLS=new RegExp("["+String.fromCodePoint(0x061c,0x200e,0x200f)
  +String.fromCodePoint(0x202a)+"-"+String.fromCodePoint(0x202e)
  +String.fromCodePoint(0x2066)+"-"+String.fromCodePoint(0x2069)+"]","gu");
/** First-strong isolate and its end: the name keeps its own direction, and only its own. */
const ISOLATE=String.fromCodePoint(0x2068), POP=String.fromCodePoint(0x2069);
/** Longest name the badge shows whole. */
export const BADGE_NAME_LIMIT=36;

/**
 * The company's approved display name as its badge shows it: without
 * bidirectional controls, on one line, and at most BADGE_NAME_LIMIT
 * characters - a longer one is shortened with an ellipsis.
 */
export function badgeName(name:string):string {
  const plain=name.replace(BIDI_CONTROLS,"").replace(/\s+/g," ").trim();
  const letters=[...plain];
  return letters.length>BADGE_NAME_LIMIT?letters.slice(0,BADGE_NAME_LIMIT-1).join("").trimEnd()+"…":plain;
}

const escape=(text:string)=>text.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[char]!);

/**
 * The badge a company may put on its own website: the ring, the house's name,
 * the company's own name - so the badge cannot be shown as anybody else's - and
 * its sponsored position, said to be sponsored, in the chosen language.
 * A plain label, never a seal: no laurel, no star, no crown, because a paid
 * place is visibility, not an award. Self-contained SVG: no fonts or images to
 * fetch, nothing that could run.
 */
export function siteBadge({name,rank,label,rtl=false,moment=null}:{name:string;rank:number;label:string;rtl?:boolean;
  /** A true milestone, language-neutral (e.g. "FOUNDING TEN 3/10", "#1 CZ"), shown after the wordmark. */
  moment?:string|null}):string {
  const top=moment?`ORIGIN TROPHY · ${Array.from(moment).slice(0,32).join("")}`:"ORIGIN TROPHY";
  const company=badgeName(name);
  const place=`#${Math.trunc(rank)}`;
  const line=`${label} ${place}`;
  const height=80, mark=40, pad=14, gap=12;
  const textLeft=pad+mark+gap;
  // The name is set in bold serif, a good tenth wider than the estimate.
  const width=Math.max(220,Math.ceil(textLeft+Math.max(textWidth(line,12),textWidth(company,15)*1.15,textWidth(top,10,.24))+pad+6));
  const described=escape(`Origin Trophy — ${ISOLATE}${company}${POP} — ${line}`);
  // Right to left the ring stands on the right; the label then starts at its
  // right edge ("start" under direction=rtl), the Latin name ends there.
  const markX=rtl?width-pad-mark:pad, textX=rtl?width-textLeft:textLeft, anchor=rtl?"end":"start";
  const stops=OT_MARK.stops.map(([offset,colour])=>`<stop offset="${offset}" stop-color="${colour}"/>`).join("");
  const scale=mark/OT_MARK.viewBox;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${described}">`
    +`<title>${described}</title>`
    +`<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="30" y1="20" x2="170" y2="180">${stops}</linearGradient></defs>`
    +`<rect x=".5" y=".5" width="${width-1}" height="${height-1}" rx="14" fill="#0b0b0e" stroke="#d2b976" stroke-opacity=".45"/>`
    +`<g transform="translate(${markX} ${(height-mark)/2}) scale(${scale})"><path d="${OT_MARK.path}" fill="url(#g)"/><circle cx="${OT_MARK.centre.cx}" cy="${OT_MARK.centre.cy}" r="${OT_MARK.centre.r}" fill="${OT_MARK.centre.fill}"/></g>`
    +`<text x="${textX}" y="25" text-anchor="${anchor}" font-family="Georgia,'Times New Roman',serif" font-size="10" letter-spacing="2.4" fill="#e9dcbc">${escape(top)}</text>`
    +`<text x="${textX}" y="46" text-anchor="start"${rtl?` direction="rtl"`:""} font-family="Georgia,'Times New Roman',serif" font-size="15" font-weight="700" fill="#f4f2ed">${ISOLATE}${escape(company)}${POP}</text>`
    +`<text x="${textX}" y="65" text-anchor="start"${rtl?` direction="rtl"`:""} font-family="system-ui,-apple-system,'Segoe UI',Arial,sans-serif" font-size="12" fill="#c9cbd6">${escape(label)} <tspan fill="#e2c887" font-weight="700" direction="ltr" unicode-bidi="embed">${place}</tspan></text>`
    +`</svg>`;
}

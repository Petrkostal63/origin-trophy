"use client";
import type { CSSProperties, ReactNode } from "react";
import { mapPoint } from "@/lib/country-centers";
import { previewSlug, usePreviewName } from "@/lib/preview-name";
import { nameFace, textWidth } from "@/lib/text-measure";
import { FittedText } from "./fitted-text";
import { NO_TRANSLATE } from "./empty-podium";
import type { VisitorCountry } from "./name-preview";

/**
 * One small picture per promise on the rankings page, each drawing the thing
 * the promise names - the podium, the company page, the map, the share card,
 * the Founding Ten badge, the twenty languages - with the visitor's own
 * previewed company name in it, or a neutral "your company" until they type
 * one.
 *
 * Pictures only, hidden from assistive technology: the promise beside each one
 * says it in words. With a name in it, every picture carries the preview tag
 * inside itself, so no screenshot can pass for a listing; the badge takes the
 * name only while a Founding Ten place is still open. Nothing here shows a
 * rank, an amount or a count.
 */
export type PerkArtKind="podium"|"page"|"home"|"share"|"badge"|"languages";
export type PerkArtCopy={
  locale:string;tag:string;yourCompany:string;board:string;
  /** The board's name in all twenty languages, the visitor's own first. */
  boards:readonly string[];
  country:VisitorCountry;
  /** Whether a Founding Ten place is still open; null when it cannot be read. */
  foundingOpen:boolean|null;
};

export function PerkArt({kind,copy}:{kind:PerkArtKind;copy:PerkArtCopy}) {
  return <PerkArtView kind={kind} copy={copy} name={usePreviewName()}/>;
}


/** The preview tag's size in the pictures: about 8 CSS px on a phone, more on wider screens. */
const TAG=7.5;

const GOLD=["#fbf1d2","#caa04f","#fff3cf","#a97e33","#efd79e"];

function Gold({id}:{id:string}) {
  return <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    {GOLD.map((color,index)=><stop key={index} offset={index/(GOLD.length-1)} stopColor={color}/>)}
  </linearGradient>;
}

function Frame({kind,children,defs}:{kind:PerkArtKind;children:ReactNode;defs?:ReactNode}) {
  return <svg className={`perk-art perk-art-${kind}`} viewBox="0 0 280 150" aria-hidden="true" focusable="false" direction="ltr" {...NO_TRANSLATE}>
    <defs><Gold id={`ot-art-gold-${kind}`}/>{defs}</defs>
    {children}
  </svg>;
}

export function PerkArtView({kind,copy,name}:{kind:PerkArtKind;copy:PerkArtCopy;name:string}) {
  const real=Boolean(name);
  const shown=name||copy.yourCompany;
  const gold=`url(#ot-art-gold-${kind})`;
  const nameFill=real?gold:"#8d8f9c";
  const nameClass=`perk-art-name${real?" is-real":""}`;
  const face=nameFace(shown);
  // The tag always sits right beside the name it marks, so no crop keeps one without the other.
  const tag=(x:number,y:number,anchor:"start"|"middle"|"end"="middle")=>real
    ?<text x={x} y={y} textAnchor={anchor} fontSize={TAG} fill={gold} className="perk-art-tag">{copy.tag}</text>:null;

  if(kind==="podium"){
    const plate=Math.min(150,Math.max(64,textWidth(shown,12,.02)+22));
    return <Frame kind={kind} defs={<><linearGradient id="ot-art-beam-podium" x1="0" y1="0" x2="0" y2="1">
      <stop stopColor="#f4d58d" stopOpacity=".05"/><stop offset=".55" stopColor="#f4d58d" stopOpacity=".22"/><stop offset="1" stopColor="#f4d58d" stopOpacity=".1"/></linearGradient>
      <filter id="ot-art-soft-podium" x="-30%" y="-10%" width="160%" height="120%"><feGaussianBlur stdDeviation="3.5"/></filter></>}>
      <polygon points="134,-6 146,-6 176,82 104,82" fill="url(#ot-art-beam-podium)" filter="url(#ot-art-soft-podium)" className="perk-art-beam"/>
      {([[40,98,"02",15,"#dfe4ec"],[108,82,"01",18,gold],[176,108,"03",13,"#dfa678"]] as const).map(([x,top,label,size,color])=>
        <g key={label}>
          <rect x={x} y={top} width="64" height={138-top} fill="#121216" stroke="#ffffff1f"/>
          <line x1={x} y1={top} x2={x+64} y2={top} stroke={color} strokeWidth="1.6"/>
          <text x={x+32} y={top+(138-top)/2+size*.35} textAnchor="middle" fontSize={size} fill={color} className="perk-art-numeral">{label}</text>
        </g>)}
      <line x1="24" y1="138" x2="256" y2="138" stroke="#e2c887" strokeOpacity=".3"/>
      <rect x={140-plate/2} y="50" width={plate} height="24" fill="#16140f" stroke={real?gold:"#ffffff30"} strokeDasharray={real?undefined:"3 3"}/>
      <FittedText x="140" y="66" textAnchor="middle" fontSize="12" fill={nameFill} className={nameClass} data-face={face} max={plate-14} estimate={textWidth(shown,12,.02)}>{shown}</FittedText>
      {tag(140,43)}
    </Frame>;
  }

  if(kind==="page"){
    const slug=real?previewSlug(name):null;
    const address=slug?(slug.length>19?`${slug.slice(0,18)}…`:slug):"…";
    return <Frame kind={kind}>
      <rect x="12" y="8" width="256" height="134" rx="10" fill="#0e0e12" stroke="#ffffff24"/>
      <line x1="12" y1="31" x2="268" y2="31" stroke="#ffffff14"/>
      {[26,35,44].map(cx=><circle key={cx} cx={cx} cy="19.5" r="2.4" fill="#ffffff2e"/>)}
      <rect x="56" y="12.5" width="200" height="14" rx="7" fill="#ffffff0d"/>
      <text x="66" y="22" fontSize="7" fill="#8d8f9c" className="perk-art-url">origintrophy.com/companies/<tspan fill={real?"#e2c887":"#8d8f9c"}>{address}</tspan></text>
      <circle cx="46" cy="72" r="19" fill="none" stroke="#e2c88766" strokeDasharray="3 3"/>
      <text x="46" y="74.5" textAnchor="middle" fontSize="6" fill="#8d8f9c" className="perk-art-caps">LOGO</text>
      {tag(76,55,"start")}
      <FittedText x="76" y="70" fontSize="15" fill={nameFill} className={nameClass} data-face={face} max={176} estimate={textWidth(shown,15,.02)}>{shown}</FittedText>
      <rect x="76" y="79" width="84" height="4" rx="2" fill="#ffffff1c"/>
      <rect x="76" y="89" width="56" height="4" rx="2" fill="#ffffff12"/>
      <rect x="26" y="104" width="228" height="26" rx="6" fill="#ffffff06" stroke="#ffffff0f"/>
      <rect x="38" y="114" width="120" height="4" rx="2" fill="#ffffff10"/>
    </Frame>;
  }

  if(kind==="home"){
    // The visitor's country is drawn only under a name they typed themselves.
    const country=real?copy.country:null;
    const point=mapPoint(country?.code);
    const second=real?(country?`${country.name} · ${copy.tag}`:copy.tag):"";
    const width=Math.min(200,Math.max(textWidth(shown,8.5,.02),second?textWidth(second,TAG,.12):0)+16);
    const height=second?31:18;
    const x=point?point.x*2.8:140, y=point?12+point.y*1.1667:132;
    const left=Math.max(6,Math.min(274-width,x-width/2));
    const top=point?(y<44?y+10:y-height-22):150-height-4;
    return <Frame kind={kind} defs={<linearGradient id="ot-art-beam-home" x1="0" y1="0" x2="0" y2="1">
      <stop stopColor="#f4d58d" stopOpacity="0"/><stop offset="1" stopColor="#f4d58d" stopOpacity=".9"/></linearGradient>}>
      <image href="/brand/world-map.svg" x="0" y="12" width="280" height="116.67" className="perk-art-map"/>
      {point&&<g className="perk-art-pin">
        <rect x={x-.75} y={y-26} width="1.5" height="26" fill="url(#ot-art-beam-home)"/>
        <circle cx={x} cy={y} r="6" fill="#e2c887" className="perk-art-halo"/>
        <circle cx={x} cy={y} r="2.6" fill={gold}/>
      </g>}
      <g className="perk-art-label">
        <rect x={left} y={top} width={width} height={height} rx="4" fill="#0c0c0f" fillOpacity=".92" stroke={real?"#e2c88799":"#ffffff26"}/>
        <FittedText x={left+width/2} y={top+12.5} textAnchor="middle" fontSize="8.5" fill={real?"#f3e4bd":"#8d8f9c"} className={nameClass} data-face={face} max={width-12} estimate={textWidth(shown,8.5,.02)}>{shown}</FittedText>
        {second&&<FittedText x={left+width/2} y={top+25} textAnchor="middle" fontSize={TAG} fill={gold} className="perk-art-tag" max={width-12} estimate={textWidth(second,TAG,.12)}>{second}</FittedText>}
      </g>
    </Frame>;
  }

  if(kind==="share"){
    const board=copy.board.toLocaleUpperCase(copy.locale);
    return <Frame kind={kind} defs={<>
      <linearGradient id="ot-art-card-share" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#1a1712"/><stop offset="1" stopColor="#0b0b0e"/></linearGradient>
      <filter id="ot-art-shadow-share" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="6"/></filter></>}>
      <g transform="rotate(-4 140 75)">
        <rect x="40" y="28" width="204" height="108" rx="8" fill="#000" opacity=".55" filter="url(#ot-art-shadow-share)"/>
        <rect x="34" y="20" width="212" height="110" rx="8" fill="url(#ot-art-card-share)" stroke="#e2c88759"/>
        <image href="/brand/ot-mark-small.webp" x="45" y="30" width="16" height="16"/>
        <text x="66" y="41.5" fontSize="6" fill="#e9dcbc" className="perk-art-wordmark">ORIGIN TROPHY</text>
        <FittedText x="46" y="66" fontSize="6" fill="#d9c08a" className="perk-art-caps" max={188} estimate={textWidth(board,6,.24)}>{board}</FittedText>
        <FittedText x="46" y="89" fontSize="18" fill={nameFill} className={nameClass} data-face={face} max={188} estimate={textWidth(shown,18,.02)}>{shown}</FittedText>
        {tag(46,102,"start")}
        <line x1="46" y1="108" x2="234" y2="108" stroke="#e2c88733"/>
        <text x="46" y="121" fontSize="6" fill="#8d8f9c">origintrophy.com</text>
      </g>
    </Frame>;
  }

  if(kind==="badge"){
    const engraved=copy.foundingOpen===true;
    const hexagon=(r:number)=>Array.from({length:6},(_,k)=>{const a=(k*60-90)*Math.PI/180; return `${(140+r*Math.cos(a)).toFixed(1)},${(56+r*Math.sin(a)).toFixed(1)}`;}).join(" ");
    return <Frame kind={kind} defs={<linearGradient id="ot-art-fill-badge" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#1f1b13"/><stop offset="1" stopColor="#0c0c0f"/></linearGradient>}>
      <polygon points={hexagon(37)} fill="url(#ot-art-fill-badge)" stroke={gold} strokeWidth="1.4"/>
      <polygon points={hexagon(31)} fill="none" stroke={gold} strokeWidth=".5" strokeOpacity=".6"/>
      <text x="140" y="60" textAnchor="middle" fontSize="23" fill={gold} className="perk-art-numeral">10</text>
      <text x="140" y="71.5" textAnchor="middle" fontSize="4.3" fill="#d6c69c" className="perk-art-caps perk-art-caps-tight">FOUNDING TEN</text>
      {engraved&&<>
        <rect x="60" y="104" width="160" height="24" rx="3" fill="#16140f" stroke={real?gold:"#ffffff30"} strokeDasharray={real?undefined:"3 3"}/>
        <FittedText x="140" y="120" textAnchor="middle" fontSize="11.5" fill={nameFill} className={nameClass} data-face={face} max={144} estimate={textWidth(shown,11.5,.02)}>{shown}</FittedText>
        {tag(140,140)}
      </>}
    </Frame>;
  }

  // The languages: the name stays as it is; the board's name turns through all twenty.
  return <Frame kind={kind}>
    <circle cx="140" cy="75" r="62" fill="none" stroke="#ffffff12"/>
    <ellipse cx="140" cy="75" rx="26" ry="62" fill="none" stroke="#ffffff0d"/>
    <ellipse cx="140" cy="75" rx="48" ry="62" fill="none" stroke="#ffffff0d"/>
    <line x1="78" y1="75" x2="202" y2="75" stroke="#ffffff0d"/>
    <FittedText x="140" y="64" textAnchor="middle" fontSize="19" fill={nameFill} className={nameClass} data-face={face} max={220} estimate={textWidth(shown,19,.02)}>{shown}</FittedText>
    {tag(140,79)}
    <g className="perk-art-langs">
      {copy.boards.map((board,index)=><FittedText key={index} x="140" y="101" textAnchor="middle" fontSize="8.5" fill="#c9cbd6"
        className="perk-art-lang" style={{"--i":index} as CSSProperties} max={230} estimate={textWidth(board,8.5,0)}>{board}</FittedText>)}
    </g>
  </Frame>;
}

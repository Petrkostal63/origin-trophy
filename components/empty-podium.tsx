/**
 * The podium as it honestly is before launch: three places, none of them taken
 * - staged like the moment before a ceremony. Three spotlights fall on three
 * empty pedestals, gold on the first, silver on the second, bronze on the
 * third; each place is marked as reserved, the first in gold; dust drifts in
 * the first place's light.
 *
 * No laurel, crown or star: those say "won" or "best", and a sponsored
 * position is bought visibility, never an achievement (MASTER_PLAN; the
 * trophy that cannot be bought is a different thing). Metals only rank.
 *
 * Purely an illustration, hidden from assistive technology. It names no company,
 * shows no amount and moves nothing that could read as activity; the copy
 * beside it says in words that no approved company is listed yet, and this only
 * draws the same fact. The places are the ones a sponsored position will fill -
 * 01 in the middle, 02 to its left, 03 to its right - in the visitor's own
 * digits, exactly as the podium cards number them once companies exist.
 *
 * Its only motion is the stylesheet's, and only for visitors who have not asked
 * for reduced motion: the lights come on as the stage scrolls into view, third
 * place first; the first place's mark and edge breathe; dust drifts.
 * Nothing appears that could be taken for a participant, and nothing counts.
 *
 * With a `claimant` it also draws the visitor's own token taking the first
 * place: inside the first-visit sequence that opens with "Picture it.", and in
 * the board's "try it" preview, where the visitor types their own company's
 * name and `tag` marks the plate as a preview in the picture itself, so no
 * screenshot of it can pass for a listing. That is imagination, labelled as
 * such; the podium itself still names no one.
 */
const PEDESTALS=[
  {rank:2,x:92,top:236,size:40,metal:"silver"},
  {rank:1,x:246,top:184,size:50,metal:"gold"},
  {rank:3,x:400,top:268,size:36,metal:"bronze"},
] as const;
const WIDTH=148;
const FLOOR=362;
const SEAT=62;
/** The widest a claimant's plate may be: wider than the first place, short of the others' marks. */
const PLATE=228;

/** Where the first place's seat is centred, which is where a claimant lands. */
const FIRST={x:246+WIDTH/2,y:184-24-SEAT/2};

/**
 * Roughly how wide a name sets on the plate, in viewBox units: a full-width
 * character a whole em, a capital wider than a small letter, and the plate's
 * own letter-spacing (.06em) on every character - so a name is fitted before
 * it can spill past the plate, in any script.
 */
export function plateTextWidth(text:string,size:number):number {
  let ems=0;
  for(const char of text){
    if(/[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef]/u.test(char))ems+=1;
    else if(char===" ")ems+=.3;
    else if(/\p{Lu}/u.test(char))ems+=.76;
    else ems+=.58;
    ems+=.06;
  }
  return ems*size;
}

/** A long name with a space breaks onto two lines nearest its middle; a single word stays whole. */
export function plateLines(name:string):string[] {
  const words=name.split(" ");
  if([...name].length<=18||words.length<2)return [name];
  let best=[name], gap=Infinity;
  for(let i=1;i<words.length;i++){
    const first=words.slice(0,i).join(" "), second=words.slice(i).join(" ");
    const difference=Math.abs(plateTextWidth(first,1)-plateTextWidth(second,1));
    if(difference<gap){ best=[first,second]; gap=difference; }
  }
  return best;
}

/**
 * Which face a typed name is set in: the wordmark's Bodoni while every
 * letter is one the Bodoni faces carry (Latin-1), or one serif for the whole
 * name otherwise, so "Česká spořitelna" never mixes two fonts mid-word.
 */
export function nameFace(name:string):"mark"|"serif" {
  return /^[\u0000-\u00ff]*$/.test(name)?"mark":"serif";
}

/** Stops for each metal: light, shadow, highlight, shadow, light. */
const METALS={
  gold:["#fbf1d2","#caa04f","#fff3cf","#a97e33","#efd79e"],
  silver:["#f7f9fc","#a7afbd","#ffffff","#858d9b","#dfe4ec"],
  bronze:["#f6d6b8","#b3713c","#f8cfa6","#87502a","#dfa678"],
} as const;
/** The colour of each spotlight's light. */
const LIGHT={gold:"#f4d58d",silver:"#e3e9f4",bronze:"#e9b184"} as const;

/** Four corner brackets round a square: the mark of a place held open. */
function reserved(cx:number,cy:number,size:number,arm:number) {
  const l=cx-size/2, r=cx+size/2, t=cy-size/2, b=cy+size/2;
  return `M${l} ${t+arm}V${t}H${l+arm}M${r-arm} ${t}H${r}V${t+arm}M${r} ${b-arm}V${b}H${r-arm}M${l+arm} ${b}H${l}V${b-arm}`;
}

export function EmptyPodium({locale,claimant,tag}:{locale:string;claimant?:string;tag?:string}) {
  const place=(rank:number)=>new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(rank);
  return <svg className={claimant?"empty-podium has-claimant":"empty-podium"} viewBox="0 0 640 400" aria-hidden="true" focusable="false" direction="ltr">
    <defs>
      {Object.entries(METALS).map(([metal,[a,b,c,d,e]])=>
        <linearGradient key={metal} id={`ot-podium-${metal}`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={a}/><stop offset=".32" stopColor={b}/><stop offset=".53" stopColor={c}/>
          <stop offset=".8" stopColor={d}/><stop offset="1" stopColor={e}/>
        </linearGradient>)}
      {Object.entries(LIGHT).map(([metal,color])=><g key={metal}>
        <linearGradient id={`ot-podium-beam-${metal}`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".34"/><stop offset=".7" stopColor={color} stopOpacity=".08"/>
          <stop offset="1" stopColor={color} stopOpacity=".16"/>
        </linearGradient>
        <radialGradient id={`ot-podium-pool-${metal}`} cx=".5" cy=".5" r=".5">
          <stop stopColor={color} stopOpacity=".75"/><stop offset="1" stopColor={color} stopOpacity="0"/>
        </radialGradient>
      </g>)}
      <linearGradient id="ot-podium-face" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#1d1d22"/><stop offset=".55" stopColor="#101013"/><stop offset="1" stopColor="#060607"/>
      </linearGradient>
      <linearGradient id="ot-podium-sheen" x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#fff" stopOpacity="0"/><stop offset=".22" stopColor="#fff" stopOpacity=".07"/>
        <stop offset=".3" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#fff" stopOpacity="0"/>
      </linearGradient>
      <linearGradient id="ot-podium-edge" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#cfb58d" stopOpacity=".6"/><stop offset="1" stopColor="#cfb58d" stopOpacity=".06"/>
      </linearGradient>
      <radialGradient id="ot-podium-light" cx=".5" cy=".5" r=".5">
        <stop stopColor="#f2e5c9" stopOpacity=".16"/><stop offset="1" stopColor="#f2e5c9" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="ot-podium-mirror" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#fff" stopOpacity=".5"/><stop offset="1" stopColor="#fff" stopOpacity="0"/>
      </linearGradient>
      <mask id="ot-podium-reflection" maskUnits="userSpaceOnUse" x="0" y={FLOOR} width="640" height={400-FLOOR}>
        <rect x="0" y={FLOOR} width="640" height={400-FLOOR} fill="url(#ot-podium-mirror)"/>
      </mask>
      <filter id="ot-podium-soft" x="-30%" y="-10%" width="160%" height="120%"><feGaussianBlur stdDeviation="5"/></filter>
      <linearGradient id="ot-podium-sweep" x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#fff3cf" stopOpacity="0"/><stop offset=".5" stopColor="#fff3cf" stopOpacity=".5"/>
        <stop offset="1" stopColor="#fff3cf" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <ellipse cx="320" cy="150" rx="210" ry="175" fill="url(#ot-podium-light)" className="empty-podium-light"/>
    {/* The spotlights, and the pools of light they leave on each pedestal. */}
    {PEDESTALS.map(({rank,x,top,metal})=>{
      const middle=x+WIDTH/2;
      return <g key={`beam-${rank}`}>
        <polygon className={`empty-podium-beam empty-podium-beam-${rank}`} filter="url(#ot-podium-soft)"
          points={`${middle-9},-24 ${middle+9},-24 ${x+WIDTH-4},${top} ${x+4},${top}`} fill={`url(#ot-podium-beam-${metal})`}/>
        <ellipse className={`empty-podium-pool empty-podium-pool-${rank}`} cx={middle} cy={top} rx="66" ry="8" fill={`url(#ot-podium-pool-${metal})`}/>
      </g>;
    })}
    <ellipse cx="320" cy={FLOOR+2} rx="270" ry="14" fill="#cfb58d" fillOpacity=".07"/>
    {/* The polished floor gives back a faint image of the pedestals' faces. */}
    <g mask="url(#ot-podium-reflection)" opacity=".2">
      {PEDESTALS.map(({rank,x,top})=><rect key={`mirror-${rank}`} x={x} y={FLOOR} width={WIDTH} height={FLOOR-top} fill="url(#ot-podium-face)"
        stroke="url(#ot-podium-edge)" strokeWidth="1"/>)}
    </g>
    <line x1="36" y1={FLOOR} x2="604" y2={FLOOR} stroke="url(#ot-podium-edge)" strokeWidth="1"/>
    {PEDESTALS.map(({rank,x,top,size,metal})=>{
      const middle=x+WIDTH/2;
      return <g key={rank} className="empty-podium-place">
        <rect x={x} y={top} width={WIDTH} height={FLOOR-top} fill="url(#ot-podium-face)"
          stroke="url(#ot-podium-edge)" strokeWidth="1"/>
        <rect x={x} y={top} width={WIDTH} height={FLOOR-top} fill="url(#ot-podium-sheen)"/>
        <line x1={x} y1={top} x2={x+WIDTH} y2={top} stroke={`url(#ot-podium-${metal})`} strokeWidth="2.5"
          className={rank===1?"empty-podium-top-first":undefined}/>
        <line x1={x+10} y1={top+7} x2={x+WIDTH-10} y2={top+7} stroke={`url(#ot-podium-${metal})`} strokeOpacity=".35" strokeWidth="1"/>
        <text x={middle} y={top+size+22} textAnchor="middle" fontSize={size} fontWeight="300"
          fill={`url(#ot-podium-${metal})`} className="empty-podium-rank">{place(rank)}</text>
      </g>;
    })}
    {/* The vacant places, each held open in its own metal - the first only
        until a claimant's plate stands there. */}
    {PEDESTALS.filter(({rank})=>!(claimant&&rank===1)).map(({rank,x,top,metal})=>
      <path key={`seat-${rank}`} d={reserved(x+WIDTH/2,top-24-SEAT/2,SEAT,13)} fill="none" stroke={`url(#ot-podium-${metal})`}
        strokeWidth={rank===1?1.6:1.1} strokeOpacity={rank===1?1:.55}
        className={rank===1?"empty-podium-seat empty-podium-seat-first":"empty-podium-seat"}/>)}
    {/* Dust in the first place's light. */}
    {[[306,40,1.4],[331,78,1],[318,112,1.6],[296,150,.9],[343,136,1.2],[312,22,.8],[337,168,1]].map(([x,y,r],index)=>
      <circle key={index} className="empty-podium-mote" cx={x} cy={y} r={r} fill="#f7e4b3" style={{animationDelay:`${-index*1.3}s`}}/>)}
    {claimant&&(()=>{
      // A plate as wide as the name needs - up to PLATE, so the name reads at
      // phone size. A long name with a space sets on two lines; a name longer
      // still is set narrower rather than cut, never past the plate.
      const lines=plateLines(claimant);
      const size=lines.length>1?18:[...claimant].length>14?20:24;
      const widest=Math.max(...lines.map(line=>plateTextWidth(line,size)));
      const width=Math.min(PLATE,Math.max(SEAT,widest+32));
      const fit=(line:string)=>plateTextWidth(line,size)>width-24?{textLength:width-24,lengthAdjust:"spacingAndGlyphs" as const}:{};
      const face=nameFace(claimant);
      return <g className="empty-podium-claimant">
        <ellipse className="empty-podium-claim-glow" cx={FIRST.x} cy={FIRST.y} rx={width/2+46} ry="58" fill="url(#ot-podium-pool-gold)"/>
        <circle className="empty-podium-burst" cx={FIRST.x} cy={FIRST.y} r="44" fill="none"
          stroke="url(#ot-podium-gold)" strokeWidth="1.5"/>
        <circle className="empty-podium-burst empty-podium-burst-late" cx={FIRST.x} cy={FIRST.y} r="44" fill="none"
          stroke="url(#ot-podium-gold)" strokeWidth="1"/>
        <g className="empty-podium-token">
          <rect x={FIRST.x-width/2} y={FIRST.y-SEAT/2} width={width} height={SEAT} fill="#16140f"
            stroke="url(#ot-podium-gold)" strokeWidth="1.5"/>
          {lines.map((line,index)=><text key={index} x={FIRST.x} y={FIRST.y+size*.35+(lines.length>1?(index?11:-11):0)}
            textAnchor="middle" fontSize={size} fontWeight="600" fill="url(#ot-podium-gold)"
            className="empty-podium-claimant-name" data-face={face} {...fit(line)}>{line}</text>)}
          {/* A light passes over the plate each time the name changes, as if
              the letters had just been cut; the nested viewport keeps it on
              the plate. Stylesheet motion only, never under reduced motion. */}
          <svg key={claimant} className="empty-podium-sweep" x={FIRST.x-width/2} y={FIRST.y-SEAT/2} width={width} height={SEAT} overflow="hidden">
            <rect width="45%" height="100%" fill="url(#ot-podium-sweep)"/>
          </svg>
        </g>
        {tag&&<text x={FIRST.x} y={FIRST.y-SEAT/2-10} textAnchor="middle" fontSize="10" fontWeight="600"
          fill="url(#ot-podium-gold)" className="empty-podium-tag">{tag}</text>}
      </g>;
    })()}
  </svg>;
}

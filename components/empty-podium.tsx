/**
 * The podium as it honestly is before launch: three places, none of them taken.
 *
 * Purely an illustration, hidden from assistive technology. It names no company,
 * shows no amount and moves nothing that could read as activity; the copy
 * beside it says in words that no approved company is listed yet, and this only
 * draws the same fact. The places are the ones a sponsored position will fill -
 * 01 in the middle, 02 to its left, 03 to its right - in the visitor's own
 * digits, exactly as the podium cards number them once companies exist.
 *
 * Its only motion is the stylesheet's, and only for visitors who have not asked
 * for reduced motion: the light over the first place breathes, and the first
 * place's empty frame glows. Nothing appears, disappears, counts or changes.
 *
 * With a `claimant`, and only inside the first-visit sequence that opens with
 * "Picture it.", it also draws the visitor's own token taking the first place.
 * That is imagination, labelled as such; the podium itself still names no one.
 */
const PEDESTALS=[
  {rank:2,x:92,top:236,size:40},
  {rank:1,x:246,top:184,size:50},
  {rank:3,x:400,top:268,size:36},
] as const;
const WIDTH=148;
const FLOOR=362;
const SEAT=62;

/** Where the first place's seat is centred, which is where a claimant lands. */
const FIRST={x:246+WIDTH/2,y:184-24-SEAT/2};

export function EmptyPodium({locale,claimant}:{locale:string;claimant?:string}) {
  const place=(rank:number)=>new Intl.NumberFormat(locale,{minimumIntegerDigits:2}).format(rank);
  return <svg className="empty-podium" viewBox="0 0 640 400" aria-hidden="true" focusable="false" direction="ltr">
    <defs>
      <linearGradient id="ot-podium-metal" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#f8f2e3"/><stop offset=".32" stopColor="#cfb58d"/><stop offset=".53" stopColor="#f2e5c9"/>
        <stop offset=".8" stopColor="#bda17c"/><stop offset="1" stopColor="#e8d9bb"/>
      </linearGradient>
      <linearGradient id="ot-podium-face" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#191916"/><stop offset="1" stopColor="#0a0a09"/>
      </linearGradient>
      <linearGradient id="ot-podium-edge" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#cfb58d" stopOpacity=".6"/><stop offset="1" stopColor="#cfb58d" stopOpacity=".06"/>
      </linearGradient>
      <radialGradient id="ot-podium-light" cx=".5" cy=".5" r=".5">
        <stop stopColor="#f2e5c9" stopOpacity=".16"/><stop offset="1" stopColor="#f2e5c9" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="320" cy="150" rx="210" ry="175" fill="url(#ot-podium-light)" className="empty-podium-light"/>
    <ellipse cx="320" cy={FLOOR+2} rx="270" ry="14" fill="#cfb58d" fillOpacity=".07"/>
    <line x1="36" y1={FLOOR} x2="604" y2={FLOOR} stroke="url(#ot-podium-edge)" strokeWidth="1"/>
    {PEDESTALS.map(({rank,x,top,size})=>{
      const middle=x+WIDTH/2;
      return <g key={rank} className="empty-podium-place">
        {/* The vacant place: where a company will stand once it is listed. */}
        <rect x={middle-SEAT/2} y={top-24-SEAT} width={SEAT} height={SEAT} fill="none"
          stroke="#6d6b65" strokeWidth="1" strokeDasharray="3 6"
          className={rank===1?"empty-podium-seat empty-podium-seat-first":"empty-podium-seat"}/>
        <rect x={x} y={top} width={WIDTH} height={FLOOR-top} fill="url(#ot-podium-face)"
          stroke="url(#ot-podium-edge)" strokeWidth="1"/>
        <line x1={x} y1={top} x2={x+WIDTH} y2={top} stroke="url(#ot-podium-metal)" strokeWidth="2"
          className={rank===1?"empty-podium-top-first":undefined}/>
        <text x={middle} y={top+size+18} textAnchor="middle" fontSize={size} fontWeight="300"
          fill="url(#ot-podium-metal)" className="empty-podium-rank">{place(rank)}</text>
      </g>;
    })}
    {claimant&&<g className="empty-podium-claimant">
      <circle className="empty-podium-burst" cx={FIRST.x} cy={FIRST.y} r="44" fill="none"
        stroke="url(#ot-podium-metal)" strokeWidth="1.5"/>
      <circle className="empty-podium-burst empty-podium-burst-late" cx={FIRST.x} cy={FIRST.y} r="44" fill="none"
        stroke="url(#ot-podium-metal)" strokeWidth="1"/>
      <g className="empty-podium-token">
        <rect x={FIRST.x-SEAT/2} y={FIRST.y-SEAT/2} width={SEAT} height={SEAT} fill="#16140f"
          stroke="url(#ot-podium-metal)" strokeWidth="1.5"/>
        <text x={FIRST.x} y={FIRST.y+6} textAnchor="middle" fontSize="16" fontWeight="600"
          fill="url(#ot-podium-metal)" className="empty-podium-claimant-name">{claimant}</text>
      </g>
    </g>}
  </svg>;
}

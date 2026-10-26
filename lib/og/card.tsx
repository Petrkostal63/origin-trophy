import type { ReactElement } from "react";

/**
 * Link-preview images (Open Graph), drawn as PNG by `next/og` so LinkedIn, X,
 * WhatsApp and Facebook show them. Every card states that the position is
 * sponsored, commercial visibility (UCPD: disclosure at the ranking itself,
 * also once the image travels without the page).
 */
export const OG_SIZE={width:1200,height:630};
export const OG_DISCLOSURE="Sponsored ranking: order = confirmed paid support. Not a quality award.";

const gold="#e4d3a8";

export function OgCard({kicker,title,lines=[],big=null,bigLabel=null}:{kicker:string;title:string;lines?:string[];
  big?:string|null;bigLabel?:string|null}):ReactElement {
  const name=Array.from(title).slice(0,40).join("");
  return <div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",justifyContent:"space-between",
    background:"#0a0a0c",color:"#f2f2f5",padding:"56px 70px",fontFamily:"sans-serif",border:"1px solid #222"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <span style={{fontSize:22,letterSpacing:6,color:"#e5e5ed"}}>ORIGIN TROPHY</span>
      <span style={{fontSize:16,letterSpacing:3,color:"#c9b985"}}>{kicker}</span>
    </div>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
      <div style={{display:"flex",flexDirection:"column",maxWidth:big?720:1060}}>
        <span style={{fontSize:Array.from(name).length>24?52:68,lineHeight:1.1}}>{name}</span>
        {lines.map(line=><span key={line} style={{fontSize:26,color:"#a5a7b6",marginTop:14}}>{line}</span>)}
      </div>
      {big&&<div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",width:260,height:260,
        borderRadius:130,border:`3px solid ${gold}`}}>
        {bigLabel&&<span style={{fontSize:16,letterSpacing:2,color:"#a5a7b6"}}>{bigLabel}</span>}
        <span style={{fontSize:big.length>4?60:88,color:gold}}>{big}</span>
      </div>}
    </div>
    <div style={{display:"flex",justifyContent:"space-between",fontSize:18,color:"#b2b4c3"}}>
      <span>{OG_DISCLOSURE}</span><span style={{letterSpacing:2}}>origintrophy.com</span>
    </div>
  </div>;
}

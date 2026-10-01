import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/**
 * The Origin Trophy mark: a ring painted in one stroke of a loaded brush, and
 * one touch of the brush at its centre - everyone around, and the one they
 * watch. It is painted here, bristle by bristle, from fixed seeds, so every run
 * paints the same picture; everything the site shows of the mark comes from
 * this file (`npm run icons:generate`).
 *
 * - public/brand/ot-mark.webp (512 px) and ot-mark-small.webp (128 px): the
 *   painting on a clear ground, for the intro, the homepage and the header.
 * - public/brand/ot-mark.svg: the ring as one quiet vector shape, for places
 *   a painting cannot go and as the source of the small marks.
 * - public/brand/ot-favicon.svg and public/favicon.ico: that shape on the
 *   night, filling its tile, for the browser tab.
 * - public/icons/*: the painting on the night, within 40% of the centre, so
 *   the same art serves the maskable icons.
 */

const path=fileURLToPath;
const brand=new URL("../public/brand/",import.meta.url);
const icons=new URL("../public/icons/",import.meta.url);
await mkdir(icons,{recursive:true});

function rng(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
const f=n=>n.toFixed(2);

// The stroke: a heavy press where the brush lands, a full body, a dry tail
// that splits into bristles. Angles run clockwise from the right.
const RING={R:66,start:118,sweep:318};
function painted({seed,palette,sheen,bands=36,steps=760}){
  const rand=rng(seed);const phase=rand()*6.28;
  const width=t=>t<0.04?22+Math.sqrt(t/0.04)*9:t<0.2?31-(t-0.04)*12:t<0.7?29-(t-0.2)*17
    :Math.max(1,20.5-Math.pow((t-0.7)/0.3,0.8)*19.5);
  const radius=t=>RING.R+2.2*Math.sin(t*6.28*1.1+phase)+0.9*Math.sin(t*6.28*3.3+phase*1.7);
  const centre=[],normal=[];
  for(let i=0;i<=steps;i++){
    const t=i/steps,a=(RING.start+RING.sweep*t)*Math.PI/180,r=radius(t);
    centre.push([100+r*Math.cos(a),100+r*Math.sin(a)]);normal.push([Math.cos(a),Math.sin(a)]);
  }
  const cuts=[0];for(let b=1;b<bands;b++)cuts.push(b/bands+(rand()-0.5)*0.6/bands);cuts.push(1);
  const out=[];
  for(let b=0;b<bands;b++){
    const edge=Math.min(b,bands-1-b)/(bands/2);
    const dryFrom=0.5+rand()*0.42-(1-edge)*0.16;
    const fq=1+rand()*3,ph=rand()*6.28,amp=0.25+rand()*0.55;
    const tone=palette[Math.floor(rand()*palette.length)];
    let run=[],gap=0;
    const flush=()=>{
      if(run.length>2){const back=run.map(p=>p[1]).reverse();
        out.push(`<path d="M${[...run.map(p=>p[0]),...back].map(([x,y])=>f(x)+" "+f(y)).join("L")}Z" fill="${tone}" fill-opacity="${(0.88+rand()*0.12).toFixed(2)}"/>`);}
      run=[];
    };
    for(let i=0;i<=steps;i++){
      const t=i/steps,w=width(t);
      const p=t>dryFrom?(t-dryFrom)*0.55:(edge<0.18?0.0018:0.0002);
      if(gap>0){gap--;flush();continue;}
      if(rand()<p){gap=Math.floor(1+rand()*(t>dryFrom?16:4));flush();continue;}
      const wob=amp*Math.sin(t*6.28*fq+ph),[x,y]=centre[i],[nx,ny]=normal[i];
      const a=(cuts[b]-0.5)*w+wob,c=(cuts[b+1]-0.5)*w+wob+0.32;
      run.push([[x+nx*a,y+ny*a],[x+nx*c,y+ny*c]]);
    }
    flush();
  }
  // A few bristles catch the light along the body.
  for(let k=0;k<9;k++){
    const o=0.15+rand()*0.7,from=0.03+rand()*0.15,to=0.35+rand()*0.4,pts=[];
    for(let i=Math.floor(from*steps);i<=Math.floor(to*steps);i+=2){const t=i/steps,[x,y]=centre[i],[nx,ny]=normal[i],d=(o-0.5)*width(t);pts.push([x+nx*d,y+ny*d]);}
    out.push(`<path d="M${pts.map(([x,y])=>f(x)+" "+f(y)).join("L")}" fill="none" stroke="${sheen}" stroke-width="${(0.5+rand()*0.7).toFixed(2)}" stroke-linecap="round" opacity="${(0.35+rand()*0.35).toFixed(2)}"/>`);
  }
  // Where the brush landed, the paint pooled into a rounded heel.
  const a0=RING.start*Math.PI/180,[sx,sy]=centre[0],[nx0,ny0]=normal[0],tx=-Math.sin(a0),ty=Math.cos(a0),w0=width(0)/2,heel=[];
  for(let k=0;k<=24;k++){const phi=k/24*Math.PI;heel.push([sx+nx0*w0*Math.cos(phi)-tx*w0*0.85*Math.sin(phi),sy+ny0*w0*Math.cos(phi)-ty*w0*0.85*Math.sin(phi)]);}
  out.unshift(`<path d="M${heel.map(([x,y])=>f(x)+" "+f(y)).join("L")}Z" fill="${palette[3]}"/>`);
  return out.join("");
}
// The one at the centre: a single sure touch of the brush, lit from the upper left.
function dab(seed){
  const rand=rng(seed),k=[rand()*6.28,rand()*6.28],pts=[];
  for(let i=0;i<64;i++){const a=i/64*Math.PI*2,r=10.5*(1+0.05*Math.sin(a*2+k[0])+0.03*Math.sin(a*5+k[1]));pts.push([100+r*Math.cos(a),100+r*Math.sin(a)*0.96]);}
  return `<defs><radialGradient id="dab" cx="40%" cy="36%" r="70%"><stop offset="0" stop-color="#fff5d6"/><stop offset=".45" stop-color="#e3c27c"/><stop offset="1" stop-color="#a07a38"/></radialGradient></defs>`+
    `<path d="M${pts.map(([x,y])=>f(x)+" "+f(y)).join("L")}Z" fill="url(#dab)"/>`+
    `<ellipse cx="96.6" cy="96.4" rx="2.6" ry="1.7" fill="#fff" opacity=".7" transform="rotate(-30 96.6 96.4)"/>`;
}
const GOLD=["#fbefc9","#efd9a0","#e4c684","#d6b26a","#c79e55","#b38842","#9c7535"];
const painting=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${painted({seed:23,palette:GOLD,sheen:"#fff6dc"})}${dab(7)}</svg>`);
const paint=size=>sharp(painting,{density:Math.ceil(size/200*72*2)}).resize(size,size,{kernel:"lanczos3"});

// The quiet shape: the same ring as one tapered body, and the point.
function shape(){
  const width=t=>t<0.05?20+t/0.05*12:t<0.7?32-(t-0.05)*14:Math.max(3,22.9-(t-0.7)/0.3*19.9);
  const outer=[],inner=[],steps=160;
  for(let i=0;i<=steps;i++){const t=i/steps,a=(RING.start+RING.sweep*t)*Math.PI/180,w=width(t)/2,c=Math.cos(a),s=Math.sin(a);
    outer.push([100+(RING.R+w)*c,100+(RING.R+w)*s]);inner.push([100+(RING.R-w)*c,100+(RING.R-w)*s]);}
  const a0=RING.start*Math.PI/180,w0=width(0)/2,c0=Math.cos(a0),s0=Math.sin(a0),tx=-s0,ty=c0,heel=[];
  for(let k=1;k<24;k++){const phi=k/24*Math.PI;heel.push([100+RING.R*c0-c0*w0*Math.cos(phi)-tx*w0*Math.sin(phi),100+RING.R*s0-s0*w0*Math.cos(phi)-ty*w0*Math.sin(phi)]);}
  return "M"+[...outer,...inner.reverse(),...heel].map(([x,y])=>f(x)+" "+f(y)).join("L")+"Z";
}
const gold=`<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="30" y1="20" x2="170" y2="180"><stop offset="0" stop-color="#f0dfae"/><stop offset=".5" stop-color="#d4b675"/><stop offset="1" stop-color="#a98545"/></linearGradient>`;
const ring=shape();
await writeFile(path(new URL("ot-mark.svg",brand)),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <title>Origin Trophy</title>
  <!-- The painted ring as one quiet shape, generated by scripts/generate-icons.mjs. -->
  <defs>${gold}</defs>
  <path d="${ring}" fill="url(#gold)"/>
  <circle cx="100" cy="100" r="12" fill="#ecd08c"/>
</svg>
`);
await writeFile(path(new URL("ot-favicon.svg",brand)),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 8 184 184">
  <title>Origin Trophy</title>
  <!-- The ring for a browser tab, 16 to 48 px: the quiet shape filling its
       night tile, the point a little larger so it holds. Generated by
       scripts/generate-icons.mjs; favicon.ico is rendered from this file. -->
  <defs>${gold}</defs>
  <rect x="8" y="8" width="184" height="184" rx="30" fill="#0b0c10"/>
  <path d="${ring}" fill="url(#gold)"/>
  <circle cx="100" cy="100" r="16" fill="#ecd08c"/>
</svg>
`);

await paint(512).webp({quality:88,alphaQuality:95,effort:6}).toFile(path(new URL("ot-mark.webp",brand)));
await paint(128).webp({quality:90,alphaQuality:95,effort:6}).toFile(path(new URL("ot-mark-small.webp",brand)));

// App icons: the painting on the night, scaled to keep within 40% of the centre.
const NIGHT={r:10,g:10,b:12,alpha:1};
async function icon(size,name){
  const art=Math.round(size*0.8);
  await sharp({create:{width:size,height:size,channels:4,background:NIGHT}})
    .composite([{input:await paint(art).png().toBuffer(),left:Math.round((size-art)/2),top:Math.round((size-art)/2)}])
    .png().toFile(path(new URL(name,icons)));
}
for(const size of [192,512]){await icon(size,"icon-"+size+".png");await icon(size,"maskable-"+size+".png");}
await icon(180,"apple-touch-icon.png");

// favicon.ico: the tab drawing at 16, 32 and 48 px, each a PNG inside the icon
// file, for browsers that take no SVG icon and anything that asks for it.
const favicon=path(new URL("ot-favicon.svg",brand));
const sizes=[16,32,48];
const images=await Promise.all(sizes.map(size=>sharp(favicon,{density:Math.ceil(size/184*72*4)}).resize(size,size,{kernel:"lanczos3"}).png().toBuffer()));
const directory=Buffer.alloc(6+16*sizes.length);
directory.writeUInt16LE(0,0);directory.writeUInt16LE(1,2);directory.writeUInt16LE(sizes.length,4);
let offset=directory.length;
sizes.forEach((size,index)=>{
  const entry=6+16*index;
  directory.writeUInt8(size,entry);directory.writeUInt8(size,entry+1);
  directory.writeUInt16LE(1,entry+4);directory.writeUInt16LE(32,entry+6);
  directory.writeUInt32LE(images[index].length,entry+8);directory.writeUInt32LE(offset,entry+12);
  offset+=images[index].length;
});
await writeFile(path(new URL("../favicon.ico",icons)),Buffer.concat([directory,...images]));
console.log("Painted the Origin Trophy mark and generated its icons.");

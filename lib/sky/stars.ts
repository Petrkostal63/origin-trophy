import { equatorialVector } from "./ephemeris.ts";

/**
 * The naked-eye sky from the Yale Bright Star Catalogue (public/sky/stars.bin).
 *
 * Six bytes a star, written by scripts/generate-sky-assets.mjs: right
 * ascension and declination (J2000), visual magnitude, B-V colour index. Each
 * star becomes a direction, a brightness and a colour; nothing is invented and
 * nothing is placed for effect. Where the scene shows Orion, Orion is there.
 */

const DEG=Math.PI/180;

export type StarField={
  count:number;
  /** Unit directions in the scene frame, three floats a star. */
  directions:Float32Array;
  /** Linear RGB, three floats a star, already scaled by brightness. */
  colors:Float32Array;
  /** Point size in device-independent pixels at a reference resolution. */
  sizes:Float32Array;
  /** Visual magnitude, kept for tests and for anything that needs to rank stars. */
  magnitudes:Float32Array;
};

/**
 * B-V colour index to an effective temperature, Ballesteros (2012). It is the
 * standard single-formula fit, good to a few percent across the main sequence.
 */
export function temperatureFromBV(bv:number):number {
  return 4600*(1/(0.92*bv+1.7)+1/(0.92*bv+0.62));
}

/**
 * A black body's colour at a temperature, as linear RGB in [0,1] with the
 * brightest channel at 1. Tanner Helland's fit to Mitchell Charity's table,
 * converted from display values to linear light for the renderer.
 */
export function blackBodyRGB(kelvin:number):[number,number,number] {
  const t=Math.max(1000,Math.min(40000,kelvin))/100;
  const r=t<=66?255:329.698727446*Math.pow(t-60,-0.1332047592);
  const g=t<=66?99.4708025861*Math.log(t)-161.1195681661:288.1221695283*Math.pow(t-60,-0.0755148492);
  const b=t>=66?255:t<=19?0:138.5177312231*Math.log(t-10)-305.0447927307;
  const lin=(v:number)=>{const s=Math.max(0,Math.min(255,v))/255;return s<=0.04045?s/12.92:Math.pow((s+0.055)/1.055,2.4);};
  const c=[lin(r),lin(g),lin(b)] as [number,number,number];
  const m=Math.max(...c);
  return [c[0]/m,c[1]/m,c[2]/m];
}

/**
 * Stars are drawn with a softened colour: at the true saturation a red giant
 * reads as a warning light on a dark page. Half-way towards white keeps the
 * difference between Antares and Rigel visible without shouting it.
 */
const SATURATION=0.5;

export function decodeStars(buffer:ArrayBuffer):StarField {
  const view=new DataView(buffer);
  if(buffer.byteLength<8||String.fromCharCode(view.getUint8(0),view.getUint8(1),view.getUint8(2),view.getUint8(3))!=="OTS1")
    throw new Error("Not an Origin Trophy star file");
  const count=view.getUint32(4,true);
  if(buffer.byteLength!==8+count*6)throw new Error("Star file length does not match its count");
  const directions=new Float32Array(count*3), colors=new Float32Array(count*3);
  const sizes=new Float32Array(count), magnitudes=new Float32Array(count);
  for(let i=0;i<count;i++) {
    const o=8+i*6;
    const ra=view.getUint16(o,true)/65536*360*DEG;
    const dec=view.getInt16(o+2,true)/32767*90*DEG;
    const v=view.getUint8(o+4)/20-2;
    const bv=view.getInt8(o+5)/50;
    const [x,y,z]=equatorialVector(ra,dec);
    directions.set([x,y,z],i*3);
    magnitudes[i]=v;
    // Flux relative to a magnitude-zero star. Size follows the square root of
    // flux, as a point spread does; the tail is carried by brightness instead.
    const flux=Math.pow(10,-0.4*v);
    sizes[i]=Math.max(1.1,Math.min(7.5,1.6*Math.pow(flux,0.5)*2.2+0.9));
    const brightness=Math.min(1,0.35+0.65*Math.pow(flux,0.35));
    const [r,g,b]=blackBodyRGB(temperatureFromBV(bv));
    colors.set([(r*SATURATION+(1-SATURATION))*brightness,(g*SATURATION+(1-SATURATION))*brightness,
      (b*SATURATION+(1-SATURATION))*brightness],i*3);
  }
  return {count,directions,colors,sizes,magnitudes};
}

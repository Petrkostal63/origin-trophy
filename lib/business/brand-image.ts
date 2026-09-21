/**
 * What a brand asset is allowed to be, decided from the bytes themselves.
 *
 * Nothing here trusts anything the caller says about the upload. The declared
 * content type, the file name and the extension are not inputs at all: the type
 * is read out of the magic bytes and the dimensions out of the image header, and
 * what the caller claimed is never consulted. A caller-declared type is how a
 * document gets stored as an image and served back from our own origin.
 *
 * The three types below are raster formats a browser renders as a picture and
 * nothing else. SVG is deliberately and permanently absent: it is an XML
 * document that can carry `<script>`, external references and foreign objects,
 * so serving one from our origin is stored cross-site scripting, and sanitising
 * it is a losing game. HTML, PDF and everything else is likewise refused by
 * simply not being recognised - the sniffer is an allow-list, so an unknown
 * format is rejected rather than passed through.
 *
 * The dimension bounds are not cosmetic. A few hundred bytes of PNG header can
 * declare 40000x40000, which is a decompression bomb for anything that later
 * decodes it; reading the declared dimensions and refusing the absurd ones costs
 * nothing and is done before the bytes are ever stored.
 */

/** 256 KiB. A logo is a logo; this is also the ceiling the schema CHECKs hold. */
export const MAX_BRAND_ASSET_BYTES=262144;
export const MIN_BRAND_ASSET_PIXELS=64;
export const MAX_BRAND_ASSET_PIXELS=4096;

export type BrandAssetMimeType="image/png"|"image/jpeg"|"image/webp";
export const BRAND_ASSET_MIME_TYPES:BrandAssetMimeType[]=["image/png","image/jpeg","image/webp"];

export type BrandImageRejection=
  |"empty"|"too_large"|"unsupported_type"|"malformed"|"too_small"|"too_large_pixels"|"invalid_encoding";

export type InspectedBrandImage={
  mimeType:BrandAssetMimeType; width:number; height:number; byteSize:number;
};

export type BrandImageInspection=
  |{status:"ok";image:InspectedBrandImage}
  |{status:"rejected";reason:BrandImageRejection};

const rejected=(reason:BrandImageRejection):BrandImageInspection=>({status:"rejected",reason});

const startsWith=(bytes:Uint8Array,signature:number[],offset=0):boolean=>
  bytes.length>=offset+signature.length&&signature.every((byte,index)=>bytes[offset+index]===byte);

const ascii=(bytes:Uint8Array,offset:number,length:number):string=>
  bytes.length<offset+length?"":String.fromCharCode(...bytes.subarray(offset,offset+length));

const u16be=(bytes:Uint8Array,offset:number)=>(bytes[offset]<<8)|bytes[offset+1];
const u32be=(bytes:Uint8Array,offset:number)=>
  ((bytes[offset]<<24)>>>0)+((bytes[offset+1]<<16)|(bytes[offset+2]<<8)|bytes[offset+3]);
const u32le=(bytes:Uint8Array,offset:number)=>
  ((bytes[offset+3]<<24)>>>0)+((bytes[offset+2]<<16)|(bytes[offset+1]<<8)|bytes[offset]);

const PNG_SIGNATURE=[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a];

/** PNG: the first chunk must be IHDR, and it carries the dimensions. */
function readPng(bytes:Uint8Array):{width:number;height:number}|null {
  if(bytes.length<24)return null;
  // Length 13 and type IHDR, in that order, or this is not a PNG whatever its
  // signature says.
  if(u32be(bytes,8)!==13||ascii(bytes,12,4)!=="IHDR")return null;
  return {width:u32be(bytes,16),height:u32be(bytes,20)};
}

/**
 * JPEG: walk the marker segments to the start-of-frame, which is the only place
 * the dimensions are recorded. Bounded by the buffer on every step, so a
 * truncated or hostile length field ends the walk rather than running away.
 */
function readJpeg(bytes:Uint8Array):{width:number;height:number}|null {
  if(!startsWith(bytes,[0xff,0xd8,0xff]))return null;
  let position=2;
  while(position+3<bytes.length) {
    if(bytes[position]!==0xff) return null;
    let marker=bytes[position+1];
    // Fill bytes: any number of 0xFF may precede a marker.
    while(marker===0xff&&position+2<bytes.length) { position+=1; marker=bytes[position+1]; }
    // Standalone markers carry no length.
    if(marker===0xd8||marker===0x01||(marker>=0xd0&&marker<=0xd7)) { position+=2; continue; }
    if(marker===0xd9)return null;
    const length=u16be(bytes,position+2);
    if(length<2||position+2+length>bytes.length)return null;
    const isFrame=marker>=0xc0&&marker<=0xcf&&marker!==0xc4&&marker!==0xc8&&marker!==0xcc;
    if(isFrame) {
      if(length<7)return null;
      return {height:u16be(bytes,position+5),width:u16be(bytes,position+7)};
    }
    position+=2+length;
  }
  return null;
}

/** WebP: one of the three chunk layouts, each with its own header. */
function readWebp(bytes:Uint8Array):{width:number;height:number}|null {
  if(bytes.length<30||ascii(bytes,0,4)!=="RIFF"||ascii(bytes,8,4)!=="WEBP")return null;
  // The declared RIFF payload must fit in what was actually uploaded.
  const declared=u32le(bytes,4);
  if(declared<12||declared+8>bytes.length)return null;
  const chunk=ascii(bytes,12,4);
  if(chunk==="VP8 ") {
    // The keyframe sync code, then the 14-bit little-endian dimensions.
    if(!startsWith(bytes,[0x9d,0x01,0x2a],23))return null;
    return {width:(((bytes[27]<<8)|bytes[26])&0x3fff),height:(((bytes[29]<<8)|bytes[28])&0x3fff)};
  }
  if(chunk==="VP8L") {
    if(bytes[20]!==0x2f)return null;
    const bits=u32le(bytes,21);
    return {width:(bits&0x3fff)+1,height:((bits>>>14)&0x3fff)+1};
  }
  if(chunk==="VP8X") {
    if(bytes.length<30)return null;
    const width=(bytes[24]|(bytes[25]<<8)|(bytes[26]<<16))+1;
    const height=(bytes[27]|(bytes[28]<<8)|(bytes[29]<<16))+1;
    return {width,height};
  }
  return null;
}

/**
 * The single gate every uploaded byte passes through.
 *
 * Order matters: size first, because it bounds everything after it; then the
 * format, from the bytes; then the dimensions the format declares.
 */
export function inspectBrandImage(bytes:Uint8Array):BrandImageInspection {
  if(bytes.length===0)return rejected("empty");
  if(bytes.length>MAX_BRAND_ASSET_BYTES)return rejected("too_large");

  let mimeType:BrandAssetMimeType;
  let dimensions:{width:number;height:number}|null;
  if(startsWith(bytes,PNG_SIGNATURE)) { mimeType="image/png"; dimensions=readPng(bytes); }
  else if(startsWith(bytes,[0xff,0xd8,0xff])) { mimeType="image/jpeg"; dimensions=readJpeg(bytes); }
  else if(ascii(bytes,0,4)==="RIFF"&&ascii(bytes,8,4)==="WEBP") { mimeType="image/webp"; dimensions=readWebp(bytes); }
  // Everything else, including SVG, HTML, PDF, archives and anything wearing an
  // image's file extension.
  else return rejected("unsupported_type");

  if(!dimensions)return rejected("malformed");
  const {width,height}=dimensions;
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<=0||height<=0)
    return rejected("malformed");
  if(width<MIN_BRAND_ASSET_PIXELS||height<MIN_BRAND_ASSET_PIXELS)return rejected("too_small");
  if(width>MAX_BRAND_ASSET_PIXELS||height>MAX_BRAND_ASSET_PIXELS)return rejected("too_large_pixels");
  return {status:"ok",image:{mimeType,width,height,byteSize:bytes.length}};
}

/**
 * Base64 in, bytes out, with the size decided BEFORE anything is allocated.
 *
 * The encoded length tells us the decoded length exactly, so an oversized upload
 * is refused without decoding it - otherwise the size limit would only apply
 * after we had already spent the memory it exists to bound.
 */
export function decodeBrandImage(value:unknown,maxBytes=MAX_BRAND_ASSET_BYTES):
  {status:"ok";bytes:Uint8Array}|{status:"rejected";reason:BrandImageRejection} {
  if(typeof value!=="string"||value.length===0)return {status:"rejected",reason:"empty"};
  if(value.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))
    return {status:"rejected",reason:"invalid_encoding"};
  const padding=value.endsWith("==")?2:value.endsWith("=")?1:0;
  const size=(value.length/4)*3-padding;
  if(size<=0)return {status:"rejected",reason:"empty"};
  if(size>maxBytes)return {status:"rejected",reason:"too_large"};
  let binary:string;
  try { binary=atob(value); } catch { return {status:"rejected",reason:"invalid_encoding"}; }
  const bytes=new Uint8Array(binary.length);
  for(let index=0;index<binary.length;index++)bytes[index]=binary.charCodeAt(index);
  return {status:"ok",bytes};
}

const HEX="0123456789abcdef";

/** SHA-256, hex. The asset identity a review decision is pinned to. */
export async function brandImageDigest(bytes:Uint8Array):Promise<string> {
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer));
  let hex="";
  for(const byte of digest)hex+=HEX[byte>>4]+HEX[byte&15];
  return hex;
}

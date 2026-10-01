/**
 * TOTP (RFC 6238) over HMAC-SHA1, which is what every authenticator app
 * implements. SHA-1 here is not a collision-resistance claim: HMAC-SHA1 is not
 * weakened by the SHA-1 collision work, the secret is 160 bits of CSPRNG
 * output, and the code is six digits valid for thirty seconds.
 *
 * This is the second factor for the administration role. The admin account is
 * reachable from anywhere by design, so a password alone would make one leaked
 * or guessed string the whole boundary. The secret is never stored in the clear:
 * the caller seals it with the same SecretProtector the mail outbox uses.
 */

/** Seconds per step. Thirty is the near-universal default and what apps assume. */
export const TOTP_STEP_SECONDS=30;
/** Digits in a code. */
export const TOTP_DIGITS=6;
/**
 * How many steps either side of now are accepted.
 *
 * One step each way, so a code is good for at most ninety seconds. That covers
 * ordinary clock drift and a person typing slowly, and no more: every extra
 * step widens the window an intercepted code stays usable in.
 */
export const TOTP_WINDOW_STEPS=1;
/** 160 bits, the RFC 4226 recommendation and what authenticator apps expect. */
export const TOTP_SECRET_BYTES=20;

const ALPHABET="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Base32 (RFC 4648, no padding), which is the only encoding the apps take. */
export function base32Encode(bytes:Uint8Array):string {
  let bits=0,value=0,out="";
  for(const byte of bytes) {
    value=(value<<8)|byte; bits+=8;
    while(bits>=5) { out+=ALPHABET[(value>>>(bits-5))&31]; bits-=5; }
  }
  if(bits>0)out+=ALPHABET[(value<<(5-bits))&31];
  return out;
}

/** Returns null for anything that is not valid base32, never a partial result. */
export function base32Decode(value:string):Uint8Array|null {
  const clean=value.replace(/=+$/,"").toUpperCase().replace(/\s+/g,"");
  if(clean.length===0||!/^[A-Z2-7]+$/.test(clean))return null;
  let bits=0,acc=0;
  const out:number[]=[];
  for(const character of clean) {
    const index=ALPHABET.indexOf(character);
    if(index<0)return null;
    acc=(acc<<5)|index; bits+=5;
    if(bits>=8) { out.push((acc>>>(bits-8))&255); bits-=8; }
  }
  return new Uint8Array(out);
}

export function generateTotpSecret():string {
  return base32Encode(crypto.getRandomValues(new Uint8Array(TOTP_SECRET_BYTES)));
}

/**
 * The URI an authenticator app scans. The secret is in it, so it belongs on a
 * screen once and nowhere else: never a log, never a row, never a chat.
 */
export function totpUri(secret:string,accountName:string,issuer="Origin Trophy"):string {
  const label=`${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const query=new URLSearchParams({secret,issuer,algorithm:"SHA1",
    digits:String(TOTP_DIGITS),period:String(TOTP_STEP_SECONDS)});
  return `otpauth://totp/${label}?${query.toString()}`;
}

async function codeForCounter(key:CryptoKey,counter:number):Promise<string> {
  const message=new Uint8Array(8);
  // Counters stay well inside 2^53, so the split into two 32-bit halves is exact.
  new DataView(message.buffer).setUint32(0,Math.floor(counter/0x1_0000_0000));
  new DataView(message.buffer).setUint32(4,counter>>>0);
  const mac=new Uint8Array(await crypto.subtle.sign("HMAC",key,message as BufferSource));
  const offset=mac[mac.length-1]&0x0f;
  const binary=((mac[offset]&0x7f)<<24)|(mac[offset+1]<<16)|(mac[offset+2]<<8)|mac[offset+3];
  return String(binary%10**TOTP_DIGITS).padStart(TOTP_DIGITS,"0");
}

/** The code for one moment. Exported so a test can produce a real one. */
export async function totpCode(secret:string,now:number):Promise<string|null> {
  const raw=base32Decode(secret);
  if(!raw)return null;
  const key=await crypto.subtle.importKey("raw",raw as BufferSource,
    {name:"HMAC",hash:"SHA-1"},false,["sign"]);
  return codeForCounter(key,Math.floor(now/1000/TOTP_STEP_SECONDS));
}

/**
 * Return the matching step for atomic replay prevention by the caller.
 *
 * Every accepted step is compared in constant time and the loop always runs to
 * the end, so neither the answer nor its timing says which step matched. Returns
 * null for a malformed secret or a malformed code rather than throwing: a
 * caller must not be able to tell a broken record from a wrong code.
 */
export async function matchingTotpStep(secret:string,code:string,now:number):Promise<number|null> {
  if(!Number.isSafeInteger(now)||now<0||typeof code!=="string"||!new RegExp(`^[0-9]{${TOTP_DIGITS}}$`).test(code.trim()))return null;
  const raw=base32Decode(secret);
  if(!raw||raw.length!==TOTP_SECRET_BYTES)return null;
  const presented=code.trim();
  let key:CryptoKey;
  try {
    key=await crypto.subtle.importKey("raw",raw as BufferSource,{name:"HMAC",hash:"SHA-1"},false,["sign"]);
  } catch { return null; }
  const step=Math.floor(now/1000/TOTP_STEP_SECONDS);
  let matched:number|null=null;
  for(let offset=-TOTP_WINDOW_STEPS;offset<=TOTP_WINDOW_STEPS;offset++) {
    const candidate=step+offset;
    if(candidate<0)continue;
    const expected=await codeForCounter(key,candidate);
    let difference=0;
    for(let i=0;i<TOTP_DIGITS;i++)difference|=expected.charCodeAt(i)^presented.charCodeAt(i);
    // Compare all candidates; choose the highest matching step.
    if(difference===0)matched=candidate;
  }
  return matched;
}

/** Stateless check; authentication must also consume the step atomically. */
export async function verifyTotp(secret:string,code:string,now:number):Promise<boolean> {
  return await matchingTotpStep(secret,code,now)!==null;
}

import { z } from "zod";
import nodeCrypto from "node:crypto";

// PBKDF2-HMAC-SHA256 is the only password KDF available in WebCrypto, which is
// the one crypto surface shared by the Cloudflare Workers runtime and the Node
// test runner. Argon2id or scrypt would be preferable and both are absent here
// without a WASM dependency, so the algorithm is stored per credential and
// verification dispatches on it.
//
// Adding 'argon2id' later therefore needs three things, not one: this module
// gains a second derivation path, existing rows upgrade through
// rehash-on-login, and a small schema migration must widen the
// account_credentials algorithm CHECK, which currently pins the single allowed
// value. That CHECK is deliberate defence in depth against a downgrade written
// straight to the database, and the migration is the accepted cost of keeping
// it. Existing rows are not rewritten by that migration.
//
// OWASP's current PBKDF2-HMAC-SHA256 guidance is 600k iterations, which costs
// roughly 140ms of CPU per hash in this runtime. That is affordable on a paid
// Workers plan and exceeds the free-tier CPU budget, so the count is
// configurable, with a floor low enough to stay defensible and high enough that
// a misconfiguration cannot silently weaken stored passwords.
//
// The derivation runs on `node:crypto`, not on WebCrypto. WebCrypto's PBKDF2 in
// the Workers runtime refuses a single call above 100k iterations outright
// ("NotSupportedError: Pbkdf2 failed: iteration counts above 100000 are not
// supported"), which is below even the floor below, so a `crypto.subtle`
// derivation threw on every sign-up and sign-in in the deployed application
// while passing in the Node test runner, which has no such cap.
//
// `node:crypto` is supported in Workers under `nodejs_compat` and applies no
// such cap, so the standard PBKDF2-HMAC-SHA256 runs at the configured count on
// both runtimes. Nothing bespoke is introduced: the derivation, the stored
// algorithm name and the work factor are the standard ones, and credentials
// written before this change verify unchanged.
export const PASSWORD_ALGORITHM="pbkdf2-sha256";
/**
 * The per-call iteration ceiling WebCrypto's PBKDF2 imposes in the Workers
 * runtime. Nothing here derives through WebCrypto any more; the number is kept
 * so the regression test can state the limit that made the switch necessary.
 */
export const WEBCRYPTO_MAX_ITERATIONS_PER_CALL=100_000;
export const DEFAULT_ITERATIONS=600_000;
export const MINIMUM_ITERATIONS=210_000;
const SALT_BYTES=16;
const DERIVED_BITS=256;

// Long enough to matter, bounded so a huge body cannot turn one request into a
// CPU exhaustion primitive. No composition rules: length beats character classes.
export const passwordSchema=z.string().min(12).max(200);
export const emailSchema=z.string().trim().toLowerCase().email().max(254)
  .refine(value=>!/[\r\n]/.test(value),"Invalid email");

export type StoredCredential={algorithm:string;iterations:number;salt:string;hash:string};

const encode=(value:string)=>new TextEncoder().encode(value.normalize("NFKC"));
const toBase64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes));
function fromBase64(value:string):Uint8Array {
  const binary=atob(value);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes;
}

/** Compares in time independent of where the first difference falls. */
export function timingSafeEqual(a:Uint8Array,b:Uint8Array):boolean {
  if(a.length!==b.length)return false;
  let difference=0;
  for(let i=0;i<a.length;i++)difference|=a[i]^b[i];
  return difference===0;
}

async function derive(password:string,salt:Uint8Array,iterations:number):Promise<Uint8Array> {
  if(!Number.isSafeInteger(iterations)||iterations<MINIMUM_ITERATIONS)throw new Error("Refusing to derive below the password iteration floor");
  // Called through the module object rather than a destructured binding so a
  // test can count derivations, which is how the timing-equalisation guarantees
  // are checked. The asynchronous form keeps the work off the event loop.
  return await new Promise<Uint8Array>((resolve,reject)=>{
    nodeCrypto.pbkdf2(encode(password),salt,iterations,DERIVED_BITS/8,"sha256",(error,derived)=>{
      if(error)reject(error); else resolve(new Uint8Array(derived));
    });
  });
}

export async function hashPassword(password:string,iterations=DEFAULT_ITERATIONS):Promise<StoredCredential> {
  passwordSchema.parse(password);
  const salt=crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash=await derive(password,salt,iterations);
  return {algorithm:PASSWORD_ALGORITHM,iterations,salt:toBase64(salt),hash:toBase64(hash)};
}

/**
 * Returns false for every failure, including an unknown algorithm or malformed
 * stored value. It never throws on bad stored data and never reports which part
 * failed, so a caller cannot turn it into an oracle.
 */
export async function verifyPassword(password:string,stored:StoredCredential):Promise<boolean> {
  try {
    if(stored.algorithm!==PASSWORD_ALGORITHM)return false;
    if(typeof password!=="string"||password.length===0||password.length>200)return false;
    const expected=fromBase64(stored.hash);
    const actual=await derive(password,fromBase64(stored.salt),stored.iterations);
    return timingSafeEqual(actual,expected);
  } catch { return false; }
}

export function needsRehash(stored:StoredCredential,iterations=DEFAULT_ITERATIONS):boolean {
  return stored.algorithm!==PASSWORD_ALGORITHM||stored.iterations<iterations;
}

/**
 * Burns comparable work when no credential exists, so that "unknown email" and
 * "wrong password" cost the same and sign-in does not leak account existence
 * through response time.
 */
export async function equalizeVerificationCost(iterations=DEFAULT_ITERATIONS):Promise<void> {
  await derive("timing-equalization-placeholder",new Uint8Array(SALT_BYTES),iterations);
}

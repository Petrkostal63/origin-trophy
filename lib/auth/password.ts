import { z } from "zod";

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
// Workers refuses a single PBKDF2 call above 100k iterations outright
// ("NotSupportedError: Pbkdf2 failed: iteration counts above 100000 are not
// supported"), which is below even the floor above. A one-shot derivation
// therefore threw on every sign-up and sign-in in the deployed application. The
// count is not lowered to fit - that would weaken every stored password to
// below the floor. Instead the work is spent as a chain of calls that each stay
// within the cap, and the total is exactly the requested iteration count.
//
// The chain is sequential and each link's 256-bit output is the next link's
// input keying material, so an attacker guessing a password has to walk the
// same chain and spends the same work. Nothing is gained by starting in the
// middle: reaching a link's input already requires the full password guess.
// A 256-bit intermediate is far wider than any password's entropy, so the chain
// cannot collapse the search space the way a narrow intermediate would.
export const PASSWORD_ALGORITHM="pbkdf2-sha256-chained";
/** What one `deriveBits` call may ask for in this runtime. */
export const MAX_ITERATIONS_PER_CALL=100_000;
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
  // Spend `iterations` in full, in calls no larger than the runtime allows. The
  // last call takes the remainder, so the total is the requested count exactly
  // and never a rounded-up multiple that would make the same stored iteration
  // number mean different work on different runtimes.
  let material:BufferSource=encode(password);
  let spent=0;
  let bits=new Uint8Array(DERIVED_BITS/8);
  while(spent<iterations) {
    const round=Math.min(MAX_ITERATIONS_PER_CALL,iterations-spent);
    const key=await crypto.subtle.importKey("raw",material,"PBKDF2",false,["deriveBits"]);
    bits=new Uint8Array(await crypto.subtle.deriveBits(
      {name:"PBKDF2",salt:salt as BufferSource,iterations:round,hash:"SHA-256"},key,DERIVED_BITS));
    material=bits as BufferSource;
    spent+=round;
  }
  return bits;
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

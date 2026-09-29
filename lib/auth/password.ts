import { z } from "zod";
import nodeCrypto from "node:crypto";

// scrypt (RFC 7914) through node:crypto, which the Cloudflare Workers runtime
// supports under nodejs_compat and which the Node test runner has natively. The
// algorithm is stored per credential and verification dispatches on it.
//
// Adding 'argon2id' later therefore needs three things, not one: this module
// gains a second derivation path, existing rows upgrade through
// rehash-on-login, and a small schema migration must widen the
// account_credentials algorithm CHECK, which currently pins the single allowed
// value. That CHECK is deliberate defence in depth against a downgrade written
// straight to the database, and the migration is the accepted cost of keeping
// it. Existing rows are not rewritten by that migration.
//
// PBKDF2 was the original choice because WebCrypto offers nothing else, but the
// deployed runtime refuses a single PBKDF2 call above 100k iterations
// ("NotSupportedError: Pbkdf2 failed: iteration counts above 100000 are not
// supported"), and that is below the floor this codebase requires, so every
// sign-up and sign-in threw. It is not a WebCrypto detail: node:crypto's pbkdf2
// and pbkdf2Sync hit the same cap, confirmed on the edge with an isolated Worker
// that called each primitive and nothing else. Lowering the count to fit would
// have put every stored password below the floor, so the algorithm changed.
//
// scrypt is the answer rather than a workaround for that: it is a standard,
// memory-hard password KDF, better suited to passwords than PBKDF2 because the
// memory cost denies an attacker the cheap parallelism GPUs and ASICs give them
// against PBKDF2. The same probe confirmed it runs on Workers at every rung of
// the OWASP ladder, up to N=2^17 (128 MiB).
//
// The parameters are OWASP's minimum-equivalent configuration at the smallest
// memory footprint: N=2^14, r=8, p=5, which is 16 MiB per derivation. A Worker
// isolate has 128 MiB for everything, so this is the rung that leaves room for
// concurrent sign-ins; the stronger-looking rungs buy their memory from the same
// budget and would make a handful of concurrent requests the limit. OWASP lists
// this configuration as equivalent in strength to N=2^17, r=8, p=1.
//
// The name carries a version because r, p and the output length are pinned by it
// rather than stored. Changing any of them is a new version and a new name, so a
// credential can never be replayed under parameters it was not written with. A
// row under any other name is refused at verification rather than reinterpreted,
// which is what the algorithm CHECK in the schema backs up: defence in depth
// against a downgrade written straight to the database.
export const PASSWORD_ALGORITHM="scrypt-v1";
/** Pinned by v1. Changing either is a new version, never a silent reparameterisation. */
export const SCRYPT_BLOCK_SIZE=8;
export const SCRYPT_PARALLELISM=5;
/**
 * The cost parameter, stored per credential in the `iterations` column: scrypt's
 * N. It keeps that column and these names because it is the same thing the
 * column always held, the knob that says how much work one derivation costs.
 *
 * The floor is OWASP's minimum for this configuration. The ceiling exists so a
 * stored or mistyped value cannot turn one request into an outage: scrypt's cost
 * is linear in N for both memory and time, so an unbounded N read from a row is
 * a resource-exhaustion primitive. Both bounds are enforced here and again as a
 * CHECK in the schema, so neither a bug in this module nor a write that bypasses
 * it can leave an unusable or dangerous row behind.
 *
 * The ceiling is the runtime's, not a round number. scrypt's working set is
 * 128 * N * r bytes; a Worker isolate has 128 MiB for everything it does and
 * serves concurrent requests from that one budget, so a derivation that reached
 * for even a large fraction of it would take the isolate down under a handful of
 * simultaneous sign-ins. An earlier ceiling of N=2^20 was 1 GiB at r=8 - it
 * could never have run, which made it no guard at all: a mistyped row would have
 * passed the CHECK and then failed inside the runtime.
 *
 * So the ceiling is the working set v1 actually deploys with, 16 MiB, and the
 * floor is the same number. v1's cost is not a range: r, p and the output length
 * are already pinned by the version, and N is pinned with them. Spending more
 * memory per derivation is a real choice with a real cost in concurrency, and it
 * belongs in a v2 with its own measurement, not in a value read from a row.
 */
export const DEFAULT_ITERATIONS=16_384;
export const MINIMUM_ITERATIONS=16_384;
/** One derivation's share of the isolate. The ceiling below is whatever N fits it. */
export const MAXIMUM_WORKING_SET_BYTES=16*1024*1024;
/** scrypt's working set for a cost, which is what the ceiling is really about. */
export const workingSetBytes=(cost:number)=>128*cost*SCRYPT_BLOCK_SIZE;
export const MAXIMUM_ITERATIONS=MAXIMUM_WORKING_SET_BYTES/(128*SCRYPT_BLOCK_SIZE);
/**
 * The per-call iteration ceiling WebCrypto PBKDF2 imposes in the Workers
 * runtime. Nothing derives through it any more; the number is kept so the
 * regression test can state the limit that made the change necessary.
 */
export const WEBCRYPTO_MAX_ITERATIONS_PER_CALL=100_000;
const SALT_BYTES=16;
const DERIVED_BYTES=32;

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

/**
 * Refuses a cost this module will not spend, before spending any of it - before
 * `nodeCrypto.scrypt` is called at all, so a dangerous value never reaches the
 * runtime to be refused there or, worse, attempted.
 *
 * The floor keeps a misconfiguration from silently weakening stored passwords;
 * the ceiling keeps a stored or mistyped N from making one request an outage;
 * and scrypt itself requires N to be a power of two, so a value that is not one
 * is rejected here rather than becoming an opaque provider error.
 */
export function refuseCostOutsidePolicy(cost:number):void {
  if(!Number.isSafeInteger(cost)||cost<MINIMUM_ITERATIONS)
    throw new Error("Refusing to derive below the password cost floor");
  // A value that is not a power of two is not a scrypt cost at all, so it is
  // named for what it is rather than reported as out of range. `log2` rather
  // than a bitwise test because JavaScript's bitwise operators truncate to 32
  // bits, and a cost read from a row can be larger than that.
  if(!Number.isInteger(Math.log2(cost)))
    throw new Error("Refusing to derive with a cost that is not a power of two");
  if(cost>MAXIMUM_ITERATIONS||workingSetBytes(cost)>MAXIMUM_WORKING_SET_BYTES)
    throw new Error("Refusing to derive above the password cost ceiling");
}

async function derive(password:string,salt:Uint8Array,cost:number):Promise<Uint8Array> {
  refuseCostOutsidePolicy(cost);
  // scrypt's working set is 128 * N * r bytes, plus a little for p. `maxmem` is
  // stated rather than left to the default so the ceiling above is what bounds
  // the memory, not a library default that could change under us. It is called
  // through the module object rather than a destructured binding so a test can
  // count derivations, which is how the timing-equalisation guarantees are
  // checked.
  const maxmem=workingSetBytes(cost)+128*SCRYPT_BLOCK_SIZE*SCRYPT_PARALLELISM+1024*1024;
  return await new Promise<Uint8Array>((resolve,reject)=>{
    nodeCrypto.scrypt(encode(password),salt,DERIVED_BYTES,
      {N:cost,r:SCRYPT_BLOCK_SIZE,p:SCRYPT_PARALLELISM,maxmem},
      (error,derived)=>{ if(error)reject(error); else resolve(new Uint8Array(derived)); });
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

/**
 * Provider-neutral envelope encryption for material that must survive a crash
 * but must never sit in the database as plaintext.
 *
 * The reset outbox needs the raw reset link so a retry can send the SAME link
 * rather than mint a second one, which is the whole reason the outbox exists.
 * Storing that link in the clear would undo the hash-only token rule, so it is
 * sealed here instead. The envelope records its version and key id so a future
 * key rotation can decrypt old rows while writing new ones under a new key.
 *
 * The key is injected at runtime and never committed. Production key material
 * and provider wiring belong to P0.4; tests construct an explicit test key.
 */
export type SealedEnvelope={version:string;keyId:string;nonce:string;ciphertext:string};

export interface SecretProtector {
  readonly keyId:string;
  readonly version:string;
  /** `context` is bound as additional authenticated data, not encrypted. */
  seal(plaintext:string,context:string):Promise<SealedEnvelope>;
  open(envelope:SealedEnvelope,context:string):Promise<string|null>;
}

export const ENVELOPE_VERSION="v1-aes-256-gcm";
const NONCE_BYTES=12;

const toBase64=(bytes:Uint8Array)=> {
  let binary="";
  for(let offset=0;offset<bytes.length;offset+=32768)
    binary+=String.fromCharCode(...bytes.subarray(offset,offset+32768));
  return btoa(binary);
};
function fromBase64(value:string):Uint8Array {
  const binary=atob(value);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes;
}

export class AesGcmSecretProtector implements SecretProtector {
  readonly keyId:string;
  readonly version=ENVELOPE_VERSION;
  private readonly key:CryptoKey;
  private constructor(keyId:string,key:CryptoKey) {this.keyId=keyId;this.key=key;}

  /** `rawKey` must be 32 bytes of runtime-injected key material. */
  static async fromRawKey(keyId:string,rawKey:Uint8Array):Promise<AesGcmSecretProtector> {
    if(!/^[A-Za-z0-9_.:-]{1,64}$/.test(keyId))throw new Error("Invalid encryption key id");
    if(rawKey.length!==32)throw new Error("AES-256-GCM requires a 32-byte key");
    const key=await crypto.subtle.importKey("raw",rawKey as BufferSource,"AES-GCM",false,["encrypt","decrypt"]);
    return new AesGcmSecretProtector(keyId,key);
  }

  static async fromBase64Key(keyId:string,base64Key:string):Promise<AesGcmSecretProtector> {
    return AesGcmSecretProtector.fromRawKey(keyId,fromBase64(base64Key));
  }

  async seal(plaintext:string,context:string):Promise<SealedEnvelope> {
    const nonce=crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
    const ciphertext=await crypto.subtle.encrypt(
      {name:"AES-GCM",iv:nonce as BufferSource,additionalData:new TextEncoder().encode(context)},
      this.key,new TextEncoder().encode(plaintext));
    return {version:this.version,keyId:this.keyId,nonce:toBase64(nonce),ciphertext:toBase64(new Uint8Array(ciphertext))};
  }

  /**
   * Returns null rather than throwing on any failure - wrong key, wrong
   * version, tampered ciphertext or a context that does not match the one it
   * was sealed under - so a corrupt row cannot crash a delivery worker into a
   * retry loop.
   */
  async open(envelope:SealedEnvelope,context:string):Promise<string|null> {
    try {
      if(envelope.version!==this.version||envelope.keyId!==this.keyId)return null;
      const plaintext=await crypto.subtle.decrypt(
        {name:"AES-GCM",iv:fromBase64(envelope.nonce) as BufferSource,additionalData:new TextEncoder().encode(context)},
        this.key,fromBase64(envelope.ciphertext) as BufferSource);
      return new TextDecoder().decode(plaintext);
    } catch { return null; }
  }
}

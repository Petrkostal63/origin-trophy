import { MailDeliveryError } from "./delivery.ts";
import { z } from "zod";
import type { Database } from "../preseason/repository.ts";
import type { SecretProtector, SealedEnvelope } from "../auth/secret-protector.ts";

/** Resend retains keys for 24h; stop 5 minutes early rather than duplicate. */
export const MAX_PROVIDER_REPLAY_AGE_MS=23*60*60*1000+55*60*1000;
export type RendererVersion="v1"|"current";
export type ProviderRequest={body:string;templateVersion:string};
export class MailRequestError extends Error {
  readonly code:"configuration"|"rejected"|"unknown";
  constructor(code:MailRequestError["code"]) {super("Mail request: "+code);this.code=code;}
}
export interface MailRequestStore {
  resolve(key:string,purpose:string,email:string,
    build:(version:RendererVersion)=>ProviderRequest):Promise<ProviderRequest>;
}
const payloadSchema=z.object({
  body:z.string().min(1).max(180_000),
  templateVersion:z.string().regex(/^[a-z_]+\.v[1-9][0-9]*$/),
}).strict();
type Row={createdAt:number;purpose:string;rendererVersion:RendererVersion;version:string|null;keyId:string|null;
  nonce:string|null;ciphertext:string|null};
const context=(key:string)=>"mail-provider-request.v1:"+key;

/**
 * Seal before network I/O, commit once, reread the winner. Concurrent workers
 * may render candidates, but only the canonical persisted request is sent.
 * No recipient/token/password or API key is stored outside ciphertext here.
 */
export class SqlMailRequestStore implements MailRequestStore {
  private readonly db:Database;
  private readonly protector:SecretProtector;
  private readonly clock:()=>number;
  constructor(db:Database,protector:SecretProtector,clock:()=>number=Date.now) {
    this.db=db;this.protector=protector;this.clock=clock;
  }
  private read(key:string):Promise<Row|null> {
    return this.db.prepare(`SELECT created_at AS createdAt,purpose,renderer_version AS rendererVersion,
      envelope_version AS version,envelope_key_id AS keyId,envelope_nonce AS nonce,
      envelope_ciphertext AS ciphertext FROM mail_provider_requests WHERE delivery_key=?`)
      .bind(key).first<Row>();
  }
  private checkAge(row:Row):void {
    const age=this.clock()-row.createdAt;
    if(!Number.isSafeInteger(age)||age<0)throw new MailRequestError("configuration");
    if(age>=MAX_PROVIDER_REPLAY_AGE_MS)throw new MailRequestError("rejected");
  }
  private async opened(row:Row,key:string,purpose:string,email:string):Promise<ProviderRequest> {
    this.checkAge(row);
    if(row.purpose!==purpose||!row.version||!row.keyId||!row.nonce||!row.ciphertext)
      throw new MailRequestError("configuration");
    const plain=await this.protector.open(
      {version:row.version,keyId:row.keyId,nonce:row.nonce,ciphertext:row.ciphertext},context(key));
    let parsed;
    try {parsed=payloadSchema.safeParse(JSON.parse(plain??"null"));} catch {throw new MailRequestError("configuration");}
    if(!parsed.success)throw new MailRequestError("configuration");
    // A caller cannot reuse another account/purpose's key to send its message.
    let body;
    try {body=JSON.parse(parsed.data.body) as {to?:unknown};} catch {throw new MailRequestError("configuration");}
    if(!Array.isArray(body.to)||body.to.length!==1||body.to[0]!==email
      ||!parsed.data.templateVersion.startsWith(purpose+"."))
      throw new MailRequestError("rejected");
    return parsed.data;
  }
  async resolve(key:string,purpose:string,email:string,
    build:(version:RendererVersion)=>ProviderRequest):Promise<ProviderRequest> {
    try {
      if(!/^[A-Za-z0-9:_-]{8,128}$/.test(key)||!/^[a-z_]+$/.test(purpose))
        throw new MailRequestError("rejected");
      const existing=await this.read(key);
      if(existing)this.checkAge(existing);
      if(existing?.ciphertext)return await this.opened(existing,key,purpose,email);
      if(existing&&existing.purpose!==purpose)throw new MailRequestError("rejected");
      const renderer=existing?.rendererVersion??"current";
      if(renderer!=="v1"&&renderer!=="current")throw new MailRequestError("configuration");
      const request=payloadSchema.safeParse(build(renderer));
      if(!request.success||!request.data.templateVersion.startsWith(purpose+"."))throw new MailRequestError("rejected");
      const sealed:SealedEnvelope=await this.protector.seal(JSON.stringify(request.data),context(key));
      if(existing) {
        await this.db.prepare(`UPDATE mail_provider_requests SET envelope_version=?,envelope_key_id=?,
          envelope_nonce=?,envelope_ciphertext=? WHERE delivery_key=? AND purpose=?
          AND renderer_version=? AND envelope_ciphertext IS NULL`)
          .bind(sealed.version,sealed.keyId,sealed.nonce,sealed.ciphertext,key,purpose,renderer).all();
      } else {
        await this.db.prepare(`INSERT INTO mail_provider_requests
          (delivery_key,purpose,renderer_version,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,created_at)
          VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(delivery_key) DO NOTHING`)
          .bind(key,purpose,renderer,sealed.version,sealed.keyId,sealed.nonce,sealed.ciphertext,this.clock()).all();
      }
      const winner=await this.read(key);
      if(!winner)throw new MailRequestError("unknown");
      return await this.opened(winner,key,purpose,email);
    } catch(error) {
      if(error instanceof MailRequestError||error instanceof MailDeliveryError)throw error;
      // Database/encryption details may contain values; never expose them.
      throw new MailRequestError("unknown");
    }
  }
}

import { z } from "zod";
import type { Database, Statement } from "../preseason/repository.ts";
import { timingSafeEqual } from "./password.ts";

export const EMAIL_VERIFICATION_LIFETIME_MS=24*60*60*1000;
export const PASSWORD_RESET_LIFETIME_MS=60*60*1000;
/**
 * A work-email claim token. The same 24 hours as generic verification: it is the
 * same kind of "go and read your inbox" round trip, and it is not a
 * credential-recovery secret, so it does not need the reset token's short fuse.
 */
export const WORK_EMAIL_VERIFICATION_LIFETIME_MS=24*60*60*1000;
const SECRET_BYTES=32;
const identifier=z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);

/**
 * 'work_email_verification' proves control of a mailbox on a claimed company
 * domain, which is what confers Business standing. It is a separate purpose from
 * 'email_verification', which only proves the person controls the address they
 * signed up with and may well be a personal mailbox. The purpose is matched on
 * every consumption, so neither can be replayed as the other.
 */
export type TokenPurpose="email_verification"|"password_reset"|"work_email_verification";
export type IssuedToken={token:string;tokenId:string;expiresAt:number};
export type PreparedToken={
  tokenId:string;secret:string;token:string;tokenHash:string;
  accountId:string;purpose:TokenPurpose;requestId:string|null;createdAt:number;expiresAt:number;
};

const base64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function sha256(value:string):Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))));
}

/** Never throws on anything a browser can send; a malformed token is simply not a token. */
export function parseToken(value:unknown):{id:string;secret:string}|null {
  if(typeof value!=="string")return null;
  const separator=value.indexOf(".");
  if(separator<=0||separator===value.length-1)return null;
  const id=value.slice(0,separator),secret=value.slice(separator+1);
  if(!identifier.safeParse(id).success||!identifier.safeParse(secret).success)return null;
  return {id,secret};
}

/**
 * The single invariant every consumption shares: the token is open and unexpired
 * AND its account is still enabled. Both halves belong in one guard, because
 * checking the account before the transaction leaves a window in which it is
 * disabled after the check and the operation still commits. Evaluated inside the
 * caller's transaction on every dependent statement, so either all of them apply
 * or none do.
 */
export const CONSUMABLE_GUARD=`EXISTS (SELECT 1 FROM auth_tokens t
  JOIN accounts a ON a.id=t.account_id
  WHERE t.id=? AND t.account_id=? AND t.purpose=? AND t.consumed_at IS NULL AND t.expires_at>?
    AND a.disabled_at IS NULL)`;

export class AuthTokenService {
  private readonly db:Database;
  constructor(db:Database){this.db=db;}

  /** Returns the secret exactly once; only its digest is persisted. */
  async issue(accountId:string,purpose:TokenPurpose,now:number,lifetimeMs:number,requestId?:string):Promise<IssuedToken> {
    identifier.parse(accountId);
    if(requestId!==undefined)identifier.parse(requestId);
    if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(lifetimeMs)||lifetimeMs<=0)throw new Error("Invalid token window");
    const tokenId=base64url(crypto.getRandomValues(new Uint8Array(16)));
    const secret=base64url(crypto.getRandomValues(new Uint8Array(SECRET_BYTES)));
    const expiresAt=now+lifetimeMs;
    await this.db.prepare(`INSERT INTO auth_tokens(id,token_hash,account_id,purpose,request_id,created_at,expires_at)
      VALUES (?,?,?,?,?,?,?)`).bind(tokenId,await sha256(secret),accountId,purpose,requestId??null,now,expiresAt).all();
    return {token:`${tokenId}.${secret}`,tokenId,expiresAt};
  }

  /** True once a queued request has already produced a token. */
  async wasRequestFulfilled(requestId:string):Promise<boolean> {
    identifier.parse(requestId);
    return Boolean(await this.db.prepare("SELECT 1 AS found FROM auth_tokens WHERE request_id=?").bind(requestId).first());
  }

  /**
   * Builds a token in memory without persisting it, so the caller can seal the
   * raw secret and write the token, its audit event and its outbox row in one
   * transaction. The raw secret exists only here and in the sealed envelope; it
   * is never handed to the INSERT.
   */
  async prepare(accountId:string,purpose:TokenPurpose,now:number,lifetimeMs:number,requestId?:string):Promise<PreparedToken> {
    identifier.parse(accountId);
    if(requestId!==undefined)identifier.parse(requestId);
    if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(lifetimeMs)||lifetimeMs<=0)throw new Error("Invalid token window");
    const tokenId=base64url(crypto.getRandomValues(new Uint8Array(16)));
    const secret=base64url(crypto.getRandomValues(new Uint8Array(SECRET_BYTES)));
    return {tokenId,secret,token:`${tokenId}.${secret}`,tokenHash:await sha256(secret),
      accountId,purpose,requestId:requestId??null,createdAt:now,expiresAt:now+lifetimeMs};
  }

  /**
   * The INSERT for a prepared token, conditional on the owning account still
   * being enabled, evaluated inside the caller's transaction. The account SELECT
   * that chose this account happened earlier and cannot be trusted by the time
   * the batch runs: an account disabled in that window would otherwise still get
   * a token issued and a reset mail sent.
   *
   * RETURNING lets the caller see whether the row actually landed, and every
   * dependent write in the batch keys off that same fact.
   */
  /**
   * `andWhere` lets a caller add its own condition to the same atomic insert.
   * A caller whose token is only meaningful for a particular piece of its own
   * state - the Business work-email claim is only meaningful for the claim
   * generation it was requested for - would otherwise have to either duplicate
   * this security-critical insert or let the token land and clean up afterwards.
   * Neither is acceptable, so the condition rides along here instead.
   */
  insertStatement(prepared:PreparedToken,
    options:{requireUnverifiedAccount?:boolean;andWhere?:{clause:string;bindings:unknown[]}}={}):Statement {
    // Verification additionally requires the account to be still unverified, so
    // an account verified between the queue accepting the request and the worker
    // running it produces no second credential.
    const extra=options.requireUnverifiedAccount?" AND email_verified_at IS NULL":"";
    const extraWhere=options.andWhere?` AND ${options.andWhere.clause}`:"";
    return this.db.prepare(`INSERT INTO auth_tokens(id,token_hash,account_id,purpose,request_id,created_at,expires_at)
      SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL${extra})${extraWhere}
      RETURNING id`).bind(prepared.tokenId,prepared.tokenHash,prepared.accountId,prepared.purpose,
      prepared.requestId,prepared.createdAt,prepared.expiresAt,prepared.accountId,
      ...(options.andWhere?.bindings??[]));
  }

  /** Guard for dependent writes: true only once the guarded token row exists. */
  static readonly TOKEN_PERSISTED_GUARD=`EXISTS (SELECT 1 FROM auth_tokens WHERE id=? AND request_id=?)`;

  /** Fresh, unguessable id for one queued request. Never derived from the address. */
  newRequestId():string { return base64url(crypto.getRandomValues(new Uint8Array(16))); }

  /**
   * Checks the presented secret without changing anything, so a wrong secret
   * cannot burn a valid token. Returns null for malformed, unknown, expired,
   * already-consumed and wrong-purpose alike, with no detail about which.
   */
  async inspect(token:unknown,purpose:TokenPurpose,now:number):Promise<{tokenId:string;accountId:string}|null> {
    const parsed=parseToken(token);
    if(!parsed)return null;
    const row=await this.db.prepare(`SELECT token_hash AS tokenHash,account_id AS accountId,purpose,expires_at AS expiresAt,
      consumed_at AS consumedAt FROM auth_tokens WHERE id=?`).bind(parsed.id)
      .first<{tokenHash:string;accountId:string;purpose:string;expiresAt:number;consumedAt:number|null}>();
    const presented=await sha256(parsed.secret);
    const encoder=new TextEncoder();
    const matches=Boolean(row)&&timingSafeEqual(encoder.encode(presented),encoder.encode(row!.tokenHash));
    if(!row||!matches||row.purpose!==purpose||row.consumedAt!==null||row.expiresAt<=now)return null;
    return {tokenId:parsed.id,accountId:row.accountId};
  }

  /**
   * Runs `dependents` and the consumption as one transaction. Every dependent
   * statement must carry CONSUMABLE_GUARD with the same bindings, so if the
   * token was consumed concurrently the whole batch degrades to a no-op and this
   * returns false. Consumption is last: once consumed_at is set the guard is
   * false, so nothing after it in the batch may assume the token is still open.
   */
  async consumeWith(tokenId:string,accountId:string,purpose:TokenPurpose,now:number,dependents:Statement[]):Promise<boolean> {
    identifier.parse(tokenId);identifier.parse(accountId);
    const results=await this.db.batch<{id:string}>([
      ...dependents,
      // Carries the same account-enabled condition as CONSUMABLE_GUARD, so the
      // consumption cannot succeed under an invariant the dependents were denied.
      this.db.prepare(`UPDATE auth_tokens SET consumed_at=?
        WHERE id=? AND account_id=? AND purpose=? AND consumed_at IS NULL AND expires_at>?
          AND EXISTS (SELECT 1 FROM accounts a WHERE a.id=auth_tokens.account_id AND a.disabled_at IS NULL)
        RETURNING id`)
        .bind(now,tokenId,accountId,purpose,now),
    ]);
    return (results.at(-1)?.results.length??0)===1;
  }


  /** Guard bindings, in the order CONSUMABLE_GUARD expects them. */
  guardBindings(tokenId:string,accountId:string,purpose:TokenPurpose,now:number):unknown[] {
    return [tokenId,accountId,purpose,now];
  }

  /** Invalidates outstanding tokens of one purpose, e.g. after a successful reset. */
  async revokeOutstanding(accountId:string,purpose:TokenPurpose,now:number):Promise<void> {
    identifier.parse(accountId);
    await this.db.prepare("UPDATE auth_tokens SET consumed_at=? WHERE account_id=? AND purpose=? AND consumed_at IS NULL")
      .bind(now,accountId,purpose).all();
  }
}

import { z } from "zod";
import type { Database, Statement } from "../preseason/repository.ts";
import { emailSchema } from "../auth/password.ts";
import { normalizeCompanyDomain } from "../preseason/authorization.ts";
import {
  AuthTokenService, CONSUMABLE_GUARD, WORK_EMAIL_VERIFICATION_LIFETIME_MS,
} from "../auth/tokens.ts";
import type { SecretProtector } from "../auth/secret-protector.ts";

/**
 * The resumable Business application, and the work-email claim that proves the
 * applicant actually belongs to the company they are claiming.
 *
 * Two facts are kept apart on purpose, by founder decision. The account email is
 * the login identity and may be a personal mailbox; it is proved by the generic
 * P0.2 verification. Business standing comes from a SEPARATE work email on the
 * claimed company domain, proved by its own single-use token. Neither one is
 * allowed to stand in for the other: `accounts.email_verified_at` never confers
 * company standing, and this flow never writes it.
 *
 * Nothing here creates a company. `companies`, `participants`, `memberships` and
 * `applications` are the record of a real claimed business and the public board
 * reads from them; a half-typed form must not appear there. The draft
 * materialises into those tables in a later slice, once it is complete and
 * proved.
 */

/** Per-field validation, applied when a field is saved rather than at the end. */
const trimmed=(min:number,max:number)=>z.string().trim().min(min).max(max);
const websiteSchema=z.string().trim().max(200).refine(value=>{
  try {
    const url=new URL(value);
    return (url.protocol==="https:"||url.protocol==="http:")&&url.hostname.includes(".");
  } catch { return false; }
},"Website must be a full http(s) address");

export const businessDraftFieldSchemas={
  legalName:trimmed(2,200), displayName:trimmed(2,120),
  // The accepted normaliser stays the single authority on what a company domain
  // is, but it signals a bad one by throwing, and a throw inside a zod transform
  // escapes safeParse. Left as it was, a typo in the domain field would surface
  // as an unhandled error - a 500 - instead of the field-level refusal every
  // other field gets. Catching it here turns it back into a validation issue
  // without duplicating the rule.
  domain:z.string().transform((value,ctx)=>{
    try { return normalizeCompanyDomain(value); }
    catch {
      ctx.addIssue({code:z.ZodIssueCode.custom,message:"Invalid company domain"});
      return z.NEVER;
    }
  }),
  workEmail:emailSchema,
  country:z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
  sector:trimmed(2,80), website:websiteSchema, summary:z.string().trim().max(1200),
} as const;

export type BusinessDraftField=keyof typeof businessDraftFieldSchemas;
export const BUSINESS_DRAFT_FIELDS=Object.keys(businessDraftFieldSchemas) as BusinessDraftField[];

/** The fields a complete application needs before it can ever be submitted. */
export const REQUIRED_BUSINESS_DRAFT_FIELDS:BusinessDraftField[]=
  ["legalName","displayName","domain","workEmail","country","sector"];

export type WorkEmailState="unverified"|"pending"|"verified"|"manual_review";

export type BusinessDraft={
  id:string; accountId:string;
  legalName:string|null; displayName:string|null; domain:string|null; workEmail:string|null;
  country:string|null; sector:string|null; website:string|null; summary:string|null;
  attestedAt:number|null; attestationVersion:string|null;
  workEmailState:WorkEmailState; workEmailVerifiedAt:number|null; manualReviewReason:string|null;
  revision:number; createdAt:number; updatedAt:number;
};

/** What the client needs to render the flow without re-deriving the rules. */
export type BusinessDraftView=BusinessDraft&{
  missingFields:BusinessDraftField[];
  readyToSubmit:boolean;
};

export type SaveDraftResult=
  |{status:"saved";draft:BusinessDraftView}
  |{status:"rejected";reason:"invalid_field";field:string}
  |{status:"rejected";reason:"revision_conflict"|"invalid_request"|"account_unavailable"};

export type WorkEmailVerificationRequestIntent={
  kind:"work_email_verification_request";requestId:string;accountId:string;draftId:string;requestedAt:number};

export interface WorkEmailVerificationScheduler {
  schedule(intent:WorkEmailVerificationRequestIntent):Promise<void>;
}

/** Same bound, and the same reasoning, as the P0.2 queued request streams. */
export const MAX_WORK_EMAIL_REQUEST_AGE_MS=15*60*1000;

export const ATTESTATION_VERSION="business-representative-attestation-2026-09";

type SealedClaim={token:string;email:string;expiresAt:number};

function readSealedClaim(plaintext:string):SealedClaim|null {
  try {
    const value=JSON.parse(plaintext) as Partial<SealedClaim>;
    if(typeof value?.token!=="string"||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value.token))return null;
    if(typeof value.email!=="string"||!value.email.includes("@")||value.email.length>254)return null;
    if(typeof value.expiresAt!=="number"||!Number.isSafeInteger(value.expiresAt)||value.expiresAt<=0)return null;
    return {token:value.token,email:value.email,expiresAt:value.expiresAt};
  } catch { return null; }
}

const DRAFT_COLUMNS=`id,account_id AS accountId,legal_name AS legalName,display_name AS displayName,
  domain,work_email AS workEmail,country,sector,website,summary,
  attested_at AS attestedAt,attestation_version AS attestationVersion,
  work_email_state AS workEmailState,work_email_verified_at AS workEmailVerifiedAt,
  manual_review_reason AS manualReviewReason,revision,created_at AS createdAt,updated_at AS updatedAt`;

/** Which required fields are still empty. Drives the UI and the submit gate. */
export function missingBusinessDraftFields(draft:BusinessDraft):BusinessDraftField[] {
  return REQUIRED_BUSINESS_DRAFT_FIELDS.filter(field=>{
    const value=draft[field];
    return value===null||value==="";
  });
}

export function viewOf(draft:BusinessDraft):BusinessDraftView {
  const missingFields=missingBusinessDraftFields(draft);
  return {...draft,missingFields,
    readyToSubmit:missingFields.length===0&&draft.attestedAt!==null&&draft.workEmailState==="verified"};
}

export class BusinessOnboardingService {
  private readonly db:Database;
  private readonly tokens:AuthTokenService;
  constructor(db:Database) {this.db=db;this.tokens=new AuthTokenService(db);}

  async read(accountId:string):Promise<BusinessDraftView|null> {
    const row=await this.db.prepare(`SELECT ${DRAFT_COLUMNS} FROM business_application_drafts WHERE account_id=?`)
      .bind(accountId).first<BusinessDraft>();
    return row?viewOf(row):null;
  }

  /**
   * Creates the draft on first save and updates it afterwards, so "start" and
   * "resume" are the same call and a person who closes the browser mid-form
   * comes back to exactly what they left.
   *
   * `expectedRevision` is optimistic concurrency, matching the accepted
   * application workflow: two tabs cannot silently overwrite each other, and the
   * second one is told to reload rather than winning by being later.
   *
   * Changing the work address or the domain resets the claim to unverified and
   * closes any outstanding token in the SAME transaction. Otherwise a person
   * could get a token for an address they control, switch the draft to a
   * different company's domain, and present the old proof for the new claim.
   */
  async save(accountId:string,patch:unknown,expectedRevision:number|null,now:number):Promise<SaveDraftResult> {
    if(typeof patch!=="object"||patch===null||Array.isArray(patch))
      return {status:"rejected",reason:"invalid_request"};
    const entries=Object.entries(patch as Record<string,unknown>);
    if(entries.length===0||entries.length>BUSINESS_DRAFT_FIELDS.length+1)
      return {status:"rejected",reason:"invalid_request"};

    const values=new Map<BusinessDraftField,string>();
    let attest=false;
    for(const [key,raw] of entries) {
      if(key==="attested") {
        if(typeof raw!=="boolean")return {status:"rejected",reason:"invalid_field",field:"attested"};
        attest=raw;
        continue;
      }
      if(!Object.hasOwn(businessDraftFieldSchemas,key))
        return {status:"rejected",reason:"invalid_field",field:key};
      const field=key as BusinessDraftField;
      if(typeof raw!=="string")return {status:"rejected",reason:"invalid_field",field};
      // An empty string clears an optional field rather than storing "".
      if(raw.trim()===""&&!REQUIRED_BUSINESS_DRAFT_FIELDS.includes(field)) {
        values.set(field,"");
        continue;
      }
      const parsed=businessDraftFieldSchemas[field].safeParse(raw);
      if(!parsed.success)return {status:"rejected",reason:"invalid_field",field};
      values.set(field,parsed.data);
    }

    // The work address must be ON the claimed domain. The domain is re-derived
    // from the address rather than trusted alongside it, so the pair cannot be
    // submitted inconsistently even though a CHECK also refuses that in storage.
    const existing=await this.db.prepare(`SELECT ${DRAFT_COLUMNS} FROM business_application_drafts WHERE account_id=?`)
      .bind(accountId).first<BusinessDraft>();
    if(existing&&expectedRevision!==null&&existing.revision!==expectedRevision)
      return {status:"rejected",reason:"revision_conflict"};
    const domain=values.get("domain")??existing?.domain??null;
    const workEmail=values.get("workEmail")??existing?.workEmail??null;
    if(workEmail!==null&&workEmail!=="") {
      const mailboxDomain=workEmail.split("@").at(-1)?.toLowerCase()??"";
      if(domain===null||domain===""||mailboxDomain!==domain)
        return {status:"rejected",reason:"invalid_field",field:"workEmail"};
    }

    // Any change to the claimed identity invalidates the proof of it.
    const claimChanged=(values.has("domain")&&values.get("domain")!==existing?.domain)
      ||(values.has("workEmail")&&values.get("workEmail")!==existing?.workEmail);

    if(!existing) {
      const id=crypto.randomUUID();
      const inserted=await this.db.prepare(`INSERT INTO business_application_drafts(id,account_id,
        legal_name,display_name,domain,work_email,country,sector,website,summary,
        attested_at,attestation_version,work_email_state,revision,created_at,updated_at)
        SELECT ?,?,?,?,?,?,?,?,?,?,?,?,'unverified',1,?,?
        WHERE EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL)
        RETURNING id`)
        .bind(id,accountId,values.get("legalName")??null,values.get("displayName")??null,
          domain,workEmail,values.get("country")??null,values.get("sector")??null,
          values.get("website")??null,values.get("summary")??null,
          attest?now:null,attest?ATTESTATION_VERSION:null,now,now,accountId)
        .first<{id:string}>();
      if(!inserted)return {status:"rejected",reason:"account_unavailable"};
      await this.audit(`business-draft-created:${id}`,accountId,"business.draft_created",id,{},now);
      const draft=await this.read(accountId);
      return draft?{status:"saved",draft}:{status:"rejected",reason:"account_unavailable"};
    }

    const assignments:string[]=[]; const bindings:unknown[]=[];
    for(const [field,value] of values) {
      const column={legalName:"legal_name",displayName:"display_name",domain:"domain",workEmail:"work_email",
        country:"country",sector:"sector",website:"website",summary:"summary"}[field];
      assignments.push(`${column}=?`);
      bindings.push(value===""?null:value);
    }
    if(attest) { assignments.push("attested_at=?","attestation_version=?"); bindings.push(now,ATTESTATION_VERSION); }
    if(claimChanged) {
      // Resetting to 'unverified' also clears the manual-review request: the
      // reviewer was asked about a different company than the one now claimed.
      assignments.push("work_email_state='unverified'","work_email_verified_at=NULL","manual_review_reason=NULL");
    }
    const statements:Statement[]=[
      this.db.prepare(`UPDATE business_application_drafts
        SET ${assignments.join(",")},revision=revision+1,updated_at=?
        WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL)
        RETURNING id`)
        .bind(...bindings,now,existing.id,existing.revision,accountId),
    ];
    if(claimChanged) {
      // The outstanding claim token dies with the claim it was for, in the same
      // transaction. The auth outbox drain then cancels its queued mail on its
      // own, because a consumed token is already a cancelled delivery there.
      statements.push(this.db.prepare(`UPDATE auth_tokens SET consumed_at=?
        WHERE account_id=? AND purpose='work_email_verification' AND consumed_at IS NULL
          AND EXISTS (SELECT 1 FROM business_application_drafts WHERE id=? AND revision=?)`)
        .bind(now,accountId,existing.id,existing.revision+1));
    }
    const results=await this.db.batch<{id:string}>(statements);
    if((results[0]?.results.length??0)!==1)return {status:"rejected",reason:"revision_conflict"};
    const draft=await this.read(accountId);
    return draft?{status:"saved",draft}:{status:"rejected",reason:"account_unavailable"};
  }

  /**
   * Request side only, mirroring the accepted P0.2 request paths: nothing is
   * minted here, the request is only handed to something durable. A 202 means
   * the request was accepted by the queue and nothing else, so a missing or
   * failing scheduler is reported rather than answered with a promise of mail
   * that will never come.
   */
  async requestWorkEmailVerification(accountId:string,now:number,
    scheduler?:WorkEmailVerificationScheduler):
    Promise<{status:"verification_sent"}|{status:"delivery_unavailable"}|{status:"rejected";reason:string}> {
    const draft=await this.read(accountId);
    if(!draft)return {status:"rejected",reason:"no_draft"};
    if(draft.workEmail===null)return {status:"rejected",reason:"work_email_required"};
    if(draft.workEmailState==="verified")return {status:"rejected",reason:"already_verified"};
    if(!scheduler)return {status:"delivery_unavailable"};
    const requestId=this.tokens.newRequestId();
    try {
      await scheduler.schedule({kind:"work_email_verification_request",requestId,
        accountId,draftId:draft.id,requestedAt:now});
    } catch { return {status:"delivery_unavailable"}; }
    return {status:"verification_sent"};
  }

  /**
   * Worker side, mirroring preparePasswordResetFulfilment exactly: the token,
   * the audit event, the draft's pending state and the encrypted outbox row all
   * become durable in ONE transaction, so there is no ordering in which a live
   * claim token exists while the mail carrying it was never durably accepted.
   */
  async prepareWorkEmailVerificationFulfilment(intent:WorkEmailVerificationRequestIntent,now:number,
    protector:SecretProtector):Promise<{status:"prepared"}|{status:"discarded"}|{status:"already_processed"}> {
    if(typeof intent?.requestId!=="string"||!/^[A-Za-z0-9_-]{16,128}$/.test(intent.requestId))
      return {status:"discarded"};
    if(typeof intent.accountId!=="string"||typeof intent.draftId!=="string")return {status:"discarded"};
    const age=now-intent.requestedAt;
    if(!Number.isSafeInteger(age)||age<0||age>MAX_WORK_EMAIL_REQUEST_AGE_MS)return {status:"discarded"};
    if(await this.wasPrepared(intent.requestId))return {status:"already_processed"};

    const draft=await this.db.prepare(`SELECT d.id,d.work_email AS workEmail FROM business_application_drafts d
      JOIN accounts a ON a.id=d.account_id
      WHERE d.id=? AND d.account_id=? AND a.disabled_at IS NULL AND d.work_email IS NOT NULL
        AND d.work_email_state<>'verified'`)
      .bind(intent.draftId,intent.accountId).first<{id:string;workEmail:string}>();
    if(!draft)return {status:"discarded"};

    const prepared=await this.tokens.prepare(intent.accountId,"work_email_verification",now,
      WORK_EMAIL_VERIFICATION_LIFETIME_MS,intent.requestId);
    const sealed=await protector.seal(JSON.stringify(
      {token:prepared.token,email:draft.workEmail,expiresAt:prepared.expiresAt}),intent.requestId);
    const deliveryKey=`work_email_verification:${intent.requestId}`;
    const persisted=[prepared.tokenId,intent.requestId];
    try {
      const results=await this.db.batch<{id:string}>([
        this.tokens.insertStatement(prepared),
        this.db.prepare(`UPDATE business_application_drafts SET work_email_state='pending',updated_at=?
          WHERE id=? AND work_email_state<>'verified'
            AND ${AuthTokenService.TOKEN_PERSISTED_GUARD}`).bind(now,draft.id,...persisted),
        this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
          SELECT ?,?,'business.work_email_verification_requested',?,?,?
          WHERE ${AuthTokenService.TOKEN_PERSISTED_GUARD}`)
          .bind(`work-email-request:${intent.requestId}`,intent.accountId,draft.id,
            JSON.stringify({tokenId:prepared.tokenId,expiresAt:prepared.expiresAt,requestId:intent.requestId}),
            now,...persisted),
        this.db.prepare(`INSERT INTO auth_mail_outbox(id,request_id,purpose,account_id,token_id,recipient_email,
          delivery_key,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,state,attempts,created_at,updated_at)
          SELECT ?,?,'work_email_verification',?,?,?,?,?,?,?,?,'pending',0,?,?
          WHERE ${AuthTokenService.TOKEN_PERSISTED_GUARD}`)
          .bind(`outbox:${intent.requestId}`,intent.requestId,intent.accountId,prepared.tokenId,draft.workEmail,
            deliveryKey,sealed.version,sealed.keyId,sealed.nonce,sealed.ciphertext,now,now,...persisted),
      ]);
      if((results[0]?.results.length??0)!==1)return {status:"discarded"};
    } catch(error) {
      if(await this.wasPrepared(intent.requestId))return {status:"already_processed"};
      throw error;
    }
    return {status:"prepared"};
  }

  /**
   * Consumes the claim token. Single-use, expiry-checked and account-scoped by
   * the reviewed AuthTokenService; this adds the Business conditions: the draft
   * must still belong to that account and must not already be verified.
   *
   * Success is what confers Business standing, so it also sets
   * `accounts.work_email_verified_at`, which is the fact
   * `requireVerifiedIdentity` already gates company access on. Generic account
   * verification never writes it, and this never writes the generic one.
   */
  async verifyWorkEmail(token:unknown,now:number):
    Promise<{status:"verified";draft:BusinessDraftView}|{status:"rejected"}> {
    const inspected=await this.tokens.inspect(token,"work_email_verification",now);
    if(!inspected)return {status:"rejected"};
    const {tokenId,accountId}=inspected;
    const guard=this.tokens.guardBindings(tokenId,accountId,"work_email_verification",now);
    const applied=await this.tokens.consumeWith(tokenId,accountId,"work_email_verification",now,[
      this.db.prepare(`UPDATE business_application_drafts
        SET work_email_state='verified',work_email_verified_at=?,manual_review_reason=NULL,
          revision=revision+1,updated_at=?
        WHERE account_id=? AND work_email IS NOT NULL AND ${CONSUMABLE_GUARD}`)
        .bind(now,now,accountId,...guard),
      this.db.prepare(`UPDATE accounts SET work_email_verified_at=COALESCE(work_email_verified_at,?)
        WHERE id=? AND ${CONSUMABLE_GUARD}`).bind(now,accountId,...guard),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'business.work_email_verified',?,?,? WHERE ${CONSUMABLE_GUARD}`)
        .bind(`work-email-verified:${tokenId}`,accountId,accountId,JSON.stringify({tokenId}),now,...guard),
    ]);
    if(!applied)return {status:"rejected"};
    const draft=await this.read(accountId);
    return draft?{status:"verified",draft}:{status:"rejected"};
  }

  /**
   * The fallback the master plan requires for companies that cannot satisfy the
   * automatic path - a shared mailbox nobody can read, a domain that does not
   * take external mail, a holding company whose staff are on another domain.
   *
   * It records a REQUEST for a human decision. It grants nothing: the state is
   * its own, distinct from 'verified', and no company access follows from it.
   * Closing any outstanding token in the same transaction keeps a half-finished
   * automatic attempt from landing afterwards and quietly resolving a claim a
   * reviewer is still looking at.
   */
  async requestManualReview(accountId:string,reason:unknown,now:number):
    Promise<{status:"manual_review_requested";draft:BusinessDraftView}|{status:"rejected";reason:string}> {
    if(typeof reason!=="string"||reason.trim().length<20||reason.length>2000)
      return {status:"rejected",reason:"reason_required"};
    const draft=await this.read(accountId);
    if(!draft)return {status:"rejected",reason:"no_draft"};
    if(draft.workEmail===null)return {status:"rejected",reason:"work_email_required"};
    if(draft.workEmailState==="verified")return {status:"rejected",reason:"already_verified"};
    const results=await this.db.batch<{id:string}>([
      this.db.prepare(`UPDATE business_application_drafts
        SET work_email_state='manual_review',manual_review_reason=?,revision=revision+1,updated_at=?
        WHERE id=? AND work_email_state<>'verified'
          AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL)
        RETURNING id`).bind(reason.trim(),now,draft.id,accountId),
      this.db.prepare(`UPDATE auth_tokens SET consumed_at=?
        WHERE account_id=? AND purpose='work_email_verification' AND consumed_at IS NULL
          AND EXISTS (SELECT 1 FROM business_application_drafts
            WHERE id=? AND work_email_state='manual_review')`).bind(now,accountId,draft.id),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'business.work_email_manual_review_requested',?,?,?
        WHERE EXISTS (SELECT 1 FROM business_application_drafts WHERE id=? AND work_email_state='manual_review')`)
        .bind(`work-email-manual:${draft.id}:${now}`,accountId,draft.id,
          JSON.stringify({workEmail:draft.workEmail,domain:draft.domain}),now,draft.id),
    ]);
    if((results[0]?.results.length??0)!==1)return {status:"rejected",reason:"unavailable"};
    const updated=await this.read(accountId);
    return updated?{status:"manual_review_requested",draft:updated}:{status:"rejected",reason:"unavailable"};
  }

  /** Reads back what a delivery worker would send, for tests and for P0.4. */
  static readSealedClaim=readSealedClaim;

  private async wasPrepared(requestId:string):Promise<boolean> {
    return Boolean(await this.db.prepare("SELECT 1 AS found FROM auth_mail_outbox WHERE request_id=?")
      .bind(requestId).first());
  }

  private async audit(id:string,actorId:string,action:string,targetId:string,
    details:Record<string,unknown>,now:number):Promise<void> {
    await this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      VALUES (?,?,?,?,?,?)`).bind(id,actorId,action,targetId,JSON.stringify(details),now).all();
  }
}

import { z } from "zod";
import type { Database, Statement } from "../preseason/repository.ts";
import type { Locale } from "../i18n/locales.ts";
import { emailSchema } from "../auth/password.ts";
import { normalizeCompanyDomain, type ApplicationState } from "../preseason/authorization.ts";
import {
  AuthTokenService, CONSUMABLE_GUARD, WORK_EMAIL_VERIFICATION_LIFETIME_MS,
} from "../auth/tokens.ts";
import type { SecretProtector } from "../auth/secret-protector.ts";
import { ATTESTATION_VERSION } from "./representative-attestation.ts";
import { analyzeBusinessPublicContent, type ContentSafetyReason } from "../moderation/content-safety.ts";
export { ATTESTATION_VERSION } from "./representative-attestation.ts";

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
 * materialises into those tables in one transaction in `submission.ts`, once it
 * is complete, attested and proved - and from that moment this module refuses
 * every write to it, because the record of the business has moved.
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
  legalName:trimmed(2,200),
  // `companies.registration_number` is NOT NULL and `companyApplicationSchema`
  // has always required it, so an application that never collected it could not
  // materialise at all. Same bounds as that schema, so a draft that passes here
  // cannot fail there.
  registrationNumber:trimmed(1,100),
  displayName:trimmed(2,120),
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
  ["legalName","registrationNumber","displayName","domain","workEmail","country","sector"];

export type WorkEmailState="unverified"|"pending"|"verified"|"manual_review";

export type BusinessDraft={
  id:string; accountId:string;
  legalName:string|null; registrationNumber:string|null;
  displayName:string|null; domain:string|null; workEmail:string|null;
  country:string|null; sector:string|null; website:string|null; summary:string|null;
  attestedAt:number|null; attestationVersion:string|null;
  workEmailState:WorkEmailState; workEmailVerifiedAt:number|null; manualReviewReason:string|null;
  claimGenerationId:string; claimTokenId:string|null;
  // Set together, exactly once, when the form became a company. They are what
  // makes the draft read-only from then on: the record of the business lives in
  // `companies` and its own tables afterwards, and letting the form keep writing
  // would let somebody edit the legal details a reviewer is looking at.
  submittedAt:number|null; companyId:string|null;
  revision:number; createdAt:number; updatedAt:number;
};

/**
 * What the representative attestation actually covers. Changing any of it means
 * the person attested to something other than what the draft now says, so the
 * attestation is withdrawn and has to be given again.
 */
export const ATTESTED_BUSINESS_DRAFT_FIELDS:BusinessDraftField[]=
  ["legalName","registrationNumber","displayName","domain","workEmail","country","sector"];

/** Changing any of these is a different claim, and invalidates every proof of the old one. */
export const CLAIM_IDENTITY_FIELDS:BusinessDraftField[]=["domain","workEmail"];

const newGenerationId=()=>crypto.randomUUID();

/** Exactly what a reviewer asked for, in their words, for the applicant to read. */
export type OutstandingChangeRequest={
  id:string; notes:string; requestedAt:number; requestedRevision:number;
};

/**
 * The application this draft became, as the screen needs to see it.
 *
 * Read from `applications` rather than inferred from the draft: `submitted`,
 * `under_review` and `changes_requested` are different states that only a
 * reviewer moves between, and a UI that decides for itself which one it is in
 * ends up announcing a review that has not started.
 */
export type LinkedApplication={
  state:ApplicationState; revision:number; changeRequest:OutstandingChangeRequest|null;
};

/** What the client needs to render the flow without re-deriving the rules. */
export type BusinessDraftView=BusinessDraft&{
  missingFields:BusinessDraftField[];
  readyToSubmit:boolean;
  submitted:boolean;
  applicationState:ApplicationState|null;
  /** The application revision this view was built from, for a safe resubmission. */
  applicationRevision:number|null;
  /**
   * Whether the form may still be written to.
   *
   * A submitted application is the record of a business under review and the
   * form is closed - except while a reviewer has sent it back, which is the
   * whole point of a change request. Editability is therefore a question about
   * the APPLICATION state, not about whether the draft was once submitted.
   */
  editable:boolean;
  /** The outstanding change request, if a reviewer asked for one. */
  changeRequest:OutstandingChangeRequest|null;
};

export type SaveDraftResult=
  |{status:"saved";draft:BusinessDraftView}
  |{status:"rejected";reason:"invalid_field";field:string}
  |{status:"rejected";reason:"content_blocked";field:"displayName"|"summary";reasons:ContentSafetyReason[]}
  |{status:"rejected";reason:"revision_conflict"|"invalid_request"|"account_unavailable"
      |"already_submitted"|"claim_locked"};

/**
 * The queued request carries the claim it is for, not just the account. A queue
 * is at-least-once and can hold a message for minutes; without the generation
 * and the recipient address, a message queued for one company could be fulfilled
 * against whatever the draft happens to say by the time the worker runs.
 */
export type WorkEmailVerificationRequestIntent={
  kind:"work_email_verification_request";requestId:string;accountId:string;draftId:string;
  claimGenerationId:string;workEmail:string;requestedAt:number};

export interface WorkEmailVerificationScheduler {
  schedule(intent:WorkEmailVerificationRequestIntent):Promise<void>;
}

/** Same bound, and the same reasoning, as the P0.2 queued request streams. */
export const MAX_WORK_EMAIL_REQUEST_AGE_MS=15*60*1000;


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

// Always qualified with `d`, because the read below joins the application and
// its outstanding change request, and both of those carry an `id`, a `revision`
// and a `state` of their own.
const DRAFT_COLUMNS=`d.id,d.account_id AS accountId,d.legal_name AS legalName,
  d.registration_number AS registrationNumber,d.display_name AS displayName,
  d.domain,d.work_email AS workEmail,d.country,d.sector,d.website,d.summary,
  d.attested_at AS attestedAt,d.attestation_version AS attestationVersion,
  d.work_email_state AS workEmailState,d.work_email_verified_at AS workEmailVerifiedAt,
  d.manual_review_reason AS manualReviewReason,
  d.claim_generation_id AS claimGenerationId,d.claim_token_id AS claimTokenId,
  d.submitted_at AS submittedAt,d.company_id AS companyId,
  d.revision,d.created_at AS createdAt,d.updated_at AS updatedAt`;

/** Which required fields are still empty. Drives the UI and the submit gate. */
export function missingBusinessDraftFields(draft:BusinessDraft):BusinessDraftField[] {
  return REQUIRED_BUSINESS_DRAFT_FIELDS.filter(field=>{
    const value=draft[field];
    return value===null||value==="";
  });
}

/**
 * Whether the submit control may act at all.
 *
 * Exported because the form needs it in two places - to disable the button, and
 * to guard the click handler - and those two had drifted: the handler also
 * returned early on "this draft was submitted once", which is true forever for
 * an application a reviewer has reopened, so the resubmit button posted nothing.
 * One predicate, used by both, is what keeps the control and its guard agreeing.
 *
 * `readyToSubmit` already carries every condition, including `editable`, so this
 * is deliberately nothing more than the null check the caller would write.
 */
export function canSubmitDraft(draft:BusinessDraftView|null):boolean {
  return draft!==null&&draft.readyToSubmit;
}

/**
 * The fields a submitted application may no longer move, whatever state it is
 * in. The claim is proved against the company that exists, so the form shows
 * them and refuses to edit them rather than pretending they are editable.
 */
export const LOCKED_AFTER_SUBMISSION:BusinessDraftField[]=CLAIM_IDENTITY_FIELDS;

/**
 * Where the Business path on `/join` can actually take this viewer next.
 *
 * `/join` used to decide this from one fact - whether a draft row exists - and
 * so offered "Resume your Business application" for an application that had been
 * submitted and closed, and for one a reviewer had sent back, without ever
 * saying a reviewer was waiting. Neither is resumable in the sense that label
 * promises, and the second hides the only thing the applicant still has to do.
 *
 * The distinctions are exactly the ones the draft view already carries, so this
 * derives them rather than inventing a parallel notion of progress. It returns a
 * step, never copy: the page owns what each step is called, and this module
 * stays free of UI wording.
 */
export type BusinessJoinStep=
  "sign_in"|"verify_email"|"start"|"resume"|"changes_requested"|"submitted";

export function businessJoinStep(input:{
  signedIn:boolean; emailVerified:boolean; draft:BusinessDraftView|null;
}):BusinessJoinStep {
  if(!input.signedIn)return "sign_in";
  if(!input.emailVerified)return "verify_email";
  const draft=input.draft;
  if(draft===null)return "start";
  if(!draft.submitted)return "resume";
  // Submitted AND writable is a reviewer's change request and nothing else -
  // `viewOf` reopens the form only for `changes_requested`.
  return draft.editable?"changes_requested":"submitted";
}

export function viewOf(draft:BusinessDraft,application:LinkedApplication|null=null):BusinessDraftView {
  const missingFields=missingBusinessDraftFields(draft);
  // Never submitted, or sent back by a reviewer. Nothing else may be written to.
  const editable=draft.submittedAt===null||application?.state==="changes_requested";
  return {...draft,missingFields,submitted:draft.submittedAt!==null,
    applicationState:application?.state??null,applicationRevision:application?.revision??null,
    changeRequest:application?.changeRequest??null,editable,
    readyToSubmit:missingFields.length===0&&draft.attestedAt!==null
      &&draft.workEmailState==="verified"&&editable};
}

export class BusinessOnboardingService {
  private readonly db:Database;
  private readonly tokens:AuthTokenService;
  constructor(db:Database) {this.db=db;this.tokens=new AuthTokenService(db);}

  async read(accountId:string):Promise<BusinessDraftView|null> {
    // The application state and the reviewer's outstanding notes travel with the
    // draft rather than being guessed from `submitted_at`, so the screen reports
    // what the record says and can show the applicant exactly what was asked.
    const row=await this.db.prepare(`SELECT ${DRAFT_COLUMNS},
      app.id AS applicationId,app.state AS applicationState,app.revision AS applicationRevision,
      cr.id AS changeRequestId,cr.notes AS changeRequestNotes,
      cr.requested_at AS changeRequestedAt,cr.requested_revision AS changeRequestedRevision
      FROM business_application_drafts d
      LEFT JOIN applications app ON app.company_id=d.company_id
      LEFT JOIN application_change_requests cr
        ON cr.application_id=app.id AND cr.resolved_at IS NULL
      WHERE d.account_id=?`)
      .bind(accountId).first<BusinessDraft&{applicationId:string|null;applicationState:ApplicationState|null;
        applicationRevision:number|null;changeRequestId:string|null;changeRequestNotes:string|null;
        changeRequestedAt:number|null;changeRequestedRevision:number|null}>();
    if(!row)return null;
    const application:LinkedApplication|null=row.applicationState!==null&&row.applicationRevision!==null
      ?{state:row.applicationState,revision:row.applicationRevision,
        changeRequest:row.changeRequestId!==null&&row.changeRequestNotes!==null
          &&row.changeRequestedAt!==null&&row.changeRequestedRevision!==null
          ?{id:row.changeRequestId,notes:row.changeRequestNotes,
            requestedAt:row.changeRequestedAt,requestedRevision:row.changeRequestedRevision}
          :null}
      :null;
    return viewOf(row,application);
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
   * Every field may be left empty. An empty string CLEARS a field rather than
   * failing validation, for required fields as much as optional ones, because
   * "required" is a condition on submitting, not on saving. Completeness is
   * reported through `missingFields` and enforced by `readyToSubmit`. Without
   * this the form could not save until it was already finished, which is the
   * opposite of resumable.
   *
   * Changing the work address or the domain is a different CLAIM. It rolls the
   * claim generation, resets the proof, closes any outstanding token and clears
   * the account-level Business standing, all in the SAME transaction. Leaving
   * that standing behind would let a proof of company A go on satisfying
   * requireVerifiedIdentity while the draft claims company B.
   *
   * Changing anything the representative attested to withdraws the attestation,
   * because the statement covers the details as they were when it was given.
   */
  async save(accountId:string,patch:unknown,expectedRevision:number|null,now:number):Promise<SaveDraftResult> {
    if(typeof patch!=="object"||patch===null||Array.isArray(patch))
      return {status:"rejected",reason:"invalid_request"};
    const entries=Object.entries(patch as Record<string,unknown>);
    if(entries.length===0||entries.length>BUSINESS_DRAFT_FIELDS.length+1)
      return {status:"rejected",reason:"invalid_request"};

    // null means "clear this field".
    const values=new Map<BusinessDraftField,string|null>();
    let attest:boolean|null=null;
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
      if(raw.trim()==="") { values.set(field,null); continue; }
      const parsed=businessDraftFieldSchemas[field].safeParse(raw);
      if(!parsed.success)return {status:"rejected",reason:"invalid_field",field};
      values.set(field,parsed.data);
    }

    // The view rather than the bare row, because whether this draft may be
    // written to is a question about the APPLICATION, and the answer needs the
    // joined state.
    const existing=await this.read(accountId);
    // A submitted application is the record of a real business under review. The
    // form must not keep writing to it: the reviewer would be looking at legal
    // details that changed underneath them. The one exception is the reason this
    // slice exists - a reviewer has sent it back and asked for changes - and that
    // is a fact about the application state, not about the draft. Refused here
    // for the message, and again in the UPDATE below so a save that raced a
    // submission cannot slip in between.
    if(existing&&!existing.editable)return {status:"rejected",reason:"already_submitted"};
    // A reopened draft is only writable as part of a ROUND, so a round this
    // request cannot name is a round it cannot be written into. Unreachable
    // today - `changes_requested` is only ever written together with its change
    // request - but the write below pins both, and refusing here is honest
    // rather than letting the pin silently match nothing.
    if(existing?.submittedAt!=null
      &&(existing.applicationRevision===null||existing.changeRequest===null))
      return {status:"rejected",reason:"already_submitted"};
    if(existing&&expectedRevision!==null&&existing.revision!==expectedRevision)
      return {status:"rejected",reason:"revision_conflict"};

    const before=(field:BusinessDraftField):string|null=>existing?existing[field]:null;

    // A reopened application may not move its claim, and that is answered before
    // any field-level rule so the applicant is told the real reason rather than
    // "check this field".
    //
    // Changing the domain or the work address resets the proof to 'unverified',
    // and `business_drafts_submitted_verified` forbids that once the draft has
    // become a company - so the database would answer with a constraint error
    // rather than with a reason. The company on the board was created on the
    // strength of that exact proved domain, and re-proving a claim for a company
    // that already exists is not something this phase can do. A reviewer who
    // believes the domain is wrong rejects the application rather than asking
    // for an edit.
    if(existing?.submittedAt!=null
      &&CLAIM_IDENTITY_FIELDS.some(field=>values.has(field)&&(values.get(field)??null)!==before(field)))
      return {status:"rejected",reason:"claim_locked"};
    const after=(field:BusinessDraftField):string|null=>
      values.has(field)?values.get(field)??null:before(field);

    // Public identity/content is analysed on the complete proposed state, not
    // only on the one field in this patch. That prevents an old blocked value
    // from surviving forever just because the next save changed another field.
    // Only high-confidence block findings stop a draft save; ambiguous language
    // is left for the human review every Business application already receives.
    const contentSafety=analyzeBusinessPublicContent({
      displayName:after("displayName"),summary:after("summary"),
    });
    if(contentSafety.decision==="block") {
      const field=contentSafety.fields.displayName.decision==="block"?"displayName":"summary";
      return {status:"rejected",reason:"content_blocked",field,
        reasons:contentSafety.fields[field].reasons};
    }

    // Clearing the domain takes the address that lived on it with it: a work
    // email without its domain is neither storable nor meaningful. This applies
    // only when the patch actually clears the domain - a work email offered
    // while no domain has been given yet is a mistake worth reporting, not
    // input to discard silently.
    const domainCleared=values.has("domain")&&values.get("domain")===null;
    let workEmail=after("workEmail");
    if(domainCleared&&workEmail!==null) { workEmail=null; values.set("workEmail",null); }
    const domain=after("domain");
    if(workEmail!==null) {
      // The domain is re-derived from the address rather than trusted alongside
      // it, so the pair can never be saved inconsistently.
      const mailboxDomain=workEmail.split("@").at(-1)?.toLowerCase()??"";
      if(domain===null||mailboxDomain!==domain)
        return {status:"rejected",reason:"invalid_field",field:"workEmail"};
    }

    const changed=(field:BusinessDraftField)=>values.has(field)&&after(field)!==before(field);
    const claimChanged=CLAIM_IDENTITY_FIELDS.some(changed);
    const attestedDetailsChanged=ATTESTED_BUSINESS_DRAFT_FIELDS.some(changed);

    // An attestation may only be given once the details it covers actually
    // exist. Attesting to a blank form would make the statement meaningless.
    if(attest===true) {
      const complete=REQUIRED_BUSINESS_DRAFT_FIELDS.every(field=>after(field)!==null);
      if(!complete)return {status:"rejected",reason:"invalid_field",field:"attested"};
    }

    if(!existing) {
      const id=crypto.randomUUID();
      const inserted=await this.db.prepare(`INSERT INTO business_application_drafts(id,account_id,
        legal_name,registration_number,display_name,domain,work_email,country,sector,website,summary,
        attested_at,attestation_version,work_email_state,claim_generation_id,revision,created_at,updated_at)
        SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,'unverified',?,1,?,?
        WHERE EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL)
        RETURNING id`)
        .bind(id,accountId,after("legalName"),after("registrationNumber"),after("displayName"),
          after("domain"),workEmail,after("country"),after("sector"),
          after("website"),after("summary"),
          attest===true?now:null,attest===true?ATTESTATION_VERSION:null,newGenerationId(),now,now,accountId)
        .first<{id:string}>();
      if(!inserted)return {status:"rejected",reason:"account_unavailable"};
      await this.audit(`business-draft-created:${id}`,accountId,"business.draft_created",id,{},now);
      const draft=await this.read(accountId);
      return draft?{status:"saved",draft}:{status:"rejected",reason:"account_unavailable"};
    }

    const assignments:string[]=[]; const bindings:unknown[]=[];
    for(const [field,value] of values) {
      const column={legalName:"legal_name",registrationNumber:"registration_number",
        displayName:"display_name",domain:"domain",workEmail:"work_email",
        country:"country",sector:"sector",website:"website",summary:"summary"}[field];
      assignments.push(`${column}=?`);
      bindings.push(value);
    }
    // Withdrawal beats the flag, and that ordering is the whole rule.
    //
    // The form sends the checkbox as it currently stands, so a person who is
    // already attested and edits a covered field posts the changed value
    // together with attested:true - the box was ticked before they started
    // typing. Honouring the flag first would record a brand-new attestation for
    // details the person never saw attested, in the very request that changed
    // them. The old ticked state is not consent to the new details, so the
    // change withdraws the attestation server-side regardless of what the
    // request carries, and the next save may give it again.
    const withdrawAttestation=existing.attestedAt!==null&&(attest===false||attestedDetailsChanged);
    if(withdrawAttestation)assignments.push("attested_at=NULL","attestation_version=NULL");
    // Only recorded when there is no attestation standing, which keeps a
    // repeated save with the box still ticked from quietly re-dating one.
    else if(attest===true&&existing.attestedAt===null) {
      assignments.push("attested_at=?","attestation_version=?");
      bindings.push(now,ATTESTATION_VERSION);
    }
    // Generated before the batch is built, so it can be both what the winning
    // UPDATE writes and what every dependent statement is gated on.
    const nextGeneration=claimChanged?newGenerationId():null;
    if(nextGeneration!==null) {
      // A new claim identity, a new generation, and no proof of the old one:
      // resetting also clears the manual-review request, because the reviewer
      // was asked about a different company than the one now claimed.
      assignments.push("work_email_state='unverified'","work_email_verified_at=NULL",
        "manual_review_reason=NULL","claim_token_id=NULL","claim_generation_id=?");
      bindings.push(nextGeneration);
    }
    // A patch that would change nothing is a deliberate no-op rather than
    // malformed SQL: the form may save repeatedly, and an empty SET clause would
    // otherwise be built and sent.
    if(assignments.length===0) {
      const draft=await this.read(accountId);
      return draft?{status:"saved",draft}:{status:"rejected",reason:"account_unavailable"};
    }

    // What makes this draft writable, as a condition the transaction evaluates
    // for itself - and, for a reopened one, pinned to the exact round this
    // request read.
    //
    // The state alone is not enough, and that is an ABA race rather than a
    // theoretical one. A save built in round 1 can stall at the transaction
    // boundary; another tab resubmits round 1, which takes the application to
    // `submitted` WITHOUT touching the draft revision; a reviewer then opens
    // round 2, which puts the application back into `changes_requested`. The
    // stalled save would then find its draft revision unchanged and the state
    // "changes_requested" again, and write round-1 intent - including an
    // attestation - into a round it never saw. Pinning the application revision
    // and the outstanding change request closes it: both are new in round 2.
    const writable=existing.submittedAt===null
      ?{clause:"submitted_at IS NULL",bindings:[] as unknown[]}
      :{clause:`EXISTS (SELECT 1 FROM applications app
          JOIN application_change_requests cr
            ON cr.application_id=app.id AND cr.resolved_at IS NULL
          WHERE app.company_id=business_application_drafts.company_id
            AND app.state='changes_requested' AND app.revision=? AND cr.id=?)`,
        bindings:[existing.applicationRevision,existing.changeRequest?.id] as unknown[]};

    const statements:Statement[]=[
      this.db.prepare(`UPDATE business_application_drafts
        SET ${assignments.join(",")},revision=revision+1,updated_at=?
        WHERE id=? AND revision=? AND ${writable.clause}
          AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL)
        RETURNING id`)
        .bind(...bindings,now,existing.id,existing.revision,...writable.bindings,accountId),
    ];
    if(nextGeneration!==null) {
      // "THIS request performed the transition", not merely "the draft has moved
      // on". Revision alone was not that: a concurrent save could take the draft
      // to the same revision while keeping the claim and its standing perfectly
      // valid, and this request - which lost its own optimistic UPDATE and is
      // about to report revision_conflict - would still have consumed live claim
      // tokens and cleared Business standing on the way out. A rejected save has
      // to be side-effect free.
      //
      // The generation is a fresh random value only the winning UPDATE writes,
      // so a loser's gate can never be satisfied by somebody else's work.
      const won=`EXISTS (SELECT 1 FROM business_application_drafts
        WHERE id=? AND revision=? AND claim_generation_id=?)`;
      const wonBindings=[existing.id,existing.revision+1,nextGeneration];
      // The outstanding claim token dies with the claim it was for, in the same
      // transaction. The auth outbox drain then cancels its queued mail on its
      // own, because a consumed token is already a cancelled delivery there.
      statements.push(this.db.prepare(`UPDATE auth_tokens SET consumed_at=?
        WHERE account_id=? AND purpose='work_email_verification' AND consumed_at IS NULL AND ${won}`)
        .bind(now,accountId,...wonBindings));
      // ...and so does the account-level Business standing. A proof of the old
      // company must not keep satisfying requireVerifiedIdentity while the draft
      // claims a new one. Nothing has been materialised into companies yet, so
      // there is no other holder of that standing to break; once submission
      // exists, standing needs to be company-scoped rather than one timestamp.
      statements.push(this.db.prepare(`UPDATE accounts SET work_email_verified_at=NULL
        WHERE id=? AND ${won}`).bind(accountId,...wonBindings));
    }
    const results=await this.db.batch<{id:string}>(statements);
    if((results[0]?.results.length??0)!==1) {
      // Losing tells the person what to do about it: a submission that got in
      // first is final and no reload will make the form writable again, while an
      // ordinary concurrent save is fixed by reloading.
      const current=await this.read(accountId);
      return {status:"rejected",
        reason:current&&!current.editable?"already_submitted":"revision_conflict"};
    }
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
    if(draft.submitted)return {status:"rejected",reason:"already_submitted"};
    if(draft.workEmail===null)return {status:"rejected",reason:"work_email_required"};
    if(draft.workEmailState==="verified")return {status:"rejected",reason:"already_verified"};
    if(!scheduler)return {status:"delivery_unavailable"};
    const requestId=this.tokens.newRequestId();
    try {
      // The claim, not just the account. A queue holds and retries; by the time
      // the worker runs, the draft may claim a different company entirely.
      await scheduler.schedule({kind:"work_email_verification_request",requestId,
        accountId,draftId:draft.id,claimGenerationId:draft.claimGenerationId,
        workEmail:draft.workEmail,requestedAt:now});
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
    if(typeof intent.claimGenerationId!=="string"||typeof intent.workEmail!=="string")
      return {status:"discarded"};
    const age=now-intent.requestedAt;
    if(!Number.isSafeInteger(age)||age<0||age>MAX_WORK_EMAIL_REQUEST_AGE_MS)return {status:"discarded"};
    if(await this.wasPrepared(intent.requestId))return {status:"already_processed"};

    // The claim this message was queued for must still be the claim the draft
    // makes. A message queued for company A and fulfilled after the applicant
    // switched to company B would otherwise mint a token for A's mailbox while
    // marking B pending, and whoever reads A's mail could then verify B.
    const draft=await this.db.prepare(`SELECT d.id,d.work_email AS workEmail,a.preferred_locale AS locale FROM business_application_drafts d
      JOIN accounts a ON a.id=d.account_id
      WHERE d.id=? AND d.account_id=? AND a.disabled_at IS NULL AND d.work_email IS NOT NULL
        AND d.claim_generation_id=? AND d.work_email=?
        AND d.work_email_state IN ('unverified','pending')`)
      .bind(intent.draftId,intent.accountId,intent.claimGenerationId,intent.workEmail)
      .first<{id:string;workEmail:string;locale:Locale}>();
    if(!draft)return {status:"discarded"};

    const prepared=await this.tokens.prepare(intent.accountId,"work_email_verification",now,
      WORK_EMAIL_VERIFICATION_LIFETIME_MS,intent.requestId);
    const sealed=await protector.seal(JSON.stringify(
      {token:prepared.token,email:draft.workEmail,expiresAt:prepared.expiresAt}),intent.requestId);
    const deliveryKey=`work_email_verification:${intent.requestId}`;
    const persisted=[prepared.tokenId,intent.requestId];
    try {
      const claimUnchanged=`EXISTS (SELECT 1 FROM business_application_drafts
        WHERE id=? AND claim_generation_id=? AND work_email=?
          AND work_email_state IN ('unverified','pending'))`;
      const results=await this.db.batch<{id:string}>([
        // The token itself will not land unless the claim is still the one this
        // message was queued for. Everything else in the batch keys off the
        // token having landed, so a claim that moved leaves nothing behind at
        // all - no token, no queued mail to the old address, no audit line.
        this.tokens.insertStatement(prepared,{andWhere:{clause:claimUnchanged,
          bindings:[draft.id,intent.claimGenerationId,intent.workEmail]}}),
        // The generation is re-checked INSIDE the transaction, so a claim that
        // changed between the read above and this write takes the token with it.
        // The token id is recorded on the draft, which is what consumption
        // matches on, so this token can only ever resolve this claim.
        this.db.prepare(`UPDATE business_application_drafts
          SET work_email_state='pending',claim_token_id=?,updated_at=?
          WHERE id=? AND claim_generation_id=? AND work_email=?
            AND work_email_state IN ('unverified','pending')
            AND ${AuthTokenService.TOKEN_PERSISTED_GUARD}`)
          .bind(prepared.tokenId,now,draft.id,intent.claimGenerationId,intent.workEmail,...persisted),
        this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
          SELECT ?,?,'business.work_email_verification_requested',?,?,?
          WHERE ${AuthTokenService.TOKEN_PERSISTED_GUARD}`)
          .bind(`work-email-request:${intent.requestId}`,intent.accountId,draft.id,
            JSON.stringify({tokenId:prepared.tokenId,expiresAt:prepared.expiresAt,requestId:intent.requestId}),
            now,...persisted),
        this.db.prepare(`INSERT INTO auth_mail_outbox(id,request_id,purpose,account_id,token_id,recipient_email,
          delivery_key,locale,envelope_version,envelope_key_id,envelope_nonce,envelope_ciphertext,state,attempts,created_at,updated_at)
          SELECT ?,?,'work_email_verification',?,?,?,?,?,?,?,?,?,'pending',0,?,?
          WHERE ${AuthTokenService.TOKEN_PERSISTED_GUARD}`)
          .bind(`outbox:${intent.requestId}`,intent.requestId,intent.accountId,prepared.tokenId,draft.workEmail,
            deliveryKey,draft.locale,sealed.version,sealed.keyId,sealed.nonce,sealed.ciphertext,now,now,...persisted),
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
   * the reviewed AuthTokenService; this adds the Business condition that matters:
   * the token must be the one the CURRENT claim is waiting on.
   *
   * Matching on the account alone would let a token minted for company A resolve
   * a draft that now claims company B, because one account has one draft. The
   * draft records the token minted for its generation and that record is cleared
   * whenever the generation rolls, so a token from an older claim finds nothing
   * to match and the whole consumption degrades to a no-op.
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
    // "This token is what the current claim is waiting on." Every dependent
    // write carries it, so a token for a superseded claim changes nothing at
    // all - not the draft, not the account standing, not the audit trail.
    // Bound to the token id alone, deliberately: the draft UPDATE below runs
    // first and moves the state to 'verified', so a guard that also demanded
    // 'pending' would be false for every statement after it. The token id is the
    // exact part anyway - it only sits on the draft for the generation it was
    // minted for, and is cleared the moment that generation rolls.
    const claimAwaits=`EXISTS (SELECT 1 FROM business_application_drafts
      WHERE account_id=? AND claim_token_id=?)`;
    const awaits=[accountId,tokenId];
    const applied=await this.tokens.consumeWith(tokenId,accountId,"work_email_verification",now,[
      this.db.prepare(`UPDATE business_application_drafts
        SET work_email_state='verified',work_email_verified_at=?,manual_review_reason=NULL,
          revision=revision+1,updated_at=?
        WHERE account_id=? AND claim_token_id=? AND work_email_state='pending'
          AND work_email IS NOT NULL AND ${CONSUMABLE_GUARD}`)
        .bind(now,now,accountId,tokenId,...guard),
      this.db.prepare(`UPDATE accounts SET work_email_verified_at=COALESCE(work_email_verified_at,?)
        WHERE id=? AND ${claimAwaits} AND ${CONSUMABLE_GUARD}`)
        .bind(now,accountId,...awaits,...guard),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'business.work_email_verified',?,?,? WHERE ${claimAwaits} AND ${CONSUMABLE_GUARD}`)
        .bind(`work-email-verified:${tokenId}`,accountId,accountId,JSON.stringify({tokenId}),now,
          ...awaits,...guard),
    ]);
    if(!applied)return {status:"rejected"};
    // The token may be valid while the claim it was for is gone. Consumption
    // burns it either way; only a claim that was genuinely waiting is verified.
    const draft=await this.read(accountId);
    if(!draft||draft.workEmailState!=="verified")return {status:"rejected"};
    return {status:"verified",draft};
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
    if(draft.submitted)return {status:"rejected",reason:"already_submitted"};
    if(draft.workEmail===null)return {status:"rejected",reason:"work_email_required"};
    if(draft.workEmailState==="verified")return {status:"rejected",reason:"already_verified"};
    // Falling back to a human rolls the claim generation as well. Otherwise a
    // request already in the queue could be fulfilled afterwards and move the
    // draft back to 'pending', quietly reopening an automatic attempt on a claim
    // a reviewer has been asked to look at.
    const generation=newGenerationId();
    const results=await this.db.batch<{id:string}>([
      // Compare-and-swap on the claim this request actually read.
      //
      // The reason and the details in the audit below describe the claim that
      // was on screen when the person wrote them. Without this condition a
      // request that stalled could land on a claim the applicant has since
      // changed - moving company B to manual review, clearing B's token and
      // rolling B's generation - while the recorded reason and audit payload
      // still describe company A. The state predicate alone does not catch that,
      // because B is just as unverified as A was.
      this.db.prepare(`UPDATE business_application_drafts
        SET work_email_state='manual_review',manual_review_reason=?,claim_token_id=NULL,
          claim_generation_id=?,revision=revision+1,updated_at=?
        WHERE id=? AND claim_generation_id=? AND work_email_state<>'verified'
          AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL)
        RETURNING id`).bind(reason.trim(),generation,now,draft.id,draft.claimGenerationId,accountId),
      this.db.prepare(`UPDATE auth_tokens SET consumed_at=?
        WHERE account_id=? AND purpose='work_email_verification' AND consumed_at IS NULL
          AND EXISTS (SELECT 1 FROM business_application_drafts
            WHERE id=? AND claim_generation_id=?)`).bind(now,accountId,draft.id,generation),
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'business.work_email_manual_review_requested',?,?,?
        WHERE EXISTS (SELECT 1 FROM business_application_drafts WHERE id=? AND claim_generation_id=?)`)
        .bind(`work-email-manual:${draft.id}:${now}`,accountId,draft.id,
          JSON.stringify({workEmail:draft.workEmail,domain:draft.domain}),now,draft.id,generation),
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

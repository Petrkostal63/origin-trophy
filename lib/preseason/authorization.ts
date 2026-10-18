export type Identity={accountId:string;workEmailVerifiedAt:number|null;disabledAt:number|null};
export type Role="owner"|"admin"|"viewer";

/**
 * The minimum Business membership roles, and the single list of which of them
 * may write company-scoped state. Owner and admin may mutate; viewer may only
 * read. This is the canonical role/capability boundary: `authorizeCompany`
 * below enforces it in memory, and the SQL TOCTOU write guards in
 * `lib/preseason/company-workflow.ts` build their `role IN (...)` clause from
 * this exact array, so neither copy can drift from the other. Any future
 * company-scoped write (payments, ranking-eligibility toggles, admin
 * overrides) should read this list rather than hand-copy a role check.
 */
export const WRITE_ROLES:readonly Role[]=["owner","admin"];

/** Whether a membership role may write company-scoped state. */
export function canWriteAsRole(role:Role):boolean {
  return (WRITE_ROLES as readonly string[]).includes(role);
}
/**
 * The account-level work-email fact: this account has proved SOME company
 * mailbox. It is what gates starting and submitting a claim.
 *
 * It is deliberately no longer what gates acting on a company. One account has
 * one timestamp, and the Business flow clears it whenever the person changes the
 * claim on their draft - correct while nothing has been materialised, and a way
 * to silently strip an owner of their existing company the moment they start
 * claiming a second one. Company access reads the company-scoped claim instead.
 */
export function requireVerifiedIdentity(identity:Identity|null):Identity {
  if(!identity||identity.disabledAt!==null||identity.workEmailVerifiedAt===null)throw new Error("Verified work-email identity required");
  return identity;
}

/** The account is usable at all: it exists and is not disabled. */
export function requireEnabledIdentity(identity:Identity|null):Identity {
  if(!identity||identity.disabledAt!==null)throw new Error("Account is not usable");
  return identity;
}

/**
 * Proof that one account controls a mailbox on one company's domain, recorded
 * when that company was materialised from a verified application.
 */
export type CompanyWorkEmailClaim={companyId:string;accountId:string;verifiedAt:number};

/**
 * Company access needs three independent things, and the claim is a required
 * argument rather than an optional one so no caller can omit it and be let
 * through by accident.
 *
 * The account must be usable; the membership must genuinely be this account's
 * for this company and carry a role that permits the operation; and a work-email
 * claim must prove this account for THIS company. That claim is the narrower of
 * the two possible standing checks - the account-level timestamp said "proved
 * some company", this says "proved this one".
 */
export function authorizeCompany(identity:Identity|null,membership:{accountId:string;companyId:string;role:Role}|null,
  companyId:string,write:boolean,claim:CompanyWorkEmailClaim|null) {
  const account=requireEnabledIdentity(identity);
  if(!membership||membership.accountId!==account.accountId||membership.companyId!==companyId||
    (write&&!canWriteAsRole(membership.role)))throw new Error("Company access denied");
  if(!claim||claim.companyId!==companyId||claim.accountId!==account.accountId)
    throw new Error("Company access denied");
  return account;
}
export type ApplicationState="draft"|"submitted"|"under_review"|"accepted"|"rejected"|"changes_requested";

/**
 * The transitions a REVIEWER performs unaccompanied: picking an application up,
 * and the two final decisions.
 *
 * `changes_requested` is deliberately not here. It has to be written together
 * with the reviewer's notes, in one transaction, or the applicant is left with a
 * state and no reason for it, so it belongs to the service that owns that
 * record. `submitted` is not here either: it has to be written together with the
 * company data the applicant is submitting, so it belongs to the submission
 * service. Narrowing the type is what stops the general transition helper from
 * being a way around either of them.
 */
export type ReviewerDecision="under_review"|"accepted"|"rejected";
const transitions:Record<ApplicationState,ApplicationState[]>={
  draft:["submitted"],submitted:["under_review"],under_review:["accepted","rejected","changes_requested"],
  changes_requested:["submitted"],accepted:[],rejected:[],
};
/**
 * `system` is the automatic review (lib/business/auto-review.ts). It has
 * exactly one move: an attested first submission straight to accepted, and
 * only through CompanyWorkflow.systemAccept, which guards it in SQL.
 */
export function transitionApplication(from:ApplicationState,to:ApplicationState,actor:"company"|"reviewer"|"system",attested:boolean) {
  if(actor==="system") {
    if(from!=="submitted"||to!=="accepted"||!attested)throw new Error("Application transition denied");
    return to;
  }
  if(!transitions[from].includes(to)||(actor==="company"&&to!=="submitted")||(actor==="reviewer"&&to==="submitted")||
    (to==="submitted"&&!attested))throw new Error("Application transition denied");
  return to;
}
export function normalizeCompanyDomain(value:string):string {
  const input=value.trim().toLowerCase();
  if(!/^[a-z0-9.-]+$/.test(input)||!input.includes(".")||input.includes(".."))throw new Error("Invalid company domain");
  const labels=input.split(".");
  if(labels.some(l=>!l||l.startsWith("-")||l.endsWith("-")||l.length>63)||input.length>253)throw new Error("Invalid company domain");
  return input;
}

/**
 * The public identifier a company gets on the board, derived from its display
 * name so nobody has to invent a URL during onboarding. Deterministic; the
 * caller resolves collisions against the unique index rather than this function
 * guessing at them.
 */
export function companySlugFrom(displayName:string):string {
  const slug=displayName.normalize("NFKD").replace(/[̀-ͯ]/g,"")
    .toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80).replace(/-+$/,"");
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw new Error("Display name has no usable public identifier");
  return slug;
}

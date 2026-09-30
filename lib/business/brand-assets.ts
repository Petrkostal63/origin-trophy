import type { Database } from "../preseason/repository.ts";
import {
  COMPANY_MAY_WRITE_BRAND, companyMayWriteBrandBindings, CompanyWorkflow,
  REVIEWER_MAY_ACT, reviewerMayActBindings,
} from "../preseason/company-workflow.ts";
import {
  BRAND_ASSET_MIME_TYPES, MAX_BRAND_ASSET_BYTES, MAX_BRAND_ASSET_PIXELS, MIN_BRAND_ASSET_PIXELS,
  brandImageDigest, decodeBrandImage, inspectBrandImage,
  type BrandAssetMimeType, type BrandImageRejection,
} from "./brand-image.ts";
import { brandAssetStorageKey, type BrandAssetStore } from "./brand-storage.ts";
import { isLocale, type Locale } from "../i18n/locales.ts";

/**
 * The company logo: submitting one, deciding on one, and reading one back.
 *
 * Step 9 of the master plan's `/join` workflow, and the invariant the plan
 * states twice: only APPROVED company brand assets render publicly. That
 * invariant is enforced in one place - `content()` below - rather than by every
 * future surface remembering to filter, and a pending or rejected asset is
 * readable only by the company it belongs to and by a reviewer.
 *
 * Three boundaries this module is responsible for:
 *
 *   what may be stored   - decided from the bytes by `inspectBrandImage`, never
 *                          from anything the caller declares, and never from a
 *                          URL: nothing here fetches, and there is no field that
 *                          would let a caller name a remote image for us to
 *                          fetch, so there is no request-forgery surface at all.
 *   who may write        - `COMPANY_MAY_WRITE_BRAND`, evaluated INSIDE the
 *                          winning statement as well as before it, so an owner
 *                          disabled, demoted or removed mid-request writes
 *                          nothing.
 *   what was decided on  - the reviewer's decision names the asset id, its
 *                          digest AND its revision, all three pinned inside the
 *                          transaction, so a logo replaced between reading and
 *                          approving is never approved unseen.
 *
 * Nothing here is commercial. An approved logo changes no verification state, no
 * ranking eligibility and no support record; it is permission to show a picture.
 */

/**
 * The version of the IN-PRODUCT confirmation the uploader gives, recorded on
 * every asset in the pre-existing `permission_version` column and required by
 * `assets_approval` on every approved one.
 *
 * It identifies the exact wording below and nothing else. It is deliberately NOT
 * a trademark licence, a brand-asset licence or a Terms of Service version: no
 * such document exists in this repository, and minting a version string for one
 * would record a legal acceptance that never happened - the same rule
 * `ATTESTATION_VERSION` and `BUSINESS_PARTICIPATION_TERMS_VERSION` are recorded
 * under, and the reason this slice follows their shape rather than inventing a
 * third.
 *
 * What the wording may therefore say is bounded, and the bound is the point:
 *
 *   it may state what the person confirms about THEMSELVES - that they are
 *     authorised to upload this file for this company - exactly as the
 *     representative attestation does;
 *   it may state that the person CONSENTS to the one thing this product
 *     actually does with an approved asset - showing it publicly on this
 *     company's Origin Trophy surfaces once a reviewer approves it - because
 *     the founder decided the publication gate must rest on that consent being
 *     given, not merely disclosed afterward;
 *   it may state what the PRODUCT will do with it beyond that, which is the
 *     disclosure below, exactly as the submission disclosure does;
 *   it may NOT grant Origin Trophy anything beyond that one narrow display
 *     consent - no broader trademark licence, no warranty that the company
 *     owns the mark or holds rights to it, no Terms of Service acceptance, no
 *     exclusivity, no perpetual right and no permission for any use other than
 *     that display. Those remain legal terms nobody has drafted. Writing them
 *     here and versioning them would manufacture an acceptance no founder
 *     approved and no counsel drafted, which is the one thing this slice was
 *     told not to do.
 *
 * **Founder decision, recorded in TASKS and issue #6: the publication gate.**
 * A logo may become public only after (1) the uploader explicitly confirms
 * both authorisation to upload it AND consent to its public display on Origin
 * Trophy once a reviewer approves it, and (2) an independent reviewer approves
 * the exact submitted asset. Before approval it stays private. That resolves
 * the narrow question this confirmation exists to answer; it does not resolve
 * the wider one, which stays open: the full brand-use permission a
 * participating company grants - which surfaces beyond the ones already shown,
 * for how long, with what warranty that they hold the rights, and what happens
 * on withdrawal - still needs founder and counsel input before it can be
 * written down. The column is versioned precisely so that stronger document
 * arrives later as a NEW version without rewriting what people actually agreed
 * to, and `APPROVABLE_PERMISSION_VERSIONS` is the switch that fails approval
 * closed if the founder decides this basis is not good enough.
 */
export const BRAND_ASSET_PERMISSION_VERSION="business-brand-asset-confirmation-2026-09-21";

/** What the person confirms about themselves, and consents to once approved. No warranty, no broader grant. */
export const BRAND_ASSET_PERMISSION_STATEMENT=
  "I am authorised to upload this file for this company and to ask Origin Trophy to review it as its "+
  "logo, and I consent to Origin Trophy publicly displaying it on this company's Origin Trophy surfaces "+
  "once a reviewer approves it.";

/** What the product then does with it, stated plainly and in full. */
export const BRAND_ASSET_PERMISSION_DISCLOSURE=
  "Uploading is not approval: a reviewer decides, and nothing is shown publicly before they approve it. "+
  "An approved logo is shown on this company's public Origin Trophy surfaces until it is replaced. "+
  "This confirmation records only the authorisation and consent you gave above - authorisation to "+
  "upload, and consent to that public display once approved - and grants nothing beyond it: not a "+
  "broader trademark licence, not a warranty that the company owns or is licensed to use the mark, not "+
  "a Terms of Service acceptance, not exclusivity, not a perpetual right, and not permission for any "+
  "other use. Origin Trophy has no brand-use agreement yet, and the wording for one is still with the "+
  "founder and counsel.";

/**
 * The confirmation versions an approval is allowed to rest on.
 *
 * Approval is the moment a logo becomes public, so it is the moment that has to
 * be truthful about what it rests on. An asset whose recorded version is not on
 * this list cannot be approved at all - not by a reviewer, and not by a
 * statement that reaches the database - and the refusal says so rather than
 * pretending an acceptance exists. That covers two cases that are not
 * hypothetical: a legacy P0.1 row, which recorded no confirmation anybody gave,
 * and the founder/counsel answer arriving and retiring this wording, at which
 * point removing the string here is the whole change needed to stop approving
 * under it.
 */
export const APPROVABLE_PERMISSION_VERSIONS:readonly string[]=[BRAND_ASSET_PERMISSION_VERSION];

/** Minimum length of a refusal a company has to be able to act on. */
export const MIN_BRAND_REVIEW_NOTES=20;
export const MAX_BRAND_REVIEW_NOTES=2000;

export type BrandAssetState="pending"|"approved"|"rejected"|"superseded";

export type BrandAssetView={
  id:string; companyId:string; state:BrandAssetState;
  mimeType:BrandAssetMimeType; byteSize:number; width:number; height:number;
  checksum:string; permissionVersion:string; submittedAt:number; revision:number;
  reviewedAt:number|null; reviewNotes:string|null; approvedAt:number|null;
  /** Where the bytes are served from. Public only while the asset is approved. */
  contentPath:string;
};

export type BrandAssetLimits={
  maxBytes:number; minPixels:number; maxPixels:number; mimeTypes:BrandAssetMimeType[];
};

export type BrandAssetStatus={
  companyId:string;
  /** The most recent submission, whatever a reviewer has since done with it. */
  current:BrandAssetView|null;
  /**
   * The asset that is live publicly, which is NOT always the most recent one: a
   * replacement waiting for review must not take the published logo down.
   */
  approved:BrandAssetView|null;
  permissionVersion:string; permissionStatement:string; permissionDisclosure:string;
  limits:BrandAssetLimits;
};

export type BrandAssetRejection=
  |BrandImageRejection|"forbidden"|"not_found"|"permission_required"
  |"permission_version_stale"|"conflict"|"storage_unavailable"|"invalid_request";

export type SubmitBrandAssetResult=
  |{status:"submitted";asset:BrandAssetView}
  |{status:"rejected";reason:BrandAssetRejection};

export type BrandAssetContent={
  bytes:Uint8Array; mimeType:BrandAssetMimeType; checksum:string; byteSize:number;
  /** True only for an approved asset, and the only case any cache may keep it. */
  publiclyVisible:boolean;
};

export type BrandAssetContentResult=
  |{status:"ok";content:BrandAssetContent}
  |{status:"rejected";reason:"not_found"|"unavailable"};

export const brandAssetContentPath=(assetId:string):string=>`/api/brand-assets/${assetId}`;

/**
 * Everything a public surface is allowed to know about a company's logo.
 *
 * Deliberately NOT a `BrandAssetView`. A public page has no business holding a
 * review state, a reviewer's note, a decision timestamp, a digest or a storage
 * key, and a type that cannot carry them cannot leak them into markup, into a
 * serialized server-component payload or into a future caller's `JSON.stringify`.
 * What is left is what a browser needs to paint the picture without reflowing
 * the page around it, plus the path it is about to request anyway.
 */
export type PublicBrandLogo={
  /** The hardened public content route, the only way these bytes are ever read. */
  contentPath:string;
  width:number; height:number;
};

export const BRAND_ASSET_LIMITS:BrandAssetLimits={
  maxBytes:MAX_BRAND_ASSET_BYTES,minPixels:MIN_BRAND_ASSET_PIXELS,
  maxPixels:MAX_BRAND_ASSET_PIXELS,mimeTypes:BRAND_ASSET_MIME_TYPES,
};

const ASSET_COLUMNS=`b.id,b.company_id AS companyId,b.state,b.mime_type AS mimeType,
  b.byte_size AS byteSize,b.checksum,b.width,b.height,
  b.permission_version AS permissionVersion,b.submitted_at AS submittedAt,b.revision,
  b.reviewed_at AS reviewedAt,b.review_notes AS reviewNotes,b.approved_at AS approvedAt`;

/**
 * Rows this service actually wrote.
 *
 * Migration 0016 preserved the legacy P0.1 `brand_assets` rows rather than
 * deleting them, as superseded history with no provenance invented for them, so
 * a row can exist that carries none of the facts a `BrandAssetView` promises.
 * The state CHECKs guarantee that only `superseded` rows can be in that shape -
 * every pending, approved or rejected row is complete - but the company's own
 * screen reads "the most recent row for this company" regardless of state, so
 * that one query says what it means.
 */
const SERVICE_WRITTEN=`b.checksum IS NOT NULL AND b.byte_size IS NOT NULL
  AND b.width IS NOT NULL AND b.height IS NOT NULL
  AND b.submitted_by IS NOT NULL AND b.submitted_at IS NOT NULL
  AND b.permission_version IS NOT NULL AND b.permission_locale IS NOT NULL`;

type AssetRow=Omit<BrandAssetView,"contentPath">;

const asView=(row:AssetRow):BrandAssetView=>({...row,contentPath:brandAssetContentPath(row.id)});

const identifierLike=(value:unknown):value is string=>
  typeof value==="string"&&value.length>0&&value.length<=100&&/^[A-Za-z0-9_-]+$/.test(value);

export class BrandAssetService {
  readonly #db:Database;
  readonly #store:BrandAssetStore;
  readonly #companies:CompanyWorkflow;

  constructor(db:Database,store:BrandAssetStore) {
    this.#db=db;this.#store=store;this.#companies=new CompanyWorkflow(db);
  }

  /** What the company's own screen shows: the submission, and what is published. */
  async status(accountId:string,companyId:unknown):
    Promise<{status:"ok";value:BrandAssetStatus}|{status:"rejected";reason:BrandAssetRejection}> {
    if(!identifierLike(companyId))return {status:"rejected",reason:"invalid_request"};
    if(!await this.#mayRead(accountId,companyId))return {status:"rejected",reason:"forbidden"};
    return {status:"ok",value:{
      companyId,
      current:await this.#currentFor(companyId),
      approved:await this.#approvedFor(companyId),
      permissionVersion:BRAND_ASSET_PERMISSION_VERSION,
      permissionStatement:BRAND_ASSET_PERMISSION_STATEMENT,
      permissionDisclosure:BRAND_ASSET_PERMISSION_DISCLOSURE,
      limits:BRAND_ASSET_LIMITS,
    }};
  }

  /**
   * Submitting a logo, or replacing one.
   *
   * The order of the steps is the security argument. Authorization comes first,
   * so an unauthorized caller never causes a byte to be decoded; validation
   * comes from the bytes themselves; and then EVERYTHING that persists - the
   * bytes, the row that names them, the audit - is one transaction whose own
   * winning condition is that the authorization still holds.
   *
   * That last part is why the bytes are not written before the batch. The
   * authorization travels into the winning INSERT precisely because it can still
   * be false at that moment: an owner demoted, disabled or removed while the
   * upload was in flight writes nothing. If the object had been stored on the
   * way in, "writes nothing" would be false - a refused upload would have left
   * an image nobody approved in storage, reachable by anything that later walks
   * the object table, with no row to explain it. Storing it inside the same
   * transaction, guarded on the asset row existing, makes a refusal total
   * without a cleanup path that a crash between the two steps could skip.
   *
   * Replacing supersedes any outstanding PENDING submission - one pending logo
   * per company, or "the logo you are being asked about" is ambiguous - and
   * deliberately leaves an APPROVED one alone. The published logo stays
   * published until the replacement is itself approved, so a company cannot take
   * its own approved brand off the board by starting an upload, and nothing
   * unapproved ever becomes visible.
   */
  async submit(accountId:string,companyId:unknown,
    input:{data:unknown;permissionVersion:unknown;permissionAccepted:unknown;permissionLocale?:unknown},
    now:number):Promise<SubmitBrandAssetResult> {
    if(!identifierLike(companyId))return {status:"rejected",reason:"invalid_request"};
    if(!await this.#mayWrite(accountId,companyId))return {status:"rejected",reason:"forbidden"};
    // Consent to the exact wording that will be recorded. A page open since
    // before the statement changed holds the old version, and recording the new
    // version against the old wording would be exactly the attestation bug the
    // draft form had: the fix is to refuse and let the person read what is
    // actually being asked.
    if(input.permissionAccepted!==true)return {status:"rejected",reason:"permission_required"};
    if(input.permissionVersion!==BRAND_ASSET_PERMISSION_VERSION)
      return {status:"rejected",reason:"permission_version_stale"};
    // HTTP callers receive this value from requestLocale(), never from the JSON
    // body. Direct service callers pre-dating locale evidence remain English.
    const permissionLocale:Locale=input.permissionLocale===undefined?"en":
      isLocale(input.permissionLocale)?input.permissionLocale:"en";

    const decoded=decodeBrandImage(input.data);
    if(decoded.status==="rejected")return {status:"rejected",reason:decoded.reason};
    const inspected=inspectBrandImage(decoded.bytes);
    if(inspected.status==="rejected")return {status:"rejected",reason:inspected.reason};
    const image=inspected.image;

    const assetId=crypto.randomUUID();
    const storageKey=brandAssetStorageKey(companyId,assetId);
    const checksum=await brandImageDigest(decoded.bytes);

    const authorized=companyMayWriteBrandBindings(accountId,companyId);
    // The marker this attempt writes onto whatever it supersedes. It is a fresh
    // value per attempt - the new asset's own id - so the audit row for the
    // supersession can select exactly the row THIS attempt replaced rather than
    // "a superseded row for this company", which a concurrent attempt also
    // produces.
    const replaced=`replaced-by:${assetId}`;
    const details=JSON.stringify({companyId,checksum,byteSize:image.byteSize,
      mimeType:image.mimeType,width:image.width,height:image.height,
      permissionVersion:BRAND_ASSET_PERMISSION_VERSION,permissionLocale});
    const statements=[
      this.#db.prepare(`UPDATE brand_assets SET state='superseded',revision=revision+1,mutation_id=?
        WHERE company_id=? AND state='pending' AND ${COMPANY_MAY_WRITE_BRAND}`)
        .bind(replaced,companyId,...authorized),
      // The winner marker for the whole batch: a fresh random id nothing else can
      // create, carrying the entire precondition, with every later statement
      // conditional on the row existing.
      this.#db.prepare(`INSERT INTO brand_assets(id,company_id,kind,storage_key,mime_type,byte_size,
        checksum,width,height,state,permission_version,permission_locale,submitted_by,submitted_at,revision)
        SELECT ?,?,'logo',?,?,?,?,?,?,'pending',?,?,?,?,1
        WHERE ${COMPANY_MAY_WRITE_BRAND}
          AND NOT EXISTS (SELECT 1 FROM brand_assets WHERE company_id=? AND state='pending')
        RETURNING id`)
        .bind(assetId,companyId,storageKey,image.mimeType,image.byteSize,checksum,
          image.width,image.height,BRAND_ASSET_PERMISSION_VERSION,permissionLocale,accountId,now,
          ...authorized,companyId),
      // The bytes, hung off the same winner. They land with the row that names
      // them or not at all, so a refused or lost attempt stores nothing.
      this.#store.putStatement(storageKey,
        {bytes:decoded.bytes,contentType:image.mimeType,byteSize:image.byteSize,checksum},now,
        {sql:"EXISTS (SELECT 1 FROM brand_assets WHERE id=?)",bindings:[assetId]}),
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'business.brand_asset_submitted',?,?,?
        WHERE EXISTS (SELECT 1 FROM brand_assets WHERE id=?)`)
        .bind(`brand-asset-submitted:${assetId}`,accountId,assetId,details,now,assetId),
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT 'brand-asset-superseded:'||b.id||':'||b.revision,?,'business.brand_asset_superseded',
          b.id,?,? FROM brand_assets b WHERE b.mutation_id=?`)
        .bind(accountId,JSON.stringify({companyId,replacedBy:assetId,reason:"new_submission"}),
          now,replaced),
    ];
    // A transaction that throws - storage refusing the bytes, a constraint this
    // code should never hit - rolls all of it back, so the honest answer is that
    // nothing was saved and the upload can be retried. It is reported as the
    // storage failure it most likely is rather than as a refusal of the picture,
    // which would tell somebody to fix a file that is fine.
    let results;
    try { results=await this.#db.batch<{id:string}>(statements); }
    catch { return {status:"rejected",reason:"storage_unavailable"}; }
    if((results[1]?.results.length??0)!==1)return this.#explainSubmitLoss(accountId,companyId);
    const asset=await this.#read(assetId);
    return asset?{status:"submitted",asset}:{status:"rejected",reason:"conflict"};
  }

  /**
   * The bytes, and the one decision about who may have them.
   *
   * Approved is public: that is what approval means, and the master plan's
   * invariant is that nothing else is. Everything else - pending, rejected,
   * superseded - is confidential to the company it belongs to and to a reviewer,
   * and a caller who may not have it is told the asset does not exist rather
   * than that it exists and is refused, so this cannot be used to discover which
   * companies have a logo waiting.
   */
  async content(assetId:unknown,viewerAccountId:string|null):Promise<BrandAssetContentResult> {
    if(!identifierLike(assetId))return {status:"rejected",reason:"not_found"};
    const row=await this.#db.prepare(`SELECT id,company_id AS companyId,state,
      mime_type AS mimeType,checksum,byte_size AS byteSize,storage_key AS storageKey
      FROM brand_assets WHERE id=?`).bind(assetId)
      .first<{id:string;companyId:string;state:BrandAssetState;mimeType:BrandAssetMimeType;
        checksum:string|null;byteSize:number|null;storageKey:string}>();
    if(!row)return {status:"rejected",reason:"not_found"};
    // A row that does not carry the facts a decision is made against is not a
    // servable asset. Only the legacy P0.1 rows migration 0016 preserved are in
    // that shape - superseded history nobody submitted through this service -
    // and there is nothing to serve for them, so they are answered exactly as a
    // missing asset is.
    if(typeof row.checksum!=="string"||typeof row.byteSize!=="number")
      return {status:"rejected",reason:"not_found"};
    const checksum=row.checksum;
    const byteSize=row.byteSize;
    const publiclyVisible=row.state==="approved";
    if(!publiclyVisible&&!await this.#mayInspect(viewerAccountId,row.companyId))
      return {status:"rejected",reason:"not_found"};

    const object=await this.#store.get(row.storageKey);
    if(!object)return {status:"rejected",reason:"unavailable"};
    // What is served must be what was reviewed, and that is decided from the
    // BYTES, not from what the store says about them. The row holds the digest
    // the decision was made against; re-hashing what actually came back is the
    // only check that survives a store whose own metadata was left intact while
    // the bytes underneath it changed - which is precisely the shape a
    // compromised or buggy store produces, and the shape that would otherwise
    // serve an image nobody approved from an approved asset's URL.
    if(object.contentType!==row.mimeType||object.checksum!==checksum
      ||object.byteSize!==byteSize||object.bytes.byteLength!==byteSize)
      return {status:"rejected",reason:"unavailable"};
    if(await brandImageDigest(object.bytes)!==checksum)
      return {status:"rejected",reason:"unavailable"};
    return {status:"ok",content:{bytes:object.bytes,mimeType:row.mimeType,
      checksum,byteSize,publiclyVisible}};
  }

  /**
   * The approved logo of one company as a public profile may render it, or
   * nothing.
   *
   * This is the read side of the master plan's invariant - only approved company
   * brand assets render publicly - and it lives on this class, beside `content`,
   * so that "public" cannot drift from "approved" in whichever surface asks
   * next. It answers in two steps, and BOTH have to say yes.
   *
   * First the row. Everything that is not an approved, service-written asset
   * collapses to `null` here rather than in a page that might forget:
   *
   *   pending / rejected / superseded - `state='approved'` is the only door, and
   *     a pending REPLACEMENT is not special-cased away: it is simply not the
   *     approved row, so a published logo stays published while its replacement
   *     waits for a reviewer. That is the same rule `submit` enforces on the
   *     write side, read back rather than restated.
   *   legacy P0.1 rows - the ones migration 0016 carried over with no provenance.
   *     Excluded twice: the migration forced them to `superseded`, and
   *     `SERVICE_WRITTEN` refuses their shape regardless of what a later
   *     hand-edit might set the state to.
   *   no such company, or no asset at all - at most one row comes back, since
   *     `assets_company_approved` is unique.
   *
   * Then the BYTES, through `content` itself rather than through a second
   * opinion about them. A row is a claim that an approved image exists; it is
   * not the image. If the object is gone, or its metadata no longer matches, or
   * what comes back no longer hashes to the digest the reviewer approved, then
   * this company has no renderable logo and the profile must not say otherwise
   * by emitting a tag for it. Deciding that from the row alone would put a
   * broken or unapproved picture on a public page and leave the invariant to be
   * rescued by a 404/503 the server had already contradicted.
   *
   * `content` also re-reads the row, so the state is checked again at the moment
   * the bytes are taken: an asset superseded between the two reads is refused
   * there, and `publiclyVisible` is asserted here rather than assumed, so the
   * only thing this can ever publish is something that boundary itself calls
   * public.
   *
   * The cost is honest and deliberate: a profile render reads the object and
   * re-hashes it, and the browser then fetches it again through the content
   * route, which verifies it once more at fetch time. An approved asset is at
   * most 256 KiB. Rendering an image nobody can prove was approved would be the
   * cheaper mistake.
   *
   * Nothing about a viewer is consulted, because nothing about a viewer matters:
   * an approved logo is public to everyone, and nothing else is returned to
   * anyone. A refusal is indistinguishable from "this company has no logo",
   * which is what keeps this from becoming a way to ask whether a company has
   * one waiting for review.
   */
  async publicLogo(companyId:unknown):Promise<PublicBrandLogo|null> {
    if(!identifierLike(companyId))return null;
    const row=await this.#db.prepare(`SELECT b.id,b.width,b.height FROM brand_assets b
      WHERE b.company_id=? AND b.state='approved' AND ${SERVICE_WRITTEN}`)
      .bind(companyId).first<{id:string;width:number;height:number}>();
    if(!row)return null;
    // Dimensions are rendered as the image's own size, so a row that cannot
    // state them honestly is not rendered at all rather than at a guessed one.
    if(!Number.isInteger(row.width)||!Number.isInteger(row.height)
      ||row.width<=0||row.height<=0)return null;
    const verified=await this.content(row.id,null);
    if(verified.status!=="ok"||!verified.content.publiclyVisible)return null;
    return {contentPath:brandAssetContentPath(row.id),width:row.width,height:row.height};
  }

  async #currentFor(companyId:string):Promise<BrandAssetView|null> {
    const row=await this.#db.prepare(`SELECT ${ASSET_COLUMNS} FROM brand_assets b
      WHERE b.company_id=? AND ${SERVICE_WRITTEN}
      ORDER BY b.submitted_at DESC,b.revision DESC,b.id DESC LIMIT 1`)
      .bind(companyId).first<AssetRow>();
    return row?asView(row):null;
  }

  async #approvedFor(companyId:string):Promise<BrandAssetView|null> {
    const row=await this.#db.prepare(`SELECT ${ASSET_COLUMNS} FROM brand_assets b
      WHERE b.company_id=? AND b.state='approved'`).bind(companyId).first<AssetRow>();
    return row?asView(row):null;
  }

  async #read(assetId:string):Promise<BrandAssetView|null> {
    const row=await this.#db.prepare(`SELECT ${ASSET_COLUMNS} FROM brand_assets b WHERE b.id=?`)
      .bind(assetId).first<AssetRow>();
    return row?asView(row):null;
  }

  /** Read access to a company's own brand state: the reviewed company gate. */
  async #mayRead(accountId:string,companyId:string):Promise<boolean> {
    try { await this.#companies.companyAccess(accountId,companyId,false); return true; }
    catch { return false; }
  }

  async #mayWrite(accountId:string,companyId:string):Promise<boolean> {
    try { await this.#companies.companyAccess(accountId,companyId,true); return true; }
    catch { return false; }
  }

  /** Who may see an asset nobody has approved: its own company, or a reviewer. */
  async #mayInspect(accountId:string|null,companyId:string):Promise<boolean> {
    if(accountId===null)return false;
    if(await this.#mayRead(accountId,companyId))return true;
    try { await this.#companies.platformAccess(accountId,"reviewer"); return true; }
    catch { return false; }
  }

  /**
   * Why a guarded submission wrote nothing. The condition covers authorization
   * AND the pending slot, so the reason is re-derived: reporting a security
   * refusal as "try again" would be a misleading answer.
   */
  async #explainSubmitLoss(accountId:string,companyId:string):Promise<SubmitBrandAssetResult> {
    if(!await this.#mayWrite(accountId,companyId))return {status:"rejected",reason:"forbidden"};
    return {status:"rejected",reason:"conflict"};
  }
}

export type BrandAssetReviewRejection=
  |"forbidden"|"own_company"|"not_found"|"not_reviewable"|"asset_replaced"
  |"revision_conflict"|"notes_required"|"invalid_request"|"permission_unavailable";

export type ReviewableBrandAsset=BrandAssetView&{companyName:string;domain:string};

export type BrandAssetReviewResult=
  |{status:"approved"|"rejected_asset";asset:BrandAssetView}
  |{status:"rejected";reason:BrandAssetReviewRejection};

export type BrandAssetDecision={
  assetId:unknown; checksum:unknown; expectedRevision:unknown;
  decision:unknown; notes:unknown;
};

/**
 * The reviewer side.
 *
 * Authorized exactly like the application reviewer surface: the platform
 * reviewer role decided server-side, never from anything the browser sends, and
 * never on a company the reviewer belongs to - those are left out of the queue
 * rather than listed and refused. There is no reviewer UI in this slice; the
 * admin workspace is P0.7, so these are an API surface nothing public links to.
 */
export class BrandAssetReviewService {
  readonly #db:Database;
  readonly #companies:CompanyWorkflow;

  constructor(db:Database) { this.#db=db;this.#companies=new CompanyWorkflow(db); }

  async queue(reviewerId:string,limit=50):Promise<ReviewableBrandAsset[]> {
    await this.#companies.platformAccess(reviewerId,"reviewer");
    const rows=await this.#db.prepare(`SELECT ${ASSET_COLUMNS},c.name AS companyName,c.domain
      FROM brand_assets b JOIN companies c ON c.id=b.company_id
      WHERE b.state='pending' AND ${SERVICE_WRITTEN}
        AND NOT EXISTS (SELECT 1 FROM memberships m
          WHERE m.company_id=b.company_id AND m.account_id=?)
      ORDER BY b.submitted_at ASC LIMIT ?`)
      .bind(reviewerId,Math.min(Math.max(limit,1),200))
      .all<AssetRow&{companyName:string;domain:string}>();
    return rows.results.map(row=>({...asView(row),companyName:row.companyName,domain:row.domain}));
  }

  /**
   * Approve or refuse, pinned to the exact asset that was looked at.
   *
   * Three things travel into the winning UPDATE: the asset id, the DIGEST of the
   * bytes and the revision. The digest is the part that matters. A company may
   * replace its pending logo at any moment, and a decision that named only the
   * company - or only the asset id and its state - could be made against one
   * picture and land on another. Pinning the digest inside the transaction means
   * an approval can only ever apply to the bytes the reviewer actually saw.
   *
   * The marker write is separate from the state change on purpose. It is the
   * point where authorization and the pin are evaluated, and it writes a fresh
   * random `mutation_id` that only this attempt can produce; the state change,
   * the supersession of the previously approved asset and the audit row all hang
   * off that marker, so a losing or replayed attempt changes nothing anywhere.
   */
  async decide(reviewerId:string,input:BrandAssetDecision,now:number):Promise<BrandAssetReviewResult> {
    const {assetId,checksum,expectedRevision,decision,notes}=input;
    if(!identifierLike(assetId)||typeof checksum!=="string"
      ||!Number.isSafeInteger(expectedRevision))return {status:"rejected",reason:"invalid_request"};
    if(decision!=="approve"&&decision!=="reject")return {status:"rejected",reason:"invalid_request"};
    // A refusal the company cannot act on is not a refusal; an approval still
    // records why, but does not need a paragraph.
    const minimum=decision==="reject"?MIN_BRAND_REVIEW_NOTES:1;
    if(typeof notes!=="string"||notes.trim().length<minimum||notes.length>MAX_BRAND_REVIEW_NOTES)
      return {status:"rejected",reason:"notes_required"};

    try { await this.#companies.platformAccess(reviewerId,"reviewer"); }
    catch { return {status:"rejected",reason:"forbidden"}; }

    const asset=await this.#db.prepare(`SELECT id,company_id AS companyId,state,checksum,revision,
      permission_version AS permissionVersion FROM brand_assets WHERE id=?`).bind(assetId)
      .first<{id:string;companyId:string;state:BrandAssetState;checksum:string;revision:number;
        permissionVersion:string|null}>();
    if(!asset)return {status:"rejected",reason:"not_found"};
    if(await this.#belongsTo(reviewerId,asset.companyId))return {status:"rejected",reason:"own_company"};
    if(asset.state!=="pending")return {status:"rejected",reason:"not_reviewable"};
    if(asset.checksum!==checksum)return {status:"rejected",reason:"asset_replaced"};
    if(asset.revision!==expectedRevision)return {status:"rejected",reason:"revision_conflict"};
    // Approval is the moment the logo becomes public, so it is the moment that
    // has to rest on something real. An asset recorded under a confirmation
    // version this product no longer stands behind - or under none at all, which
    // is what the preserved legacy rows carry - is refused rather than approved
    // on a basis nobody gave. Refusal is still allowed: declining to publish
    // needs no permission.
    if(decision==="approve"&&!APPROVABLE_PERMISSION_VERSIONS.includes(asset.permissionVersion??""))
      return {status:"rejected",reason:"permission_unavailable"};

    const companyId=asset.companyId;
    const mutationId=crypto.randomUUID();
    const supersededBy=`superseded-by:${mutationId}`;
    const trimmed=notes.trim();
    const authorized=reviewerMayActBindings(reviewerId,companyId);
    const won="EXISTS (SELECT 1 FROM brand_assets WHERE id=? AND mutation_id=?)";
    const wonBindings=[assetId,mutationId];
    // The same permission rule as above, but inside the statement, so it holds
    // against the row as it is at the moment of the write rather than as it was
    // when it was read.
    const permitted=decision==="approve"
      ?`permission_version IN (${APPROVABLE_PERMISSION_VERSIONS.map(()=>"?").join(",")})`
      :"permission_version IS NOT NULL";
    const permittedBindings=decision==="approve"?[...APPROVABLE_PERMISSION_VERSIONS]:[];
    const statements=[
      // The pin and the authorization, together, as the one write that decides
      // whether this attempt happened at all.
      this.#db.prepare(`UPDATE brand_assets SET mutation_id=?,revision=revision+1
        WHERE id=? AND company_id=? AND state='pending' AND checksum=? AND revision=?
          AND ${permitted} AND ${REVIEWER_MAY_ACT} RETURNING id`)
        .bind(mutationId,assetId,companyId,checksum,expectedRevision,
          ...permittedBindings,...authorized),
    ];
    if(decision==="approve") {
      // The previously approved logo steps down in the same transaction that
      // publishes its replacement, so there is no moment with two approved
      // assets and no moment with none.
      statements.push(this.#db.prepare(`UPDATE brand_assets SET state='superseded',
        revision=revision+1,mutation_id=? WHERE company_id=? AND state='approved' AND id<>?
          AND ${won}`).bind(supersededBy,companyId,assetId,...wonBindings));
      statements.push(this.#db.prepare(`UPDATE brand_assets SET state='approved',
        reviewed_by=?,reviewed_at=?,review_notes=?,approved_by=?,approved_at=?
        WHERE id=? AND mutation_id=? AND state='pending'`)
        .bind(reviewerId,now,trimmed,reviewerId,now,assetId,mutationId));
    } else {
      statements.push(this.#db.prepare(`UPDATE brand_assets SET state='rejected',
        reviewed_by=?,reviewed_at=?,review_notes=? WHERE id=? AND mutation_id=? AND state='pending'`)
        .bind(reviewerId,now,trimmed,assetId,mutationId));
    }
    const action=decision==="approve"?"business.brand_asset_approved":"business.brand_asset_rejected";
    const finalState=decision==="approve"?"approved":"rejected";
    statements.push(
      // Coupled to the asset identity the decision was pinned to, not merely to
      // the asset: the digest is in the audit row, so the record says which
      // bytes were approved.
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM brand_assets
          WHERE id=? AND mutation_id=? AND state=?)`)
        .bind(`brand-asset-decision:${mutationId}`,reviewerId,action,assetId,
          JSON.stringify({companyId,decision,checksum,decidedAtRevision:expectedRevision,notes:trimmed}),
          now,assetId,mutationId,finalState),
    );
    if(decision==="approve")statements.push(
      this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT 'brand-asset-superseded:'||b.id||':'||b.revision,?,'business.brand_asset_superseded',
          b.id,?,? FROM brand_assets b WHERE b.mutation_id=?`)
        .bind(reviewerId,JSON.stringify({companyId,replacedBy:assetId,reason:"newer_asset_approved"}),
          now,supersededBy));

    const results=await this.#db.batch<{id:string}>(statements);
    if((results[0]?.results.length??0)!==1)
      return this.#explainLoss(reviewerId,companyId,assetId,checksum,decision);
    const updated=await this.#db.prepare(`SELECT ${ASSET_COLUMNS} FROM brand_assets b WHERE b.id=?`)
      .bind(assetId).first<AssetRow>();
    if(!updated)return {status:"rejected",reason:"not_found"};
    return {status:decision==="approve"?"approved":"rejected_asset",asset:asView(updated)};
  }

  /** Why a guarded decision wrote nothing: staleness, replacement, permission or authorization. */
  async #explainLoss(reviewerId:string,companyId:string,assetId:string,
    checksum:string,decision:"approve"|"reject"):Promise<BrandAssetReviewResult> {
    if(await this.#belongsTo(reviewerId,companyId))return {status:"rejected",reason:"own_company"};
    try { await this.#companies.platformAccess(reviewerId,"reviewer"); }
    catch { return {status:"rejected",reason:"forbidden"}; }
    const current=await this.#db.prepare(`SELECT state,checksum,
      permission_version AS permissionVersion FROM brand_assets WHERE id=?`)
      .bind(assetId).first<{state:BrandAssetState;checksum:string;permissionVersion:string|null}>();
    if(!current)return {status:"rejected",reason:"not_found"};
    if(current.checksum!==checksum)return {status:"rejected",reason:"asset_replaced"};
    if(current.state!=="pending")return {status:"rejected",reason:"not_reviewable"};
    if(decision==="approve"&&!APPROVABLE_PERMISSION_VERSIONS.includes(current.permissionVersion??""))
      return {status:"rejected",reason:"permission_unavailable"};
    return {status:"rejected",reason:"revision_conflict"};
  }

  async #belongsTo(accountId:string,companyId:string):Promise<boolean> {
    return Boolean(await this.#db.prepare("SELECT 1 AS found FROM memberships WHERE account_id=? AND company_id=?")
      .bind(accountId,companyId).first());
  }
}

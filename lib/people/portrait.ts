import type { Database } from "../preseason/repository.ts";
import { brandImageDigest, decodeBrandImage, inspectBrandImage, type BrandAssetMimeType } from "../business/brand-image.ts";

/**
 * People portraits (founder decision 2026-10-26: photos are allowed, kept
 * simple, but nothing vulgar or offensive). A person with a People entry
 * uploads one picture of themselves and confirms it is theirs to use. The
 * bytes are checked from their own header with the same allow-list as company
 * logos (PNG, JPEG, WebP; no SVG; bounded size and dimensions). Replacing it
 * sends it back to review. It is served publicly only when a reviewer
 * approved it AND the person's entry is approved under an active reservation;
 * its owner and reviewers may see it while pending. Decisions are pinned to
 * the checksum the reviewer saw, re-check the reviewer role inside the write,
 * and are audited with the write's own mutation id.
 */
export type PortraitState="pending"|"approved"|"rejected";
export type PortraitInfo={id:string;state:PortraitState;reviewReason:string|null;checksum:string};
export type PortraitContent={bytes:Uint8Array;mimeType:BrandAssetMimeType;byteSize:number;checksum:string;publiclyVisible:boolean};
export type UploadResult=|{status:"uploaded";portrait:PortraitInfo}
  |{status:"refused";reason:"rights_required"|"no_profile"|"empty"|"too_large"|"unsupported_type"|"malformed"|"too_small"|"too_large_pixels"|"invalid_encoding"};
export type PortraitDecision=|{status:"decided";state:PortraitState}
  |{status:"refused";reason:"invalid_request"|"reason_required"|"forbidden"|"not_found"|"not_reviewable"|"portrait_replaced"};

const REVIEWER=`EXISTS (SELECT 1 FROM platform_roles pr JOIN accounts a ON a.id=pr.account_id
  WHERE pr.account_id=? AND pr.role='reviewer' AND a.disabled_at IS NULL)`;
/** The entry the picture belongs to is public: approved, under an active reservation, account enabled. */
const ENTRY_PUBLIC=`EXISTS (SELECT 1 FROM person_profiles pp JOIN person_name_reservations r ON r.id=pp.reservation_id
  AND r.account_id=pp.account_id AND r.released_at IS NULL JOIN accounts a ON a.id=pp.account_id AND a.disabled_at IS NULL
  WHERE pp.account_id=person_portraits.account_id AND pp.state='approved')`;

function asBytes(value:unknown):Uint8Array|null {
  if(value instanceof Uint8Array)return value;
  if(value instanceof ArrayBuffer)return new Uint8Array(value);
  // D1 returns a BLOB as an array of byte values.
  if(Array.isArray(value)&&value.every(n=>Number.isInteger(n)&&n>=0&&n<=255))return Uint8Array.from(value as number[]);
  return null;
}

export class PersonPortraitService {
  private db:Database;
  constructor(db:Database) { this.db=db; }

  async read(accountId:string):Promise<PortraitInfo|null> {
    return await this.db.prepare(`SELECT id,state,review_reason AS reviewReason,checksum FROM person_portraits WHERE account_id=?`)
      .bind(accountId).first<PortraitInfo>();
  }

  async upload(accountId:string,input:{image:unknown;rights:unknown},now:number):Promise<UploadResult> {
    if(input.rights!==true)return {status:"refused",reason:"rights_required"};
    if(!await this.db.prepare("SELECT 1 AS ok FROM person_profiles WHERE account_id=?").bind(accountId).first())
      return {status:"refused",reason:"no_profile"};
    const decoded=decodeBrandImage(input.image);
    if(decoded.status==="rejected")return {status:"refused",reason:decoded.reason};
    const inspected=inspectBrandImage(decoded.bytes);
    if(inspected.status==="rejected")return {status:"refused",reason:inspected.reason};
    const checksum=await brandImageDigest(decoded.bytes);
    const id=crypto.randomUUID();
    const {mimeType,width,height,byteSize}=inspected.image;
    // A new picture gets a new id, so a link to the old approved one stops working at once.
    await this.db.batch([
      this.db.prepare(`INSERT INTO person_portraits(id,account_id,mime_type,width,height,byte_size,checksum,bytes,state,
          rights_attested_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,'pending',?,?,?)
        ON CONFLICT(account_id) DO UPDATE SET id=excluded.id,mime_type=excluded.mime_type,width=excluded.width,
          height=excluded.height,byte_size=excluded.byte_size,checksum=excluded.checksum,bytes=excluded.bytes,state='pending',
          review_reason=NULL,reviewed_by=NULL,reviewed_at=NULL,review_mutation_id=NULL,
          rights_attested_at=excluded.rights_attested_at,updated_at=excluded.updated_at`)
        .bind(id,accountId,mimeType,width,height,byteSize,checksum,decoded.bytes,now,now,now),
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at) VALUES (?,?,'person_portrait.uploaded',?,?,?)`)
        .bind(crypto.randomUUID(),accountId,accountId,JSON.stringify({portraitId:id,checksum,mimeType,byteSize}),now),
    ]);
    return {status:"uploaded",portrait:{id,state:"pending",reviewReason:null,checksum}};
  }

  /** The picture for a viewer: anyone once public, its owner and reviewers before that. */
  async content(portraitId:string,viewerId:string|null):Promise<PortraitContent|null> {
    if(!/^[0-9a-f-]{36}$/.test(portraitId))return null;
    const row=await this.db.prepare(`SELECT account_id AS accountId,mime_type AS mimeType,byte_size AS byteSize,checksum,bytes,
        (state='approved' AND ${ENTRY_PUBLIC}) AS public,
        (? IS NOT NULL AND (account_id=? OR ${REVIEWER})) AS privileged
      FROM person_portraits WHERE id=?`).bind(viewerId,viewerId,viewerId,portraitId)
      .first<{accountId:string;mimeType:BrandAssetMimeType;byteSize:number;checksum:string;bytes:unknown;public:number;privileged:number}>();
    if(!row||(!Number(row.public)&&!Number(row.privileged)))return null;
    const bytes=asBytes(row.bytes);
    if(!bytes)return null;
    return {bytes,mimeType:row.mimeType,byteSize:Number(row.byteSize),checksum:row.checksum,publiclyVisible:Boolean(Number(row.public))};
  }

  async queue(reviewerId:string,limit=50):Promise<{id:string;accountId:string;displayName:string;checksum:string}[]> {
    return (await this.db.prepare(`SELECT p.id,p.account_id AS accountId,COALESCE(pp.display_name,'') AS displayName,p.checksum
      FROM person_portraits p LEFT JOIN person_profiles pp ON pp.account_id=p.account_id
      WHERE p.state='pending' AND p.account_id<>? ORDER BY p.updated_at LIMIT ?`).bind(reviewerId,Math.min(Math.max(limit,1),200))
      .all<{id:string;accountId:string;displayName:string;checksum:string}>()).results;
  }

  async decide(reviewerId:string,input:{portraitId:unknown;checksum:unknown;decision:unknown;reason:unknown},now:number):Promise<PortraitDecision> {
    const {portraitId,checksum,decision}=input;
    if(typeof portraitId!=="string"||typeof checksum!=="string"||(decision!=="approve"&&decision!=="reject"))
      return {status:"refused",reason:"invalid_request"};
    const reason=typeof input.reason==="string"?input.reason.trim().slice(0,500):"";
    if(decision==="reject"&&reason.length<10)return {status:"refused",reason:"reason_required"};
    if(!await this.db.prepare(`SELECT 1 AS ok WHERE ${REVIEWER}`).bind(reviewerId).first())return {status:"refused",reason:"forbidden"};
    const current=await this.db.prepare("SELECT account_id AS accountId,state,checksum FROM person_portraits WHERE id=?").bind(portraitId)
      .first<{accountId:string;state:PortraitState;checksum:string}>();
    if(!current)return {status:"refused",reason:"not_found"};
    if(current.accountId===reviewerId)return {status:"refused",reason:"forbidden"};
    if(current.checksum!==checksum)return {status:"refused",reason:"portrait_replaced"};
    if(current.state!=="pending")return {status:"refused",reason:"not_reviewable"};
    const state:PortraitState=decision==="approve"?"approved":"rejected";
    const mutation=crypto.randomUUID();
    const [updated]=await this.db.batch<{id:string}>([
      this.db.prepare(`UPDATE person_portraits SET state=?,review_reason=?,reviewed_by=?,reviewed_at=?,review_mutation_id=?,updated_at=?
        WHERE id=? AND checksum=? AND state='pending' AND account_id<>? AND ${REVIEWER} RETURNING id`)
        .bind(state,reason||null,reviewerId,now,mutation,now,portraitId,checksum,reviewerId,reviewerId),
      this.db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'person_portrait.reviewed',?,?,? WHERE EXISTS (SELECT 1 FROM person_portraits WHERE id=? AND review_mutation_id=?)`)
        .bind(mutation,reviewerId,current.accountId,JSON.stringify({portraitId,checksum,state,reason:reason||null}),now,portraitId,mutation),
    ]);
    if(!updated?.results.length)return {status:"refused",reason:"portrait_replaced"};
    return {status:"decided",state};
  }
}

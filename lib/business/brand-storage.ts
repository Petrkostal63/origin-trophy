import type { Database, Statement } from "../preseason/repository.ts";
import type { BrandAssetMimeType } from "./brand-image.ts";

/**
 * Where brand-asset bytes live, as a port rather than as a provider.
 *
 * The master plan puts approved and queued assets in provider-neutral object
 * storage behind an internal adapter, and says no component calls a provider
 * directly. No object-storage provider is onboarded in this phase and onboarding
 * one is founder/provider work, so the first adapter keeps the bytes in the
 * database this slice already has. An adapter for an external object store
 * implements this same port later, with the same server-derived key, and nothing
 * above this line changes.
 *
 * Two rules the port exists to make structural:
 *
 * 1. The key is derived by the server from the company and the asset id and is
 *    never a caller's string. A caller-chosen key is a caller-chosen path, which
 *    is how one company overwrites another company's logo - so
 *    `brandAssetStorageKey` is the only way a key is ever made, and it is fed
 *    identifiers the server minted.
 * 2. Storing the bytes is a STATEMENT the caller runs inside its own
 *    transaction, not an effect the caller performs beforehand. That is the
 *    whole reason the port looks like this. An upload is authorized inside the
 *    winning transaction, so it can still be refused at the very last moment;
 *    if the bytes had already been written by then, a refused upload would leave
 *    an object nobody approved sitting in storage. Because the statement commits
 *    with the row that names it, "rejected" means "nothing was stored" as a
 *    property of the database rather than as a cleanup step that a crash could
 *    skip.
 *
 * An external object store cannot join that transaction, which is precisely why
 * it is NOT an adapter that can be dropped in silently: it will need a
 * documented two-phase design - write under a key nothing can reach, commit the
 * row that makes it reachable, sweep what no row names - and that design has to
 * be reviewed on its own. Until then the port admits only stores that can
 * transact with the metadata.
 */
export type StoredBrandObject={
  bytes:Uint8Array; contentType:BrandAssetMimeType; byteSize:number; checksum:string;
};

/**
 * The condition the object write hangs off: a SQL fragment and its bindings,
 * supplied by the caller, that is true only if the metadata row this object
 * belongs to actually landed. The store does not interpret it; it only promises
 * that the bytes are not stored when it is false.
 */
export type BrandObjectGuard={sql:string;bindings:unknown[]};

export interface BrandAssetStore {
  /**
   * The statement that stores the bytes. It is run by the caller, inside the
   * caller's transaction, and must write nothing unless `guard` holds.
   */
  putStatement(key:string,object:StoredBrandObject,now:number,guard:BrandObjectGuard):Statement;
  get(key:string):Promise<StoredBrandObject|null>;
}

/**
 * The only way a storage key is produced. Both parts are server-minted: the
 * company id comes from the authorized membership and the asset id is a fresh
 * UUID, so no caller can name a key, collide with one, or reach one.
 */
export const brandAssetStorageKey=(companyId:string,assetId:string):string=>
  `brand/logo/${companyId}/${assetId}`;

/** Bytes as they come back from either runtime: node:sqlite hands back a view, D1 an array of byte values. */
function asBytes(value:unknown):Uint8Array|null {
  if(value instanceof Uint8Array)return value;
  if(value instanceof ArrayBuffer)return new Uint8Array(value);
  // D1 returns a BLOB column as a plain array of byte values, not as bytes.
  if(Array.isArray(value)&&value.every(byte=>Number.isInteger(byte)&&byte>=0&&byte<=255))return Uint8Array.from(value);
  return null;
}

/**
 * The database-backed adapter.
 *
 * Storing the bytes in the same database is what lets the object and the asset
 * row commit together without a distributed transaction, and 256 KiB is far
 * below the value-size limits of the runtime. It is a deliberate P0 choice, not
 * a permanent one - see the port above.
 */
export class DatabaseBrandAssetStore implements BrandAssetStore {
  readonly #db:Database;
  constructor(db:Database) { this.#db=db; }

  putStatement(key:string,object:StoredBrandObject,now:number,guard:BrandObjectGuard):Statement {
    // No upsert and no OR IGNORE: a key is minted once per asset, so a
    // collision means something generated a key it should not have, and that
    // must fail loudly - rolling the whole transaction back - rather than
    // silently replace stored bytes.
    //
    // INSERT ... SELECT ... WHERE rather than VALUES, because that is what lets
    // the caller's guard decide whether the row exists at all.
    return this.#db.prepare(`INSERT INTO brand_asset_objects(storage_key,content_type,byte_size,checksum,bytes,created_at)
      SELECT ?,?,?,?,?,? WHERE ${guard.sql}`)
      .bind(key,object.contentType,object.byteSize,object.checksum,object.bytes,now,...guard.bindings);
  }

  async get(key:string):Promise<StoredBrandObject|null> {
    const row=await this.#db.prepare(`SELECT content_type AS contentType,byte_size AS byteSize,
      checksum,bytes FROM brand_asset_objects WHERE storage_key=?`).bind(key)
      .first<{contentType:BrandAssetMimeType;byteSize:number;checksum:string;bytes:unknown}>();
    if(!row)return null;
    const bytes=asBytes(row.bytes);
    if(!bytes)return null;
    return {bytes,contentType:row.contentType,byteSize:row.byteSize,checksum:row.checksum};
  }
}

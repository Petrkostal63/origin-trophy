-- Hand-corrected from the generated copy, deliberately, in three ways.
--
-- 1. The generated INSERT selected the NEW columns out of the OLD table, so it
--    could never run at all. The corrected copy below selects what the P0.1
--    table actually has.
--
-- 2. It contains no transaction control, because the runner that applies it
--    provides the transaction. That runner is D1, through
--    `wrangler d1 migrations apply`: it runs each migration file as a single
--    transaction - all of the file applies or none of it does - and refuses
--    BEGIN, COMMIT and SAVEPOINT inside it. The rebuild is therefore still
--    all-or-nothing: a failure at any statement, the last one included, leaves
--    the schema and every row exactly as they were, with no scratch table left
--    behind and no moment between the DROP and the CREATE, and the file can
--    simply be run again. An earlier copy of this file carried its own
--    BEGIN/COMMIT, which D1 rejects outright.
--
-- 3. Foreign keys stay enforced from the first statement to the last, because
--    on D1 they cannot be switched off: its transaction is already open when
--    this file starts, and `PRAGMA foreign_keys` changes nothing inside an open
--    transaction. That decides the shape of the rebuild. `brand_assets` is a
--    parent - `ad_campaigns.asset_id` references it - and dropping a parent
--    that still has referencing rows is a foreign key violation, so SQLite's
--    usual procedure (create `__new_brand_assets`, copy, drop, rename, with
--    foreign keys switched off around it) aborts on D1 as soon as one campaign
--    points at one asset.
--
--    So the check is deferred to the end of the transaction with
--    `PRAGMA defer_foreign_keys`, the mechanism D1 documents for schema
--    changes, and the rebuild is ordered so that it balances by then. The old
--    rows are held in a scratch table; dropping the old table leaves each
--    campaign that pointed at one of them outstanding; the new table is created
--    under its final name, so nothing is renamed; and inserting the held rows,
--    ids unchanged, satisfies each of those campaigns again. The transaction
--    commits only if nothing is left outstanding, so a rebuild that lost a
--    referenced row fails as a whole rather than orphaning a campaign.
--
--    The pragma is deliberately never switched back off. Switching it off
--    inside the transaction discards whatever is outstanding instead of
--    checking it; the end of the transaction switches it off anyway, after the
--    check.
PRAGMA defer_foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `brand_asset_objects` (
	`storage_key` text PRIMARY KEY NOT NULL,
	`content_type` text NOT NULL,
	`byte_size` integer NOT NULL,
	`checksum` text NOT NULL,
	`bytes` blob NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "brand_objects_type" CHECK("brand_asset_objects"."content_type" IN ('image/png','image/jpeg','image/webp')),
	CONSTRAINT "brand_objects_bytes" CHECK("brand_asset_objects"."byte_size" > 0 AND "brand_asset_objects"."byte_size" <= 262144),
	CONSTRAINT "brand_objects_checksum" CHECK(length("brand_asset_objects"."checksum") = 64)
);
--> statement-breakpoint
-- What the P0.1 table holds, kept for the length of this migration: exactly the
-- columns it has that are carried forward. Its `state` is not, for the reason
-- given at the INSERT below.
CREATE TABLE `__old_brand_assets` AS SELECT `id`, `company_id`, `storage_key`, `mime_type`, `permission_version`, `approved_by`, `approved_at` FROM `brand_assets`;--> statement-breakpoint
DROP TABLE `brand_assets`;--> statement-breakpoint
CREATE TABLE `brand_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`kind` text DEFAULT 'logo' NOT NULL,
	`storage_key` text NOT NULL,
	`mime_type` text NOT NULL,
	`byte_size` integer,
	`checksum` text,
	`width` integer,
	`height` integer,
	`state` text DEFAULT 'pending' NOT NULL,
	`permission_version` text,
	`submitted_by` text,
	`submitted_at` integer,
	`reviewed_by` text,
	`reviewed_at` integer,
	`review_notes` text,
	`approved_by` text,
	`approved_at` integer,
	`revision` integer DEFAULT 1 NOT NULL,
	`mutation_id` text,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submitted_by`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewed_by`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_by`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "assets_approval" CHECK("brand_assets"."state" != 'approved' OR ("brand_assets"."permission_version" IS NOT NULL AND "brand_assets"."approved_by" IS NOT NULL AND "brand_assets"."approved_at" IS NOT NULL)),
	CONSTRAINT "assets_submission_facts" CHECK("brand_assets"."state" = 'superseded' OR ("brand_assets"."byte_size" IS NOT NULL AND "brand_assets"."checksum" IS NOT NULL
      AND "brand_assets"."width" IS NOT NULL AND "brand_assets"."height" IS NOT NULL
      AND "brand_assets"."permission_version" IS NOT NULL AND "brand_assets"."submitted_by" IS NOT NULL
      AND "brand_assets"."submitted_at" IS NOT NULL)),
	CONSTRAINT "assets_kind" CHECK("brand_assets"."kind" IN ('logo')),
	CONSTRAINT "assets_state" CHECK("brand_assets"."state" IN ('pending','approved','rejected','superseded')),
	CONSTRAINT "assets_mime" CHECK("brand_assets"."submitted_at" IS NULL OR "brand_assets"."mime_type" IN ('image/png','image/jpeg','image/webp')),
	CONSTRAINT "assets_bytes" CHECK("brand_assets"."byte_size" > 0 AND "brand_assets"."byte_size" <= 262144),
	CONSTRAINT "assets_checksum" CHECK(length("brand_assets"."checksum") = 64),
	CONSTRAINT "assets_pixels" CHECK("brand_assets"."width" > 0 AND "brand_assets"."height" > 0),
	CONSTRAINT "assets_review_record" CHECK(("brand_assets"."reviewed_by" IS NULL) = ("brand_assets"."reviewed_at" IS NULL)),
	CONSTRAINT "assets_approval_record" CHECK("brand_assets"."submitted_at" IS NULL OR ("brand_assets"."approved_by" IS NULL) = ("brand_assets"."approved_at" IS NULL)),
	CONSTRAINT "assets_approval_decision" CHECK("brand_assets"."submitted_at" IS NULL OR "brand_assets"."approved_at" IS NULL
      OR ("brand_assets"."approved_by" = "brand_assets"."reviewed_by" AND "brand_assets"."approved_at" = "brand_assets"."reviewed_at")),
	CONSTRAINT "assets_rejection" CHECK("brand_assets"."state" <> 'rejected' OR ("brand_assets"."reviewed_by" IS NOT NULL AND "brand_assets"."review_notes" IS NOT NULL)),
	CONSTRAINT "assets_pending_undecided" CHECK("brand_assets"."state" <> 'pending' OR "brand_assets"."reviewed_at" IS NULL),
	CONSTRAINT "assets_revision" CHECK("brand_assets"."revision" >= 1)
);
--> statement-breakpoint
-- Every existing row is carried over, and nothing is invented for it.
--
-- `brand_assets` has had no writer since it was created in P0.1, so in this
-- codebase's own history the table is empty - but "the table must be empty" is
-- not something a migration may assume about a database it did not create, and
-- the previous draft of this file encoded that assumption by selecting NULL
-- into NOT NULL columns, which aborts on the first pre-existing row. Deleting
-- such a row instead would destroy data. So it is preserved, as exactly what it
-- is: history.
--
--   The columns a submission is made of - the digest, the size, the dimensions,
--   the submitter and the moment - are NULL, because no such fact was ever
--   recorded for these rows and writing a plausible one would fabricate the
--   provenance of an image that might then be shown publicly.
--   `assets_submission_facts` is what makes that safe: a row without those facts
--   may only be `superseded`.
--
--   `state` becomes 'superseded' whatever it was. A legacy row that says
--   'approved' was approved by nothing this codebase can point at, so leaving it
--   approved would publish an image on the strength of a row nobody wrote;
--   leaving it 'pending' would put it in a reviewer's queue with no bytes to
--   look at. Superseded is the honest reading: it is a record of something that
--   existed, not a claim about it. It is also the state the service treats as
--   history - not public, not reviewable, not approvable, not offered as the
--   company's current logo.
--
--   `permission_version`, `approved_by`, `approved_at`, the company, the id, the
--   storage key and the mime type are kept EXACTLY as they were. They are the
--   facts the old table actually recorded, and the id in particular is what
--   keeps `ad_campaigns.asset_id` pointing at a row that exists - which, with
--   foreign keys enforced, is also what lets this transaction commit at all.
--
--   `kind` is 'logo', the only kind this table has ever had a meaning for, and
--   `revision` starts at 1 as every row does.
INSERT INTO `brand_assets`("id", "company_id", "kind", "storage_key", "mime_type", "byte_size", "checksum", "width", "height", "state", "permission_version", "submitted_by", "submitted_at", "reviewed_by", "reviewed_at", "review_notes", "approved_by", "approved_at", "revision", "mutation_id") SELECT "id", "company_id", 'logo', "storage_key", "mime_type", NULL, NULL, NULL, NULL, 'superseded', "permission_version", NULL, NULL, NULL, NULL, NULL, "approved_by", "approved_at", 1, NULL FROM `__old_brand_assets`;--> statement-breakpoint
DROP TABLE `__old_brand_assets`;--> statement-breakpoint
CREATE INDEX `assets_company` ON `brand_assets` (`company_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `assets_storage_key` ON `brand_assets` (`storage_key`) WHERE "brand_assets"."checksum" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `assets_company_pending` ON `brand_assets` (`company_id`) WHERE "brand_assets"."state" = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX `assets_company_approved` ON `brand_assets` (`company_id`) WHERE "brand_assets"."state" = 'approved';

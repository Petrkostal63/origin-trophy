-- Hand-corrected from the generated copy in two ways, both deliberate.
--
-- 1. The generated INSERT selected the NEW columns out of the OLD table, so it
--    could never run at all. The corrected copy below selects what the P0.1
--    table actually has.
-- 2. The whole rebuild runs inside one explicit transaction. A rebuild is a
--    create/copy/drop/rename sequence, and without a transaction a failure part
--    way through leaves the database holding some of it: a stray
--    `__new_brand_assets`, or worse, the moment after `DROP TABLE` and before
--    the rename. `BEGIN`/`COMMIT` makes the whole file all-or-nothing, so a
--    failed apply leaves the schema exactly as it was and can simply be run
--    again.
--
--    `PRAGMA foreign_keys` is a no-op inside a transaction, so it stays outside
--    it, exactly as SQLite's own table-rebuild procedure prescribes and as
--    migration 0005 already does. It is connection-scoped: if this file fails,
--    the transaction rolls back and the next connection starts with foreign
--    keys on regardless. `ad_campaigns.asset_id` references `brand_assets(id)`
--    and every id is preserved unchanged, so no campaign is orphaned; the
--    migration test asserts `PRAGMA foreign_key_check` is empty afterwards.
--
--    A runner that wraps each migration file in a transaction of its own must
--    strip these two statements rather than nest them. No runner applies this
--    chain yet - that is P0.14 - and the requirement is recorded in TASKS.
PRAGMA foreign_keys=OFF;--> statement-breakpoint
BEGIN;--> statement-breakpoint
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
CREATE TABLE `__new_brand_assets` (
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
	CONSTRAINT "assets_approval" CHECK("__new_brand_assets"."state" != 'approved' OR ("__new_brand_assets"."permission_version" IS NOT NULL AND "__new_brand_assets"."approved_by" IS NOT NULL AND "__new_brand_assets"."approved_at" IS NOT NULL)),
	CONSTRAINT "assets_submission_facts" CHECK("__new_brand_assets"."state" = 'superseded' OR ("__new_brand_assets"."byte_size" IS NOT NULL AND "__new_brand_assets"."checksum" IS NOT NULL
      AND "__new_brand_assets"."width" IS NOT NULL AND "__new_brand_assets"."height" IS NOT NULL
      AND "__new_brand_assets"."permission_version" IS NOT NULL AND "__new_brand_assets"."submitted_by" IS NOT NULL
      AND "__new_brand_assets"."submitted_at" IS NOT NULL)),
	CONSTRAINT "assets_kind" CHECK("__new_brand_assets"."kind" IN ('logo')),
	CONSTRAINT "assets_state" CHECK("__new_brand_assets"."state" IN ('pending','approved','rejected','superseded')),
	CONSTRAINT "assets_mime" CHECK("__new_brand_assets"."submitted_at" IS NULL OR "__new_brand_assets"."mime_type" IN ('image/png','image/jpeg','image/webp')),
	CONSTRAINT "assets_bytes" CHECK("__new_brand_assets"."byte_size" > 0 AND "__new_brand_assets"."byte_size" <= 262144),
	CONSTRAINT "assets_checksum" CHECK(length("__new_brand_assets"."checksum") = 64),
	CONSTRAINT "assets_pixels" CHECK("__new_brand_assets"."width" > 0 AND "__new_brand_assets"."height" > 0),
	CONSTRAINT "assets_review_record" CHECK(("__new_brand_assets"."reviewed_by" IS NULL) = ("__new_brand_assets"."reviewed_at" IS NULL)),
	CONSTRAINT "assets_approval_record" CHECK("__new_brand_assets"."submitted_at" IS NULL OR ("__new_brand_assets"."approved_by" IS NULL) = ("__new_brand_assets"."approved_at" IS NULL)),
	CONSTRAINT "assets_approval_decision" CHECK("__new_brand_assets"."submitted_at" IS NULL OR "__new_brand_assets"."approved_at" IS NULL
      OR ("__new_brand_assets"."approved_by" = "__new_brand_assets"."reviewed_by" AND "__new_brand_assets"."approved_at" = "__new_brand_assets"."reviewed_at")),
	CONSTRAINT "assets_rejection" CHECK("__new_brand_assets"."state" <> 'rejected' OR ("__new_brand_assets"."reviewed_by" IS NOT NULL AND "__new_brand_assets"."review_notes" IS NOT NULL)),
	CONSTRAINT "assets_pending_undecided" CHECK("__new_brand_assets"."state" <> 'pending' OR "__new_brand_assets"."reviewed_at" IS NULL),
	CONSTRAINT "assets_revision" CHECK("__new_brand_assets"."revision" >= 1)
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
--   keeps `ad_campaigns.asset_id` pointing at a row that exists.
--
--   `kind` is 'logo', the only kind this table has ever had a meaning for, and
--   `revision` starts at 1 as every row does.
INSERT INTO `__new_brand_assets`("id", "company_id", "kind", "storage_key", "mime_type", "byte_size", "checksum", "width", "height", "state", "permission_version", "submitted_by", "submitted_at", "reviewed_by", "reviewed_at", "review_notes", "approved_by", "approved_at", "revision", "mutation_id") SELECT "id", "company_id", 'logo', "storage_key", "mime_type", NULL, NULL, NULL, NULL, 'superseded', "permission_version", NULL, NULL, NULL, NULL, NULL, "approved_by", "approved_at", 1, NULL FROM `brand_assets`;--> statement-breakpoint
DROP TABLE `brand_assets`;--> statement-breakpoint
ALTER TABLE `__new_brand_assets` RENAME TO `brand_assets`;--> statement-breakpoint
CREATE INDEX `assets_company` ON `brand_assets` (`company_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `assets_storage_key` ON `brand_assets` (`storage_key`) WHERE "brand_assets"."checksum" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `assets_company_pending` ON `brand_assets` (`company_id`) WHERE "brand_assets"."state" = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX `assets_company_approved` ON `brand_assets` (`company_id`) WHERE "brand_assets"."state" = 'approved';--> statement-breakpoint
COMMIT;--> statement-breakpoint
PRAGMA foreign_keys=ON;

import { sql } from "drizzle-orm";
import { blob, check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// `email_verified_at` and `work_email_verified_at` are deliberately distinct
// facts and must never be conflated. The work one asserts that the mailbox was
// proven to belong to the company domain, and `requireVerifiedIdentity` gates
// Business authorization on it; the generic one only asserts that the person
// controls the address they signed up with. Setting the latter must never
// confer the former, or confirming a personal address would silently grant
// company-domain standing.
//
// `lifecycle_state` records WHY an account is not usable; `disabled_at` remains
// the single enforcement flag every existing guard already reads. The two are
// tied together by a CHECK rather than by convention, so a lifecycle change can
// never leave an account that is deactivated but still able to authenticate, and
// no new bypass path is created around the session, token and outbox guards that
// were already reviewed.
//
// The five states, per the reviewer decision for P0.2C slice 2:
//
//   active              - usable.
//   self_deactivated    - the person switched their own account off. Reversible
//                         by password-based reactivation.
//   deletion_requested  - the person asked for deletion. Sessions are revoked and
//                         normal authenticated use is blocked immediately, and
//                         `deletion_requested_at` starts a 30-day grace period
//                         during which reactivation still withdraws it.
//   suspended           - operator/moderation. Deliberately a DISTINCT state that
//                         self-service reactivation can never lift. It has no
//                         writer in this slice, because designing a moderation
//                         workflow is product work.
//   deletion_completed  - reserved terminal state for the later retention/erasure
//                         processor. Nothing in this slice writes it, and nothing
//                         can reactivate out of it.
//
// This is account lifecycle only. `participants.lifecycle_state` is a separate
// column for a separate thing and is not repurposed here.
//
// `deletion_requested_at` is the request timestamp and the start of the grace
// period, never a deletion. Nothing is erased in this slice: the master plan
// requires that deletion never erase financial or audit records that law,
// accounting, fraud prevention or dispute handling requires to be retained, and
// several tables (support_records.supporter_account_id,
// person_participants.owner_account_id, audit_events.actor_id) reference an
// account precisely because those records must survive it. A later erasure job
// may anonymise personal/contact/profile fields once the grace period has passed
// and ownership transfers are resolved; that job is what `deletion_completed`
// exists for.
export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(), provider: text("provider").notNull(), subject: text("subject").notNull(),
  email: text("email").notNull(),
  emailVerifiedAt: integer("email_verified_at"),
  workEmailVerifiedAt: integer("work_email_verified_at"),
  disabledAt: integer("disabled_at"), createdAt: integer("created_at").notNull(),
  // Declared last because the migration adds them with ALTER TABLE ADD COLUMN,
  // which appends; keeping the declaration order identical keeps the schema file
  // and the physical table in step.
  lifecycleState: text("lifecycle_state").notNull().default("active"),
  deletionRequestedAt: integer("deletion_requested_at"),
  // A fresh random value written by whichever lifecycle transition actually
  // commits. It is not an identifier anyone reads or exposes: it exists so the
  // dependent writes in a transition - revoking sessions, closing tokens,
  // cancelling queued mail, the audit event - can be gated on "THIS attempt
  // won" rather than on "the account is now in the target state".
  //
  // Those are different claims. A losing or replayed request finds the target
  // state already true, because the winner put it there, and would otherwise go
  // on to revoke sessions and write a success audit for a transition it did not
  // perform - including a session created after the winner finished. Gating on
  // a per-attempt marker makes that impossible: the loser's UPDATE never lands,
  // so its marker never lands, so none of its dependents apply.
  lifecycleTransitionId: text("lifecycle_transition_id"),
  // Platform role, login name and the admin second factor (migration 0024).
  // Their constraints are triggers rather than CHECKs, because SQLite cannot add
  // a CHECK with ALTER TABLE and rebuilding `accounts` would mean dropping a
  // table half the schema references. See the migration for what they enforce.
  // `totpSecret` holds a sealed envelope, never a usable secret.
  platformRole: text("platform_role").notNull().default("user"),
  username: text("username"),
  totpSecret: text("totp_secret"),
  totpEnrolledAt: integer("totp_enrolled_at"),
  totpLastUsedStep: integer("totp_last_used_step"),
  preferredLocale: text("preferred_locale").notNull().default("en"),
}, t => [uniqueIndex("accounts_provider_subject").on(t.provider,t.subject), uniqueIndex("accounts_email").on(t.email),
  check("accounts_preferred_locale",sql`${t.preferredLocale} IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl')`),
  check("accounts_totp_last_used_step",
    sql`${t.totpLastUsedStep} IS NULL OR (typeof(${t.totpLastUsedStep})='integer' AND ${t.totpLastUsedStep} >= 0)`),
  check("accounts_lifecycle_state",
    sql`${t.lifecycleState} IN ('active','self_deactivated','deletion_requested','suspended','deletion_completed')`),
  // The invariant that matters: a non-active lifecycle state implies the account
  // cannot authenticate. Every guard already written - session resolution, the
  // token CONSUMABLE_GUARD, the outbox drain, requireActiveAccount - reads
  // disabled_at, so tying the state to it means the lifecycle feature adds no
  // path around any of them.
  //
  // The converse (disabled implies a recorded reason) is NOT a CHECK, and
  // deliberately so: SQLite validates a CHECK added with ALTER TABLE ADD COLUMN
  // against existing rows, so the two-way form could only be installed by
  // rebuilding `accounts` - the most heavily referenced table here - and a
  // rebuild has to drop and recreate it inside a migration transaction, where
  // PRAGMA foreign_keys is a no-op. AccountLifecycleService always writes both
  // columns in one statement, so the reason is recorded in practice.
  check("accounts_lifecycle_enforcement",
    sql`${t.lifecycleState} = 'active' OR ${t.disabledAt} IS NOT NULL`),
  // A deletion request without its timestamp would be a grace period with no
  // start, which the reactivation window and any future erasure job both have to
  // measure from.
  check("accounts_deletion_request",
    sql`${t.lifecycleState} <> 'deletion_requested' OR ${t.deletionRequestedAt} IS NOT NULL`),
  // ...and the timestamp cannot linger on an account that is live again. It
  // survives into 'deletion_completed' on purpose, as the record of when the
  // request that led there was made.
  check("accounts_deletion_scope",
    sql`${t.deletionRequestedAt} IS NULL OR ${t.lifecycleState} IN ('deletion_requested','deletion_completed')`)]);

// Per-account notification preferences.
//
// Scope is service/product notifications only. Marketing consent is a different
// fact with different legal weight, lives in `email_consents`, is keyed by
// address rather than account and is opt-in; the master plan requires it to stay
// separate and requires that unsubscribing from it never disables
// security/payment/service mail. Keeping it out of this table is what makes that
// separation structural rather than a rule someone has to remember.
//
// `account_notification_mandatory` is the headline constraint: a row that would
// switch off security, account or payment notification cannot exist at all. The
// service refuses to write one, and the database refuses to hold one.
//
// `payment` and `payout_reminders` are separate categories on purpose. Critical
// money-state notices - payment, refund, chargeback, payout sent/failed/reversed
// - are operationally and legally required and stay mandatory. Payout onboarding
// reminders and similar nudges are engagement, not money state, so they are
// optional. Collapsing the two would have forced a choice between spamming
// people with reminders they cannot switch off and letting them switch off a
// notice that their payout failed.
//
// Absence of a row means the default, so a new account needs no backfill:
// mandatory categories are always enabled, and the optional ones default to
// enabled because the master plan describes them as unsubscribe-style opt-outs.
//
// Categories are a pinned CHECK for the same reason as the credential algorithm:
// widening the taxonomy is a deliberate migration, not a value some caller can
// invent. There is no channel dimension yet - every notification here is mail -
// and adding one later is that same deliberate migration.
export const accountNotificationPreferences = sqliteTable("account_notification_preferences", {
  accountId: text("account_id").notNull().references(()=>accounts.id),
  category: text("category").notNull(),
  state: text("state").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, t => [primaryKey({columns:[t.accountId,t.category]}),
  check("account_notification_category",
    sql`${t.category} IN ('security','account','payment','ranking','support','payout_reminders')`),
  check("account_notification_state",sql`${t.state} IN ('enabled','disabled')`),
  check("account_notification_mandatory",
    sql`${t.state} = 'enabled' OR ${t.category} IN ('ranking','support','payout_reminders')`)]);

// One table for both purposes, with the purpose stored and matched on every
// consumption, so a verification token can never be replayed as a reset token.
// Only the SHA-256 of the secret is stored, exactly as for sessions.
// `request_id` ties a reset token to the queued request that produced it. The
// authoritative idempotency marker is the password_reset_outbox row, which
// commits in the same transaction; this unique index is the second guard. Both
// exist only where a real token was issued, never for an address with no
// account, so de-duplication bookkeeping cannot answer existence questions.
// Nullable because email-verification tokens are not queue-driven, and SQLite
// permits many NULLs under a unique index.
export const authTokens = sqliteTable("auth_tokens", {
  id: text("id").primaryKey(), tokenHash: text("token_hash").notNull(),
  accountId: text("account_id").notNull().references(()=>accounts.id),
  purpose: text("purpose").notNull(), requestId: text("request_id"),
  createdAt: integer("created_at").notNull(), expiresAt: integer("expires_at").notNull(),
  consumedAt: integer("consumed_at"),
}, t => [uniqueIndex("auth_tokens_token").on(t.tokenHash),
  uniqueIndex("auth_tokens_request").on(t.requestId),
  index("auth_tokens_account_purpose").on(t.accountId,t.purpose,t.consumedAt),
  // 'work_email_verification' is a THIRD, separate fact. It proves that a
  // mailbox on a claimed company domain is controlled by this account, which is
  // what gives the account Business standing. It is deliberately not the same
  // purpose as 'email_verification': that one only proves the person controls
  // the address they signed up with, which may be a personal mailbox, and
  // conflating the two would hand company standing to anyone who can read their
  // own inbox. The purpose is matched on every consumption, so neither token can
  // be replayed as the other.
  check("auth_tokens_purpose",
    sql`${t.purpose} IN ('email_verification','password_reset','work_email_verification')`),
  check("auth_tokens_window",sql`${t.expiresAt} > ${t.createdAt}`)]);

// Password material lives beside the account rather than on it, so that a query
// selecting an account cannot accidentally carry the hash into a log or a
// response. The iteration floor is enforced here as well as in code: a
// misconfigured deployment must not be able to persist a weak credential.
export const accountCredentials = sqliteTable("account_credentials", {
  accountId: text("account_id").primaryKey().references(()=>accounts.id),
  algorithm: text("algorithm").notNull(), iterations: integer("iterations").notNull(),
  salt: text("salt").notNull(), hash: text("hash").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, t => [check("account_credentials_algorithm",
    sql`${t.algorithm} IN ('pbkdf2-sha256','scrypt-v1')`),
  // The cost column means whatever the algorithm says it means - PBKDF2's
  // iteration count, scrypt's N - so it is bounded per algorithm. The floor
  // stops a misconfiguration persisting a weak credential; the ceiling stops a
  // stored or mistyped value turning one sign-in into a resource-exhaustion
  // outage, because scrypt's memory and time are both linear in N. The code
  // enforces both as well; this is the copy that a write bypassing the code
  // still has to satisfy.
  //
  // scrypt-v1's cost is one value, not a range. The working set is 128 * N * r,
  // so N=16384 at r=8 is 16 MiB, and a Worker isolate has 128 MiB for everything
  // it does across concurrent requests. A wider bound would admit rows that
  // could never be derived - the earlier ceiling of 1048576 was 1 GiB - and a
  // ceiling nothing can run is no guard at all. A costlier configuration is a
  // scrypt-v2 with its own measurement, never a number read back from a row.
  check("account_credentials_iterations",
    sql`(${t.algorithm} = 'pbkdf2-sha256' AND ${t.iterations} BETWEEN 210000 AND 4000000)
      OR (${t.algorithm} = 'scrypt-v1' AND ${t.iterations} = 16384)`)]);

// The cookie carries "<id>.<secret>". Only the secret's SHA-256 is stored, so a
// database disclosure yields no usable session. The id is a non-secret handle,
// which keeps the lookup indexed and lets the secret comparison be constant time.
export const authSessions = sqliteTable("auth_sessions", {
  id: text("id").primaryKey(), tokenHash: text("token_hash").notNull(),
  accountId: text("account_id").notNull().references(()=>accounts.id),
  createdAt: integer("created_at").notNull(), expiresAt: integer("expires_at").notNull(),
  lastSeenAt: integer("last_seen_at").notNull(),
  revokedAt: integer("revoked_at"), revokedReason: text("revoked_reason"),
}, t => [uniqueIndex("auth_sessions_token").on(t.tokenHash),
  index("auth_sessions_account").on(t.accountId,t.expiresAt),
  check("auth_sessions_window",sql`${t.expiresAt} > ${t.createdAt}`),
  check("auth_sessions_revocation",sql`(${t.revokedAt} IS NULL) = (${t.revokedReason} IS NULL)`)]);

// Durable delivery record for auth mail, written in the SAME transaction as the
// token and the audit event it belongs to. That atomicity is the point: without
// it a crash between "token row exists" and "mail actually sent" leaves the
// request looking processed while nothing was ever delivered, and the queue's
// own retry is suppressed by the token row itself.
//
// One table serves both password reset and email verification. They had
// identical durability requirements, so a second parallel table would have been
// a divergent copy of machinery that already passed review - and two copies drift.
// `purpose` keeps the two logical streams apart.
//
// The sealed envelope columns hold encrypted material, never a plaintext link.
// They exist so a retry can resend the SAME link instead of minting a second
// token. delivery_key is stable across retries so the mail provider can
// deduplicate an accept-then-crash.
export const authMailOutbox = sqliteTable("auth_mail_outbox", {
  id: text("id").primaryKey(), requestId: text("request_id").notNull(),
  purpose: text("purpose").notNull(),
  accountId: text("account_id").notNull().references(()=>accounts.id),
  tokenId: text("token_id").notNull(), recipientEmail: text("recipient_email").notNull(),
  deliveryKey: text("delivery_key").notNull(),
  envelopeVersion: text("envelope_version").notNull(), envelopeKeyId: text("envelope_key_id").notNull(),
  envelopeNonce: text("envelope_nonce").notNull(), envelopeCiphertext: text("envelope_ciphertext").notNull(),
  state: text("state").notNull().default("pending"), attempts: integer("attempts").notNull().default(0),
  lastErrorAt: integer("last_error_at"), deliveredAt: integer("delivered_at"),
  providerMessageId: text("provider_message_id"),
  // The versioned template the accepted message was rendered from (P0.4), so a
  // sent row names the exact wording it carried. Null until accepted.
  templateVersion: text("template_version"),
  // What the provider later reported about the accepted message (P0.4
  // webhooks): sent, delivery_delayed, delivered, failed, bounced, suppressed
  // or complained. `state` stays about our side (was it accepted); this is
  // about theirs. Null until the first report. Checked in code rather than by
  // a table constraint, so adding it did not rebuild this table on D1.
  deliveryStatus: text("delivery_status"),
  deliveryStatusAt: integer("delivery_status_at"),
  createdAt: integer("created_at").notNull(), updatedAt: integer("updated_at").notNull(),
  locale: text("locale").notNull().default("en"),
}, t => [uniqueIndex("auth_mail_outbox_request").on(t.requestId),
  uniqueIndex("auth_mail_outbox_delivery_key").on(t.deliveryKey),
  index("auth_mail_outbox_pending").on(t.state,t.createdAt),
  index("auth_mail_outbox_provider_message").on(t.providerMessageId),
  check("auth_mail_outbox_locale",sql`${t.locale} IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl')`),
  check("auth_mail_outbox_purpose",
    sql`${t.purpose} IN ('password_reset','email_verification','work_email_verification')`),
  check("auth_mail_outbox_state",sql`${t.state} IN ('pending','delivered','failed','expired','cancelled')`),
  check("auth_mail_outbox_attempts",sql`${t.attempts} >= 0`),
  check("auth_mail_outbox_delivered",sql`${t.state} != 'delivered' OR ${t.deliveredAt} IS NOT NULL`)]);

// Every verified mail-provider webhook event, once (P0.4). The primary key is
// the provider's own event id (Svix `svix-id`), so a retried or replayed
// delivery of the same event is recognised and changes nothing. It keeps what
// the event says about delivery and nothing about the person: no address, no
// subject.
export const mailWebhookEvents = sqliteTable("mail_webhook_events", {
  id: text("id").primaryKey(), provider: text("provider").notNull(), eventType: text("event_type").notNull(),
  providerMessageId: text("provider_message_id"),
  // The outbox row the event is about, when there is one.
  outboxId: text("outbox_id"),
  occurredAt: integer("occurred_at"), receivedAt: integer("received_at").notNull(),
  // Only the bounce classification (type, subType), when there is one.
  detailsJson: text("details_json"),
}, t => [index("mail_webhook_events_message").on(t.providerMessageId),
  check("mail_webhook_events_provider",sql`${t.provider} IN ('resend')`)]);

// Addresses the provider reported as undeliverable or unwanted (P0.4). A hard
// bounce or a provider suppression stops transactional mail to the address;
// a complaint is recorded for the marketing path and does not block account
// or security mail. Lifting an entry is operator work (P0.7).
export const mailSuppressions = sqliteTable("mail_suppressions", {
  email: text("email").primaryKey(), reason: text("reason").notNull(),
  sourceEventId: text("source_event_id").notNull(), createdAt: integer("created_at").notNull(),
}, t => [check("mail_suppressions_reason",sql`${t.reason} IN ('bounced','suppressed','complained')`)]);

// Mail about a Business application (P0.4 slice 5): received, changes
// requested, approved, rejected. Each row is projected from one committed
// `application.transition` audit event, and the event id is unique here, so
// projecting again never mails twice, and no mail exists for a transition that
// did not commit. The row holds what the message is rendered from (company
// name, the reviewer's notes), fixed at projection, so a retry sends the same
// bytes under the same idempotency key. No token or secret is involved, so
// nothing is sealed.
export const applicationMailOutbox = sqliteTable("application_mail_outbox", {
  id: text("id").primaryKey(), eventId: text("event_id").notNull(),
  applicationId: text("application_id").notNull(), companyId: text("company_id").notNull(),
  accountId: text("account_id").notNull(), purpose: text("purpose").notNull(),
  recipientEmail: text("recipient_email").notNull(), companyName: text("company_name").notNull(),
  notes: text("notes"), deliveryKey: text("delivery_key").notNull(),
  state: text("state").notNull().default("pending"), attempts: integer("attempts").notNull().default(0),
  lastErrorAt: integer("last_error_at"), deliveredAt: integer("delivered_at"),
  providerMessageId: text("provider_message_id"), templateVersion: text("template_version"),
  deliveryStatus: text("delivery_status"), deliveryStatusAt: integer("delivery_status_at"),
  eventAt: integer("event_at").notNull(),
  createdAt: integer("created_at").notNull(), updatedAt: integer("updated_at").notNull(),
  locale: text("locale").notNull().default("en"),
}, t => [uniqueIndex("application_mail_outbox_event").on(t.eventId),
  uniqueIndex("application_mail_outbox_delivery_key").on(t.deliveryKey),
  index("application_mail_outbox_pending").on(t.state,t.createdAt),
  index("application_mail_outbox_provider_message").on(t.providerMessageId),
  check("application_mail_outbox_locale",sql`${t.locale} IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl')`),
  check("application_mail_outbox_purpose",
    sql`${t.purpose} IN ('application_received','application_changes_requested','application_approved','application_rejected')`),
  check("application_mail_outbox_state",sql`${t.state} IN ('pending','delivered','failed','cancelled')`),
  check("application_mail_outbox_attempts",sql`${t.attempts} >= 0`),
  check("application_mail_outbox_delivered",sql`${t.state} != 'delivered' OR ${t.deliveredAt} IS NOT NULL`)]);

// Payment and support mail (P0.4, migration 0038): projected from committed
// `payment_events` (lib/email/payment-mail.ts). (event id, purpose) is unique,
// so projecting again never mails twice. Company name and the formatted amount
// are fixed at projection, so a retry sends the same bytes.
export const paymentMailOutbox = sqliteTable("payment_mail_outbox", {
  id: text("id").primaryKey(), eventId: text("event_id").notNull(),
  orderId: text("order_id").notNull(), companyId: text("company_id").notNull(),
  accountId: text("account_id").notNull(), mode: text("mode").notNull(), purpose: text("purpose").notNull(),
  recipientEmail: text("recipient_email").notNull(), companyName: text("company_name").notNull(),
  amountText: text("amount_text").notNull(), deliveryKey: text("delivery_key").notNull(),
  state: text("state").notNull().default("pending"), attempts: integer("attempts").notNull().default(0),
  lastErrorAt: integer("last_error_at"), deliveredAt: integer("delivered_at"),
  providerMessageId: text("provider_message_id"), templateVersion: text("template_version"),
  deliveryStatus: text("delivery_status"), deliveryStatusAt: integer("delivery_status_at"),
  eventAt: integer("event_at").notNull(),
  createdAt: integer("created_at").notNull(), updatedAt: integer("updated_at").notNull(),
  locale: text("locale").notNull().default("en"),
}, t => [uniqueIndex("payment_mail_outbox_event").on(t.eventId,t.purpose),
  uniqueIndex("payment_mail_outbox_delivery_key").on(t.deliveryKey),
  index("payment_mail_outbox_pending").on(t.state,t.createdAt),
  index("payment_mail_outbox_provider_message").on(t.providerMessageId),
  check("payment_mail_outbox_mode",sql`${t.mode} IN ('test','live')`),
  check("payment_mail_outbox_purpose",sql`${t.purpose} IN ('payment_confirmed','support_topup_confirmed','payment_refunded')`),
  check("payment_mail_outbox_state",sql`${t.state} IN ('pending','delivered','failed','cancelled')`),
  check("payment_mail_outbox_attempts",sql`${t.attempts} >= 0`),
  check("payment_mail_outbox_delivered",sql`${t.state} != 'delivered' OR ${t.deliveredAt} IS NOT NULL`),
  check("payment_mail_outbox_locale",sql`${t.locale} IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl')`)]);

// Ranking movement mail (P0.4, migration 0039): projected from rank events in
// `participant_events` (lib/email/ranking-mail.ts), one row per (event, member).
// Rows not sent because of the per-company rate limit or a preference stay as
// 'skipped' with their reason.
export const rankingMailOutbox = sqliteTable("ranking_mail_outbox", {
  id: text("id").primaryKey(), eventId: text("event_id").notNull(), universeId: text("universe_id").notNull(),
  participantId: text("participant_id").notNull(), companyId: text("company_id").notNull(),
  accountId: text("account_id").notNull(), mode: text("mode").notNull(), purpose: text("purpose").notNull(),
  recipientEmail: text("recipient_email").notNull(), companyName: text("company_name").notNull(),
  position: integer("position"), deliveryKey: text("delivery_key").notNull(),
  state: text("state").notNull().default("pending"), skipReason: text("skip_reason"),
  attempts: integer("attempts").notNull().default(0),
  lastErrorAt: integer("last_error_at"), deliveredAt: integer("delivered_at"),
  providerMessageId: text("provider_message_id"), templateVersion: text("template_version"),
  deliveryStatus: text("delivery_status"), deliveryStatusAt: integer("delivery_status_at"),
  eventAt: integer("event_at").notNull(),
  createdAt: integer("created_at").notNull(), updatedAt: integer("updated_at").notNull(),
  locale: text("locale").notNull().default("en"),
}, t => [uniqueIndex("ranking_mail_outbox_event").on(t.eventId,t.accountId),
  uniqueIndex("ranking_mail_outbox_delivery_key").on(t.deliveryKey),
  index("ranking_mail_outbox_pending").on(t.state,t.createdAt),
  index("ranking_mail_outbox_recent").on(t.companyId,t.accountId,t.eventAt),
  index("ranking_mail_outbox_provider_message").on(t.providerMessageId),
  check("ranking_mail_outbox_mode",sql`${t.mode} IN ('test','live')`),
  check("ranking_mail_outbox_purpose",sql`${t.purpose} IN ('ranking_overtaken','ranking_entered_top_three','ranking_new_number_one','ranking_left_top_three')`),
  check("ranking_mail_outbox_state",sql`${t.state} IN ('pending','delivered','failed','cancelled','skipped')`),
  check("ranking_mail_outbox_skip",sql`(${t.state} = 'skipped') = (${t.skipReason} IS NOT NULL)`),
  check("ranking_mail_outbox_skip_reason",sql`${t.skipReason} IS NULL OR ${t.skipReason} IN ('rate_limited','preference_off','no_position')`),
  check("ranking_mail_outbox_sendable",sql`${t.state} IN ('skipped','cancelled') OR ${t.position} IS NOT NULL`),
  check("ranking_mail_outbox_attempts",sql`${t.attempts} >= 0`),
  check("ranking_mail_outbox_delivered",sql`${t.state} != 'delivered' OR ${t.deliveredAt} IS NOT NULL`),
  check("ranking_mail_outbox_locale",sql`${t.locale} IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl')`)]);

// Persistent rate-limit counters. A purely in-memory limiter would reset on
// every isolate recycle and would not be shared between them, so it cannot
// protect anything on a serverless edge runtime.
//
// The key is always a hash, never a raw address or mailbox, so the table cannot
// be read back as a list of who tried what.
export const rateLimits = sqliteTable("rate_limits", {
  keyHash: text("key_hash").primaryKey(),
  windowStart: integer("window_start").notNull(),
  count: integer("count").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, t => [index("rate_limits_expiry").on(t.expiresAt),
  check("rate_limits_count",sql`${t.count} >= 0`),
  check("rate_limits_window",sql`${t.expiresAt} > ${t.windowStart}`)]);

export const companies = sqliteTable("companies", {
  id: text("id").primaryKey(), slug: text("slug").notNull(), name: text("name").notNull(),
  legalName: text("legal_name").notNull(), registrationNumber: text("registration_number").notNull(),
  domain: text("domain").notNull(), country: text("country").notNull(), sector: text("sector").notNull(),
  summary: text("summary").notNull().default(""),
  // Nullable, unlike the columns above: it was never collected before this
  // column existed, and there is no honest value to backfill for a row that
  // never recorded one. Validated as a full http(s) address at draft-save time
  // (`websiteSchema` in lib/business/onboarding.ts) before it is ever copied
  // here, the same division of labor the sibling `website` column on
  // `business_application_drafts` already uses - so, like that column, this one
  // carries no CHECK of its own.
  website: text("website"),
  verification: text("verification", {enum:["pending","verified","rejected","suspended"]}).notNull().default("pending"),
  rankingEligible: integer("ranking_eligible", {mode:"boolean"}).notNull().default(false),
  createdAt: integer("created_at").notNull(),
}, t => [uniqueIndex("companies_slug").on(t.slug), uniqueIndex("companies_domain").on(t.domain),
  check("companies_verification",sql`${t.verification} IN ('pending','verified','rejected','suspended')`)]);

// Canonical identity shared by the Business launch and the future People vertical.
// Vertical-specific legal/profile data remains in its own table and rankings always
// select an explicit universe, so Business and People can never mix implicitly.
export const participants = sqliteTable("participants", {
  id: text("id").primaryKey(),
  type: text("type", {enum:["business","person"]}).notNull(),
  slug: text("slug").notNull(), displayName: text("display_name").notNull(),
  country: text("country").notNull(), category: text("category").notNull(),
  lifecycleState: text("lifecycle_state").notNull().default("draft"),
  publicationState: text("publication_state").notNull().default("private"),
  verificationState: text("verification_state").notNull().default("pending"),
  moderationState: text("moderation_state").notNull().default("clear"),
  rankingEligible: integer("ranking_eligible", {mode:"boolean"}).notNull().default(false),
  createdAt: integer("created_at").notNull(), updatedAt: integer("updated_at").notNull(),
}, t => [uniqueIndex("participants_slug").on(t.slug), index("participants_universe_state").on(t.type,t.publicationState,t.rankingEligible),
  check("participants_type",sql`${t.type} IN ('business','person')`),
  check("participants_lifecycle",sql`${t.lifecycleState} IN ('draft','active','suspended','retired')`),
  check("participants_publication",sql`${t.publicationState} IN ('private','review','published')`),
  check("participants_verification",sql`${t.verificationState} IN ('pending','verified','rejected','suspended')`),
  check("participants_moderation",sql`${t.moderationState} IN ('clear','review','blocked')`)]);

export const businessParticipants = sqliteTable("business_participants", {
  participantId: text("participant_id").primaryKey().references(()=>participants.id),
  companyId: text("company_id").notNull().references(()=>companies.id),
}, t => [uniqueIndex("business_participants_company").on(t.companyId)]);

export const personParticipants = sqliteTable("person_participants", {
  participantId: text("participant_id").primaryKey().references(()=>participants.id),
  ownerAccountId: text("owner_account_id").references(()=>accounts.id),
  representationState: text("representation_state").notNull().default("unverified"),
}, t => [uniqueIndex("person_participants_owner").on(t.ownerAccountId).where(sql`${t.ownerAccountId} IS NOT NULL`),
  check("person_representation",sql`${t.representationState} IN ('unverified','self_verified','representative_verified','rejected')`)]);

export const rankingUniverses = sqliteTable("ranking_universes", {
  id: text("id").primaryKey(), key: text("key").notNull(),
  participantType: text("participant_type", {enum:["business","person"]}).notNull(),
  campaignId: text("campaign_id").notNull(), mode: text("mode").notNull(),
  currency: text("currency").notNull(), state: text("state").notNull().default("draft"),
  tieBreakRule: text("tie_break_rule").notNull().default("earliest_attainment"),
  createdAt: integer("created_at").notNull(),
}, t => [uniqueIndex("ranking_universes_key").on(t.key),
  uniqueIndex("ranking_universes_scope").on(t.participantType,t.campaignId,t.mode,t.currency),
  check("ranking_universes_type",sql`${t.participantType} IN ('business','person')`),
  check("ranking_universes_mode",sql`${t.mode} IN ('test','live')`),
  check("ranking_universes_state",sql`${t.state} IN ('draft','hidden','published','closed')`),
  check("ranking_universes_tie_break",sql`${t.tieBreakRule} = 'earliest_attainment'`)]);

export const featureFlags = sqliteTable("feature_flags", {
  key: text("key").primaryKey(), enabled: integer("enabled", {mode:"boolean"}).notNull().default(false),
  configJson: text("config_json").notNull().default("{}"), updatedAt: integer("updated_at").notNull(),
});

export const memberships = sqliteTable("memberships", {
  companyId: text("company_id").notNull().references(()=>companies.id),
  accountId: text("account_id").notNull().references(()=>accounts.id),
  role: text("role",{enum:["owner","admin","viewer"]}).notNull(),
  createdAt: integer("created_at").notNull(),
}, t=>[primaryKey({columns:[t.companyId,t.accountId]}),index("memberships_account").on(t.accountId),
  check("memberships_role",sql`${t.role} IN ('owner','admin','viewer')`)]);

// The resumable Business application, before it becomes a company.
//
// This is deliberately NOT the `applications` table. That one, and the
// `companies`/`participants`/`memberships` rows beside it, are the record of a
// real claimed business and are created together, in one transaction, once the
// data is complete and the claim is proven. Writing partial, unproven,
// half-typed company data into those tables so a form could resume would put
// rows that are not a real business into the same tables the public board and
// the ranking universes read from. The master plan is explicit that production
// must never present unreal participants, so the half-finished form lives here
// instead and materialises there exactly once.
//
// Every collected field is nullable, because the point is to survive the person
// closing the browser halfway through. Validation of an individual field happens
// when it is saved; completeness is only required at submission.
//
// `work_email` is a separate address from `accounts.email`, by founder decision.
// The account identity may be a personal mailbox; Business standing comes from
// proving control of a mailbox on the claimed company domain. The CHECK ties the
// address to the domain so the two can never drift apart in storage, and the
// service re-derives the domain from the address rather than trusting the pair.
export const businessApplicationDrafts = sqliteTable("business_application_drafts",{
  id:text("id").primaryKey(),
  accountId:text("account_id").notNull().references(()=>accounts.id),
  legalName:text("legal_name"), displayName:text("display_name"),
  domain:text("domain"), workEmail:text("work_email"),
  country:text("country"), sector:text("sector"),
  website:text("website"), summary:text("summary"),
  // `companies.registration_number` is NOT NULL, so materialising a company
  // needs it. Slice 1 did not collect it and `companyApplicationSchema` has
  // always required it; this is where the two are reconciled.
  registrationNumber:text("registration_number"),
  attestedAt:integer("attested_at"), attestationVersion:text("attestation_version"),
  // unverified -> pending (a token exists) -> verified, or -> manual_review when
  // the automatic path cannot work. manual_review is a request for a human, not
  // a grant: it never by itself confers standing.
  workEmailState:text("work_email_state").notNull().default("unverified"),
  workEmailVerifiedAt:integer("work_email_verified_at"),
  manualReviewReason:text("manual_review_reason"),
  // The identity of the CLAIM, as opposed to the identity of the draft. A fresh
  // random value is rolled whenever what is being claimed changes - the domain,
  // the work address, or a fall back to manual review.
  //
  // Without it, a token is only bound to an account, and the account is not what
  // is being proved. A worker that read company A, then had the applicant switch
  // the draft to company B before its transaction ran, would mint a token for
  // A's mailbox and mark B pending; whoever controls A's mailbox could then
  // verify B. Every step of the claim - queueing, minting, and consuming - is
  // conditional on this exact value, so a claim can only ever be proved by a
  // token minted for that same claim.
  // Set exactly once, when the draft becomes a real company. Both together or
  // neither: the draft is the form, the company is the record it became, and a
  // draft that points at no company has not been submitted.
  submittedAt:integer("submitted_at"),
  companyId:text("company_id").references(()=>companies.id),
  claimGenerationId:text("claim_generation_id").notNull(),
  // The one token currently outstanding for the generation above, written by the
  // worker and cleared whenever the generation is rolled. Consumption matches on
  // it, which is what stops a token minted for an older claim from resolving the
  // current one.
  claimTokenId:text("claim_token_id"),
  revision:integer("revision").notNull().default(1),
  createdAt:integer("created_at").notNull(), updatedAt:integer("updated_at").notNull(),
},t=>[uniqueIndex("business_drafts_account").on(t.accountId),
  check("business_drafts_work_email_state",
    sql`${t.workEmailState} IN ('unverified','pending','verified','manual_review')`),
  // Verified and its timestamp exist together or not at all. This table is
  // created fresh, so the two-way form is installable here.
  check("business_drafts_verified",
    sql`(${t.workEmailState} = 'verified') = (${t.workEmailVerifiedAt} IS NOT NULL)`),
  // A work email can only ever be stored on the domain it claims.
  check("business_drafts_work_email_domain",
    sql`${t.workEmail} IS NULL OR (${t.domain} IS NOT NULL AND ${t.workEmail} LIKE '%@' || ${t.domain})`),
  // Standing cannot be claimed without an address to have proved.
  check("business_drafts_verified_needs_email",
    sql`${t.workEmailState} = 'unverified' OR ${t.workEmail} IS NOT NULL`),
  check("business_drafts_manual_reason",
    sql`${t.workEmailState} <> 'manual_review' OR ${t.manualReviewReason} IS NOT NULL`),
  check("business_drafts_attestation",
    sql`(${t.attestedAt} IS NULL) = (${t.attestationVersion} IS NULL)`),
  // A token can only be outstanding for a claim that is actually in flight or
  // already proved; it must never survive a reset back to unverified.
  check("business_drafts_claim_token",
    sql`${t.claimTokenId} IS NULL OR ${t.workEmailState} IN ('pending','verified')`),
  check("business_drafts_submitted",
    sql`(${t.submittedAt} IS NULL) = (${t.companyId} IS NULL)`),
  // A draft can only have become a company on the strength of a proved claim.
  check("business_drafts_submitted_verified",
    sql`${t.submittedAt} IS NULL OR ${t.workEmailState} = 'verified'`),
  check("business_drafts_revision",sql`${t.revision} >= 1`)]);

// Company-scoped Business standing: the proof that THIS account controls a
// mailbox on THIS company's domain.
//
// `accounts.work_email_verified_at` is one timestamp per account, and slice 1
// clears it whenever the person changes the claim on their draft. That is safe
// only while nothing has been materialised - the moment a company exists, an
// account that goes on to claim a second company would otherwise lose its
// standing for the first one. So the proof moves here at materialisation, keyed
// by company and account, and company authorization reads it rather than the
// account-level timestamp.
//
// The account-level column stays as the draft-time fact. It is what says "this
// account has proved some work mailbox", which is what gates starting a claim;
// it is no longer what says "this account may act for that company".
export const businessWorkEmailClaims = sqliteTable("business_work_email_claims",{
  companyId:text("company_id").notNull().references(()=>companies.id),
  accountId:text("account_id").notNull().references(()=>accounts.id),
  domain:text("domain").notNull(),
  workEmail:text("work_email").notNull(),
  verifiedAt:integer("verified_at").notNull(),
  createdAt:integer("created_at").notNull(),
},t=>[primaryKey({columns:[t.companyId,t.accountId]}),
  index("business_claims_account").on(t.accountId),
  // The same rule the draft carries: an address only ever stands for the domain
  // it is on.
  check("business_claims_domain",sql`${t.workEmail} LIKE '%@' || ${t.domain}`)]);

export const applications = sqliteTable("applications",{
  id:text("id").primaryKey(), companyId:text("company_id").notNull().references(()=>companies.id),
  applicantId:text("applicant_id").notNull().references(()=>accounts.id),
  state:text("state").notNull().default("draft"), attestedAt:integer("attested_at"),
  termsVersion:text("terms_version"), revision:integer("revision").notNull().default(1),
  mutationId:text("mutation_id"),
  updatedAt:integer("updated_at").notNull(),
},t=>[uniqueIndex("applications_company").on(t.companyId),
  check("applications_state",sql`${t.state} IN ('draft','submitted','under_review','accepted','rejected','changes_requested')`)]);

// What a reviewer asked the applicant to change, in the reviewer's own words.
//
// The notes cannot live only in `audit_events`. That table is an append-only
// record of what happened, read by operators; this is a message the APPLICANT
// has to be able to read and act on, and "your application needs changes" with
// no reason attached is a dead end rather than a review step. It is written in
// the same transaction as the `changes_requested` transition, so there is no
// moment in which the state exists without the reason for it.
//
// One application can be sent back more than once, so this is a table rather
// than a column, and the rounds are kept. At most one may be outstanding at a
// time, which the partial unique index enforces: two open change requests would
// make "the thing you must fix" ambiguous.
//
// `requested_revision` and `resolved_revision` record the application revision
// at each end, so it is always answerable which submission a round was about.
export const applicationChangeRequests = sqliteTable("application_change_requests",{
  id:text("id").primaryKey(),
  applicationId:text("application_id").notNull().references(()=>applications.id),
  companyId:text("company_id").notNull().references(()=>companies.id),
  reviewerId:text("reviewer_id").notNull().references(()=>accounts.id),
  notes:text("notes").notNull(),
  requestedAt:integer("requested_at").notNull(),
  requestedRevision:integer("requested_revision").notNull(),
  resolvedAt:integer("resolved_at"),
  resolvedRevision:integer("resolved_revision"),
},t=>[index("change_requests_application").on(t.applicationId),
  // At most one outstanding round per application.
  uniqueIndex("change_requests_outstanding").on(t.applicationId).where(sql`${t.resolvedAt} IS NULL`),
  // A change request the applicant cannot act on is not a change request. The
  // service asks for the same minimum; the CHECK is what makes it true of the
  // stored row rather than of one code path.
  check("change_requests_notes",sql`length(trim(${t.notes})) >= 20 AND length(${t.notes}) <= 2000`),
  check("change_requests_resolution",sql`(${t.resolvedAt} IS NULL) = (${t.resolvedRevision} IS NULL)`)]);

// The explicit, versioned acceptance of the Business participation terms, one
// row per submission round.
//
// Append-only, and a table rather than a column, for the same reason
// `application_change_requests` is: a single overwritten timestamp on
// `applications` cannot answer "which version did they accept when they sent
// this back for review the second time?". Every submission and every
// resubmission records its own row, so each round is evidenced on its own.
// `applications.terms_version` is kept in step with the latest of them - it is
// written by the same statement, from the same constant - so anything already
// reading that column keeps working and cannot disagree with the rows here.
//
// `mutation_id` is the identity of the winning submission mutation. The row is
// INSERTed conditionally on an `applications` row carrying exactly that value,
// inside the submission's own transaction, so an acceptance exists only where a
// submission actually happened, and a losing, stale or replayed attempt records
// nothing. The unique index on it is that invariant stated in the database
// rather than in the service.
//
// `application_revision` is the revision the winning submission produced, and
// the unique index over (application, revision) is what makes "one acceptance
// per round" true of the stored rows.
//
// Nothing here is a secret: a version string, a timestamp, and the identifiers
// of the application and the account that accepted it.
export const applicationTermsAcceptances = sqliteTable("application_terms_acceptances",{
  id:text("id").primaryKey(),
  applicationId:text("application_id").notNull().references(()=>applications.id),
  companyId:text("company_id").notNull().references(()=>companies.id),
  // The authenticated account that accepted, taken from the session server-side
  // and never from the request body.
  accountId:text("account_id").notNull().references(()=>accounts.id),
  termsVersion:text("terms_version").notNull(),
  applicationRevision:integer("application_revision").notNull(),
  acceptedAt:integer("accepted_at").notNull(),
  mutationId:text("mutation_id").notNull(),
},t=>[index("terms_acceptances_application").on(t.applicationId,t.acceptedAt),
  uniqueIndex("terms_acceptances_round").on(t.applicationId,t.applicationRevision),
  uniqueIndex("terms_acceptances_mutation").on(t.mutationId),
  // An acceptance of nothing is not an acceptance. Same bound the submission
  // service checks, made true of the row rather than of one code path.
  check("terms_acceptances_version",
    sql`length(trim(${t.termsVersion})) > 0 AND length(${t.termsVersion}) <= 100`)]);

export const verificationChecks = sqliteTable("verification_checks",{
  id:text("id").primaryKey(), companyId:text("company_id").notNull().references(()=>companies.id),
  kind:text("kind").notNull(), status:text("status").notNull(), providerReference:text("provider_reference"),
  reviewerId:text("reviewer_id").references(()=>accounts.id), notes:text("notes").notNull().default(""),
  createdAt:integer("created_at").notNull(),
},t=>[index("verification_company").on(t.companyId)]);

export const pricingVersions=sqliteTable("pricing_versions",{
  id:text("id").primaryKey(), campaignId:text("campaign_id").notNull(), configJson:text("config_json").notNull(),
  active:integer("active",{mode:"boolean"}).notNull().default(false), createdAt:integer("created_at").notNull(),
},t=>[uniqueIndex("pricing_active_campaign").on(t.campaignId).where(sql`${t.active} = 1`)]);

// An order settles against the canonical participant it credits, so a future
// Person order needs no parallel payment model. `company_id` remains only as
// Business-specific reporting detail and is nullable for that reason.
export const paymentOrders=sqliteTable("payment_orders",{
  id:text("id").primaryKey(),
  participantId:text("participant_id").notNull().references(()=>participants.id),
  companyId:text("company_id").references(()=>companies.id),
  campaignId:text("campaign_id").notNull(), mode:text("mode").notNull(),
  kind:text("kind").notNull(), amountMinor:integer("amount_minor").notNull(),
  supportMinor:integer("support_minor").notNull(), currency:text("currency").notNull(),
  pricingVersionId:text("pricing_version_id").notNull().references(()=>pricingVersions.id),
  pricingTierId:text("pricing_tier_id").notNull(), providerCheckoutId:text("provider_checkout_id"),
  // When the provider closed this order's unpaid checkout (0030).
  providerClosedAt:integer("provider_closed_at"),
  createdAt:integer("created_at").notNull(), expiresAt:integer("expires_at").notNull(),
},t=>[uniqueIndex("orders_checkout").on(t.providerCheckoutId),index("orders_company").on(t.companyId),
  index("orders_participant").on(t.participantId),
  index("orders_holds").on(t.campaignId,t.mode,t.kind,t.expiresAt),
  check("orders_mode",sql`${t.mode} IN ('test','live')`),
  check("orders_kind",sql`${t.kind} IN ('entry','topup','advertising','games')`),
  check("orders_money",sql`${t.amountMinor} > 0 AND ${t.supportMinor} >= 0 AND ${t.supportMinor} <= ${t.amountMinor}`)]);

export const paymentEvents=sqliteTable("payment_events",{
  id:text("id").primaryKey(), providerEventId:text("provider_event_id").notNull(),
  orderId:text("order_id").notNull().references(()=>paymentOrders.id),
  sequence:integer("sequence").notNull(), kind:text("kind").notNull(),
  confirmedMinor:integer("confirmed_minor").notNull(), reversedMinor:integer("reversed_minor").notNull(),
  occurredAt:integer("occurred_at").notNull(), recordedAt:integer("recorded_at").notNull(),
  payloadHash:text("payload_hash").notNull(),
  // Taken back by disputes LOST, as of this state (0031); see lib/business/checkout.ts.
  lostMinor:integer("lost_minor").notNull().default(0),
},t=>[uniqueIndex("events_provider_id").on(t.providerEventId),uniqueIndex("events_order_sequence").on(t.orderId,t.sequence),
  check("events_kind",sql`${t.kind} IN ('confirmed','refunded','disputed','reinstated')`),
  check("events_money",sql`${t.confirmedMinor} >= 0 AND ${t.reversedMinor} >= 0 AND ${t.reversedMinor} <= ${t.confirmedMinor}`),
  check("events_lost",sql`${t.lostMinor} >= 0`)]);

// The payment terms a member accepted for one order (P0.5 checkout, 0029).
export const paymentTermsAcceptances=sqliteTable("payment_terms_acceptances",{
  orderId:text("order_id").primaryKey().references(()=>paymentOrders.id),
  accountId:text("account_id").notNull().references(()=>accounts.id),
  companyId:text("company_id").notNull().references(()=>companies.id),
  termsVersion:text("terms_version").notNull(), acceptedAt:integer("accepted_at").notNull(),
},t=>[index("payment_terms_account").on(t.accountId,t.acceptedAt)]);
// The payment terms a person accepted for an order (migration 0047, lib/people/checkout.ts).
export const personPaymentTermsAcceptances=sqliteTable("person_payment_terms_acceptances",{
  orderId:text("order_id").primaryKey().references(()=>paymentOrders.id),
  accountId:text("account_id").notNull().references(()=>accounts.id),
  termsVersion:text("terms_version").notNull(), acceptedAt:integer("accepted_at").notNull(),
},t=>[index("person_payment_terms_account").on(t.accountId,t.acceptedAt)]);

// A support record describes the commercial relationship. It is not a wallet
// balance and it does not by itself grant rank credit; confirmed ledger entries do.
export const supportRecords=sqliteTable("support_records",{
  id:text("id").primaryKey(), universeId:text("universe_id").notNull().references(()=>rankingUniverses.id),
  recipientParticipantId:text("recipient_participant_id").notNull().references(()=>participants.id),
  supporterAccountId:text("supporter_account_id").references(()=>accounts.id),
  supporterParticipantId:text("supporter_participant_id").references(()=>participants.id),
  source:text("source").notNull(), orderId:text("order_id").references(()=>paymentOrders.id),
  grossMinor:integer("gross_minor").notNull(), currency:text("currency").notNull(),
  state:text("state").notNull().default("pending"), createdAt:integer("created_at").notNull(),
  updatedAt:integer("updated_at").notNull(),
},t=>[uniqueIndex("support_records_order").on(t.orderId),index("support_records_recipient").on(t.universeId,t.recipientParticipantId,t.state),
  check("support_records_source",sql`${t.source} IN ('self','third_party','operator_migration')`),
  check("support_records_state",sql`${t.state} IN ('pending','confirmed','partially_reversed','reversed','disputed')`),
  check("support_records_money",sql`${t.grossMinor} > 0`)]);

// Append-only accounting facts. Categories are intentionally separate so ranking,
// future rewards, provider fees and other revenue can be reconciled independently.
export const commercialLedgerEntries=sqliteTable("commercial_ledger_entries",{
  id:text("id").primaryKey(), idempotencyKey:text("idempotency_key").notNull(),
  supportId:text("support_id").references(()=>supportRecords.id),
  orderId:text("order_id").references(()=>paymentOrders.id),
  paymentEventId:text("payment_event_id").references(()=>paymentEvents.id),
  participantId:text("participant_id").references(()=>participants.id),
  category:text("category").notNull(), direction:text("direction").notNull(),
  amountMinor:integer("amount_minor").notNull(), currency:text("currency").notNull(),
  effectiveAt:integer("effective_at").notNull(), createdAt:integer("created_at").notNull(),
  metadataJson:text("metadata_json").notNull().default("{}"),
},t=>[uniqueIndex("commercial_ledger_idempotency").on(t.idempotencyKey),
  index("commercial_ledger_support").on(t.supportId,t.effectiveAt),
  index("commercial_ledger_participant").on(t.participantId,t.category,t.effectiveAt),
  check("commercial_ledger_category",sql`${t.category} IN ('gross_support','eligible_rank_credit','reward_liability','platform_revenue','processor_fee','reserve','refund','chargeback','advertising_revenue','games_revenue')`),
  check("commercial_ledger_direction",sql`${t.direction} IN ('credit','debit')`),
  check("commercial_ledger_money",sql`${t.amountMinor} > 0`)]);

// No split is assumed. A future founder-approved reward policy must be explicitly
// versioned and activated before any reward liability can be created.
export const rewardPolicyVersions=sqliteTable("reward_policy_versions",{
  id:text("id").primaryKey(), universeId:text("universe_id").references(()=>rankingUniverses.id),
  configJson:text("config_json").notNull(), active:integer("active",{mode:"boolean"}).notNull().default(false),
  createdAt:integer("created_at").notNull(),
},t=>[uniqueIndex("reward_policy_active_universe").on(t.universeId).where(sql`${t.active} = 1`)]);

export const participantEvents=sqliteTable("participant_events",{
  id:text("id").primaryKey(), participantId:text("participant_id").notNull().references(()=>participants.id),
  universeId:text("universe_id").references(()=>rankingUniverses.id), kind:text("kind").notNull(),
  deduplicationKey:text("deduplication_key").notNull(), payloadJson:text("payload_json").notNull().default("{}"),
  occurredAt:integer("occurred_at").notNull(), createdAt:integer("created_at").notNull(),
},t=>[uniqueIndex("participant_events_deduplication").on(t.deduplicationKey),index("participant_events_timeline").on(t.participantId,t.occurredAt),
  check("participant_events_kind",sql`${t.kind} IN ('participant_created','participant_approved','founder_joined','support_created','support_confirmed','support_reversed','rank_changed','participant_overtaken','entered_top_10','left_top_10','entered_top_3','left_top_3','new_number_one','podium_changed','highest_rank_reached','share_created')`)]);

export const foundingEntries=sqliteTable("founding_entries",{
  companyId:text("company_id").notNull().references(()=>companies.id), campaignId:text("campaign_id").notNull(),
  mode:text("mode").notNull(), ordinal:integer("ordinal").notNull(), confirmedAt:integer("confirmed_at").notNull(),
  orderId:text("order_id").notNull().references(()=>paymentOrders.id),
  foundingTen:integer("founding_ten",{mode:"boolean"}).notNull(),
},t=>[primaryKey({columns:[t.companyId,t.campaignId,t.mode]}),
  uniqueIndex("founding_ordinal").on(t.campaignId,t.mode,t.ordinal),index("founding_order").on(t.orderId),
  check("founding_positive",sql`${t.ordinal}>0`)]);

/**
 * The company's logo, and the decision about whether it may be shown.
 *
 * The table is from P0.1 and had no writer until this slice. It kept four facts
 * - the company, an opaque storage key, the mime type and an approval state
 * guarded by `assets_approval` - and everything a submission and a review
 * actually need was missing, so the columns below are added by a rebuild rather
 * than by a writer inventing them. `assets_approval` itself is carried over
 * unchanged: it is the reviewed constraint that says an approved asset always
 * names the permission it was approved under, who approved it and when.
 *
 * The facts a submission carries are NULLABLE columns with a state CHECK rather
 * than NOT NULL columns, and that is the whole difference between a migration
 * that is safe to run twice on a database somebody else's hand touched and one
 * that is safe only on an empty table. A row that predates this slice has no
 * digest, no dimensions, no submitter and no moment of submission, and there is
 * no honest value to write into those columns for it - inventing one would
 * fabricate the provenance of something that might then be shown publicly.
 * `assets_submission_facts` therefore demands every one of them from any row in
 * a state a person can act on, and permits their absence only in `superseded`,
 * which is where migration 0016 parks the legacy rows: kept, never public, never
 * reviewable, never approvable.
 *
 * `storage_key` is derived by the server from the company and the asset id and
 * is unique. It is never a value a caller supplies: a caller-chosen key is a
 * caller-chosen path into the object store, which is how one company overwrites
 * another company's logo.
 *
 * The bytes are not here. They live behind the storage port in
 * `lib/business/brand-storage.ts`, keyed by `storage_key`; `checksum`,
 * `byte_size`, `width` and `height` are the facts about them that a decision has
 * to be made against, and `checksum` is the asset identity a reviewer's approval
 * is pinned to, so a replacement uploaded between reading and deciding cannot be
 * approved unseen.
 *
 * Four states, and the two partial unique indexes are the point of them:
 *
 *   pending     - submitted, waiting for a reviewer. At most one per company:
 *                 two would make "the logo you are being asked about" ambiguous.
 *   approved    - may be rendered publicly. At most one per company, because the
 *                 public surface asks for "the" logo.
 *   rejected    - refused, with the reviewer's reason attached, so the applicant
 *                 is not left guessing.
 *   superseded  - replaced by a newer submission, or by a newer approval, and
 *                 the one state legacy history is allowed to sit in. Kept rather
 *                 than deleted: an approved asset was published under a recorded
 *                 permission, and that record has to survive the replacement.
 */
export const brandAssets=sqliteTable("brand_assets",{
  id:text("id").primaryKey(),companyId:text("company_id").notNull().references(()=>companies.id),
  kind:text("kind").notNull().default("logo"),
  storageKey:text("storage_key").notNull(),mimeType:text("mime_type").notNull(),
  // Nullable in the column, required by `assets_submission_facts` in every state
  // a person can act on. See the note above: the alternative is a migration that
  // can only run on an empty table.
  byteSize:integer("byte_size"),checksum:text("checksum"),
  width:integer("width"),height:integer("height"),
  state:text("state").notNull().default("pending"),
  // Every asset this service writes records the version of the in-product
  // confirmation its uploader gave, so an asset nobody confirmed anything about
  // cannot be pending, rejected or approved. It is not a legal document version
  // - see BRAND_ASSET_PERMISSION_VERSION.
  permissionVersion:text("permission_version"),
  submittedBy:text("submitted_by").references(()=>accounts.id),
  submittedAt:integer("submitted_at"),
  // The decision, whichever way it went. `approved_by`/`approved_at` stay the
  // approval fact the P0.1 CHECK is written against and are tied to the decision
  // below, so the two can never describe different people or different moments.
  reviewedBy:text("reviewed_by").references(()=>accounts.id),
  reviewedAt:integer("reviewed_at"),reviewNotes:text("review_notes"),
  approvedBy:text("approved_by").references(()=>accounts.id),approvedAt:integer("approved_at"),
  revision:integer("revision").notNull().default(1),
  // Written by whichever attempt actually wins the decision update, exactly as
  // on `applications`: the audit row and the supersession of the previous
  // approved asset are gated on "THIS attempt won", never on the resulting
  // state, which a loser would find already true.
  mutationId:text("mutation_id"),
},t=>[index("assets_company").on(t.companyId),
  // Unique over every row this codebase writes. Legacy rows are excluded rather
  // than trusted: their keys were never minted by `brandAssetStorageKey`, and a
  // duplicate among them would otherwise make the migration fail on data it did
  // not create.
  uniqueIndex("assets_storage_key").on(t.storageKey).where(sql`${t.checksum} IS NOT NULL`),
  uniqueIndex("assets_company_pending").on(t.companyId).where(sql`${t.state} = 'pending'`),
  uniqueIndex("assets_company_approved").on(t.companyId).where(sql`${t.state} = 'approved'`),
  check("assets_approval",sql`${t.state} != 'approved' OR (${t.permissionVersion} IS NOT NULL AND ${t.approvedBy} IS NOT NULL AND ${t.approvedAt} IS NOT NULL)`),
  // Everything a submission is made of, demanded by the state rather than by the
  // column, so preserved history may lack it and nothing actionable may.
  check("assets_submission_facts",
    sql`${t.state} = 'superseded' OR (${t.byteSize} IS NOT NULL AND ${t.checksum} IS NOT NULL
      AND ${t.width} IS NOT NULL AND ${t.height} IS NOT NULL
      AND ${t.permissionVersion} IS NOT NULL AND ${t.submittedBy} IS NOT NULL
      AND ${t.submittedAt} IS NOT NULL)`),
  check("assets_kind",sql`${t.kind} IN ('logo')`),
  check("assets_state",sql`${t.state} IN ('pending','approved','rejected','superseded')`),
  // The renderable types, pinned in the database as well as in the sniffer. SVG
  // is deliberately absent: it is a script-bearing document, not a picture, and
  // serving one from our own origin would be stored cross-site scripting.
  //
  // `submitted_at IS NULL` is the marker for preserved P0.1 history throughout
  // the three CHECKs below. The P0.1 table constrained none of this, so a
  // legacy row can be any shape at all; holding it to rules it was never
  // written under would make the migration abort on data it did not create,
  // which is the same trap as assuming the table is empty. Preserved rows are
  // held to being superseded - never public, never reviewable, never approvable
  // - and every row this service writes is held to all of it.
  check("assets_mime",
    sql`${t.submittedAt} IS NULL OR ${t.mimeType} IN ('image/png','image/jpeg','image/webp')`),
  check("assets_bytes",sql`${t.byteSize} > 0 AND ${t.byteSize} <= 262144`),
  check("assets_checksum",sql`length(${t.checksum}) = 64`),
  check("assets_pixels",sql`${t.width} > 0 AND ${t.height} > 0`),
  check("assets_review_record",sql`(${t.reviewedBy} IS NULL) = (${t.reviewedAt} IS NULL)`),
  check("assets_approval_record",
    sql`${t.submittedAt} IS NULL OR (${t.approvedBy} IS NULL) = (${t.approvedAt} IS NULL)`),
  // An approval IS a review decision, so it cannot name a different reviewer or
  // a different moment than the decision it belongs to.
  check("assets_approval_decision",
    sql`${t.submittedAt} IS NULL OR ${t.approvedAt} IS NULL
      OR (${t.approvedBy} = ${t.reviewedBy} AND ${t.approvedAt} = ${t.reviewedAt})`),
  // A refusal the applicant cannot read is not a refusal.
  check("assets_rejection",
    sql`${t.state} <> 'rejected' OR (${t.reviewedBy} IS NOT NULL AND ${t.reviewNotes} IS NOT NULL)`),
  // ...and a pending asset is one nobody has decided on yet.
  check("assets_pending_undecided",sql`${t.state} <> 'pending' OR ${t.reviewedAt} IS NULL`),
  check("assets_revision",sql`${t.revision} >= 1`)]);

/**
 * The stored bytes, behind the storage port rather than in front of it.
 *
 * The master plan puts approved/queued assets in provider-neutral object
 * storage. No object-storage provider is onboarded in this phase and onboarding
 * one is not this slice's work, so the port's first adapter keeps the bytes in
 * the same database, which is what makes the object and the `brand_assets` row
 * commit together instead of leaving a row pointing at bytes that were never
 * written. An external adapter implements the same port later and keeps the same
 * server-derived key.
 *
 * `checksum` and `byte_size` are stored beside the bytes as well as on the asset
 * row on purpose: the row says what was reviewed, the object says what is
 * actually stored, and the read path refuses to serve bytes whose digest does
 * not match the asset that was approved.
 */
export const brandAssetObjects=sqliteTable("brand_asset_objects",{
  storageKey:text("storage_key").primaryKey(),
  contentType:text("content_type").notNull(),
  byteSize:integer("byte_size").notNull(),
  checksum:text("checksum").notNull(),
  bytes:blob("bytes").notNull(),
  createdAt:integer("created_at").notNull(),
},t=>[check("brand_objects_type",sql`${t.contentType} IN ('image/png','image/jpeg','image/webp')`),
  check("brand_objects_bytes",sql`${t.byteSize} > 0 AND ${t.byteSize} <= 262144`),
  check("brand_objects_checksum",sql`length(${t.checksum}) = 64`)]);

export const adPlacements=sqliteTable("ad_placements",{
  id:text("id").primaryKey(),name:text("name").notNull(),surface:text("surface").notNull(),
  priceMinor:integer("price_minor").notNull(),currency:text("currency").notNull(),
  startsAt:integer("starts_at").notNull(),endsAt:integer("ends_at").notNull(),
  active:integer("active",{mode:"boolean"}).notNull().default(false),disclosure:text("disclosure").notNull(),
},t=>[check("placements_window",sql`${t.endsAt}>${t.startsAt} AND ${t.priceMinor}>=0`)]);

export const adCampaigns=sqliteTable("ad_campaigns",{
  id:text("id").primaryKey(),placementId:text("placement_id").notNull().references(()=>adPlacements.id),
  companyId:text("company_id").notNull().references(()=>companies.id),
  assetId:text("asset_id").notNull().references(()=>brandAssets.id),
  orderId:text("order_id").references(()=>paymentOrders.id), destination:text("destination").notNull(),
  state:text("state").notNull().default("pending"),startsAt:integer("starts_at").notNull(),endsAt:integer("ends_at").notNull(),
  // Migration 0048 (lib/ads/inventory.ts); state and destination rules are triggers there.
  headline:text("headline").notNull().default(""),paymentReference:text("payment_reference"),
  reviewReason:text("review_reason"),reviewedAt:integer("reviewed_at"),
  createdAt:integer("created_at").notNull().default(0),updatedAt:integer("updated_at").notNull().default(0),
},t=>[index("campaigns_placement_window").on(t.placementId,t.startsAt,t.endsAt)]);

// Ad impressions and clicks per campaign and UTC day (migration 0048): counts only, no visitor data.
export const adStats=sqliteTable("ad_stats",{
  campaignId:text("campaign_id").notNull().references(()=>adCampaigns.id),day:text("day").notNull(),
  impressions:integer("impressions").notNull().default(0),clicks:integer("clicks").notNull().default(0),
},t=>[primaryKey({columns:[t.campaignId,t.day]}),
  check("ad_stats_counts",sql`${t.impressions} >= 0 AND ${t.clicks} >= 0 AND length(${t.day}) = 10`)]);

export const auditEvents=sqliteTable("audit_events",{
  id:text("id").primaryKey(),actorId:text("actor_id"),action:text("action").notNull(),
  targetId:text("target_id").notNull(),detailsJson:text("details_json").notNull(),createdAt:integer("created_at").notNull(),
},t=>[index("audit_target").on(t.targetId,t.createdAt),
  // Readers that follow one kind of event over time, such as the application
  // mail projector (P0.4).
  index("audit_action_time").on(t.action,t.createdAt)]);

export const outbox=sqliteTable("outbox",{
  id:text("id").primaryKey(),deduplicationKey:text("deduplication_key").notNull(),
  kind:text("kind").notNull(),payloadJson:text("payload_json").notNull(),
  state:text("state").notNull().default("pending"),createdAt:integer("created_at").notNull(),
},t=>[uniqueIndex("outbox_deduplication").on(t.deduplicationKey)]);

export const emailConsents=sqliteTable("email_consents",{
  id:text("id").primaryKey(),accountId:text("account_id").references(()=>accounts.id),
  email:text("email").notNull(),purpose:text("purpose").notNull(),status:text("status").notNull(),
  policyVersion:text("policy_version").notNull(),source:text("source").notNull(),
  grantedAt:integer("granted_at"),revokedAt:integer("revoked_at"),createdAt:integer("created_at").notNull(),
},t=>[uniqueIndex("email_consents_identity_purpose").on(t.email,t.purpose),index("email_consents_account").on(t.accountId),
  check("email_consents_purpose",sql`${t.purpose} IN ('transactional','newsletter')`),
  check("email_consents_status",sql`${t.status} IN ('pending','granted','revoked')`),
  check("email_consents_timestamps",sql`(${t.status} != 'granted' OR ${t.grantedAt} IS NOT NULL) AND (${t.status} != 'revoked' OR ${t.revokedAt} IS NOT NULL)`)]);

export const analyticsEvents=sqliteTable("analytics_events",{
  id:text("id").primaryKey(),name:text("name").notNull(),companyId:text("company_id"),
  campaignId:text("campaign_id"),createdAt:integer("created_at").notNull(),
},t=>[index("analytics_name_time").on(t.name,t.createdAt)]);

export const webhookInbox=sqliteTable("webhook_inbox",{
  providerEventId:text("provider_event_id").primaryKey(),type:text("type").notNull(),
  objectId:text("object_id").notNull(),mode:text("mode").notNull(),
  payloadHash:text("payload_hash").notNull(),createdAt:integer("created_at").notNull(),
  receivedAt:integer("received_at").notNull(),state:text("state").notNull().default("pending"),
},t=>[check("inbox_mode",sql`${t.mode} IN ('test','live')`),index("inbox_pending").on(t.state,t.receivedAt)]);

export const platformRoles=sqliteTable("platform_roles",{
  accountId:text("account_id").notNull().references(()=>accounts.id),
  role:text("role").notNull(),createdAt:integer("created_at").notNull(),
},t=>[primaryKey({columns:[t.accountId,t.role]}),check("platform_role",sql`${t.role} IN ('reviewer','operator')`)]);

// An operator's approval for a company to check out again after a LOST bank
// dispute (0031). One per lost-dispute order; it clears that dispute only.
export const companyReentryApprovals=sqliteTable("company_reentry_approvals",{
  disputeOrderId:text("dispute_order_id").notNull().references(()=>paymentOrders.id),
  lostMinor:integer("lost_minor").notNull(),
  companyId:text("company_id").notNull().references(()=>companies.id),
  approvedBy:text("approved_by").notNull().references(()=>accounts.id),
  approvedAt:integer("approved_at").notNull(), note:text("note").notNull(),
},t=>[primaryKey({columns:[t.disputeOrderId,t.lostMinor]}),index("reentry_company").on(t.companyId),check("reentry_lost",sql`${t.lostMinor} > 0`),check("reentry_note",sql`length(${t.note}) BETWEEN 1 AND 2000`)]);

// An operator's time-limited exception to the daily cap on successful top-ups (0032).
export const companyTopupCapExceptions=sqliteTable("company_topup_cap_exceptions",{
  id:text("id").primaryKey(),companyId:text("company_id").notNull().references(()=>companies.id),
  cap:integer("cap").notNull(),startsAt:integer("starts_at").notNull(),endsAt:integer("ends_at").notNull(),
  grantedBy:text("granted_by").notNull().references(()=>accounts.id),
  note:text("note").notNull(),createdAt:integer("created_at").notNull(),
},t=>[index("topup_cap_exc_company").on(t.companyId,t.endsAt),check("topup_cap_exc_cap",sql`${t.cap} BETWEEN 4 AND 20`),
  check("topup_cap_exc_window",sql`${t.endsAt} > ${t.startsAt} AND ${t.endsAt} - ${t.startsAt} <= 604800000`),
  check("topup_cap_exc_note",sql`length(${t.note}) BETWEEN 1 AND 2000`)]);

/** Complete wire bytes, encrypted; immutable after the first writer wins. */
export const mailProviderRequests=sqliteTable("mail_provider_requests",{
  deliveryKey:text("delivery_key").primaryKey(),purpose:text("purpose").notNull(),
  rendererVersion:text("renderer_version").notNull(),
  envelopeVersion:text("envelope_version"),envelopeKeyId:text("envelope_key_id"),
  envelopeNonce:text("envelope_nonce"),envelopeCiphertext:text("envelope_ciphertext"),
  createdAt:integer("created_at").notNull(),
},t=>[
  check("mail_provider_renderer",sql`${t.rendererVersion} IN ('v1','current')`),
  check("mail_provider_envelope",sql`(
    ${t.envelopeVersion} IS NULL AND ${t.envelopeKeyId} IS NULL AND ${t.envelopeNonce} IS NULL AND ${t.envelopeCiphertext} IS NULL
  ) OR (
    ${t.envelopeVersion} IS NOT NULL AND ${t.envelopeKeyId} IS NOT NULL AND ${t.envelopeNonce} IS NOT NULL AND ${t.envelopeCiphertext} IS NOT NULL
  )`),
]);

// Transaction-local browser mutation assertions; successful batches retain no rows.
export const mutationAuthorizationGuards=sqliteTable("mutation_authorization_guards",{
  id:text("id").primaryKey(),allowed:integer("allowed").notNull(),
},t=>[check("mutation_authorization_allowed",sql`${t.allowed} = 1`)]);

// Launch waitlist (migration 0033). One row per normalized address, so a repeated
// sign-up is idempotent. The row keeps the consent that was given: when, the
// version of the consent text that was shown, and in which locale. `status`
// reaches 'confirmed' only through the double opt-in link. The confirmation
// secret is stored as a hash; `unsubscribe_token` is a stable random capability
// that can only unsubscribe its own row, kept as is because every later message
// to the address has to carry the same link.
export const waitlistSignups=sqliteTable("waitlist_signups",{
  id:text("id").primaryKey(),emailNormalized:text("email_normalized").notNull(),email:text("email").notNull(),
  kind:text("kind").notNull(),companyName:text("company_name"),locale:text("locale").notNull().default("en"),
  consentTextVersion:text("consent_text_version").notNull(),consentedAt:integer("consented_at").notNull(),
  status:text("status").notNull().default("pending"),
  confirmRequestedAt:integer("confirm_requested_at").notNull(),confirmProjectedAt:integer("confirm_projected_at"),
  confirmTokenHash:text("confirm_token_hash"),confirmExpiresAt:integer("confirm_expires_at"),
  confirmedAt:integer("confirmed_at"),unsubscribeToken:text("unsubscribe_token").notNull(),
  unsubscribedAt:integer("unsubscribed_at"),
  pendingKind:text("pending_kind"),pendingCompanyName:text("pending_company_name"),
  pendingLocale:text("pending_locale"),pendingConsentTextVersion:text("pending_consent_text_version"),
  pendingConsentedAt:integer("pending_consented_at"),
  createdAt:integer("created_at").notNull(),updatedAt:integer("updated_at").notNull(),
},t=>[uniqueIndex("waitlist_signups_email").on(t.emailNormalized),
  uniqueIndex("waitlist_signups_unsubscribe_token").on(t.unsubscribeToken),
  index("waitlist_signups_confirmed_at").on(t.confirmedAt),
  index("waitlist_signups_pending").on(t.status,t.confirmRequestedAt),
  check("waitlist_signups_kind",sql`${t.kind} IN ('company','individual')`),
  check("waitlist_signups_status",sql`${t.status} IN ('pending','confirmed','unsubscribed')`),
  check("waitlist_signups_locale",sql`${t.locale} IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl')`),
  check("waitlist_signups_company_name",sql`${t.companyName} IS NULL OR (${t.kind} = 'company' AND length(${t.companyName}) BETWEEN 1 AND 120)`),
  check("waitlist_signups_normalized",sql`${t.emailNormalized} = lower(${t.emailNormalized}) AND length(${t.emailNormalized}) BETWEEN 3 AND 254`),
  check("waitlist_signups_confirmed",sql`${t.status} != 'confirmed' OR ${t.confirmedAt} IS NOT NULL`),
  check("waitlist_signups_unsubscribed",sql`${t.status} != 'unsubscribed' OR ${t.unsubscribedAt} IS NOT NULL`)]);

// Double opt-in confirmation mail. The link is sealed, as in `auth_mail_outbox`;
// the delivery key is unique per request generation (signup + requested_at), so
// a retry repeats the same message and a re-request is a new, rate-limited one.
export const waitlistMailOutbox=sqliteTable("waitlist_mail_outbox",{
  id:text("id").primaryKey(),signupId:text("signup_id").notNull().references(()=>waitlistSignups.id),
  requestedAt:integer("requested_at").notNull(),purpose:text("purpose").notNull(),
  recipientEmail:text("recipient_email").notNull(),locale:text("locale").notNull().default("en"),
  deliveryKey:text("delivery_key").notNull(),
  envelopeVersion:text("envelope_version").notNull(),envelopeKeyId:text("envelope_key_id").notNull(),
  envelopeNonce:text("envelope_nonce").notNull(),envelopeCiphertext:text("envelope_ciphertext").notNull(),
  state:text("state").notNull().default("pending"),attempts:integer("attempts").notNull().default(0),
  lastErrorAt:integer("last_error_at"),deliveredAt:integer("delivered_at"),
  providerMessageId:text("provider_message_id"),templateVersion:text("template_version"),
  deliveryStatus:text("delivery_status"),deliveryStatusAt:integer("delivery_status_at"),
  createdAt:integer("created_at").notNull(),updatedAt:integer("updated_at").notNull(),
},t=>[uniqueIndex("waitlist_mail_outbox_delivery_key").on(t.deliveryKey),
  uniqueIndex("waitlist_mail_outbox_generation").on(t.signupId,t.requestedAt),
  index("waitlist_mail_outbox_pending").on(t.state,t.createdAt),
  index("waitlist_mail_outbox_provider_message").on(t.providerMessageId),
  check("waitlist_mail_outbox_purpose",sql`${t.purpose} IN ('newsletter_confirmation')`),
  check("waitlist_mail_outbox_state",sql`${t.state} IN ('pending','delivered','failed','cancelled','expired')`),
  check("waitlist_mail_outbox_attempts",sql`${t.attempts} >= 0`),
  check("waitlist_mail_outbox_delivered",sql`${t.state} != 'delivered' OR ${t.deliveredAt} IS NOT NULL`)]);

// When each launch milestone was first reached (migration 0033). `reached_at` is
// taken from the real data (the confirmation time of the Nth company or sign-up),
// `recorded_at` is when an operator's page first saw it. One row per milestone
// for ever: recording is INSERT OR IGNORE and audited under a fixed event id.
export const launchMilestones=sqliteTable("launch_milestones",{
  id:text("id").primaryKey(),kind:text("kind").notNull(),threshold:integer("threshold").notNull(),
  reachedAt:integer("reached_at").notNull(),reachedCount:integer("reached_count").notNull(),
  recordedAt:integer("recorded_at").notNull(),recordedBy:text("recorded_by").references(()=>accounts.id),
},t=>[check("launch_milestones_kind",sql`${t.kind} IN ('founding_ten_full','companies','price_change','waitlist')`),
  check("launch_milestones_threshold",sql`${t.threshold} > 0`),
  check("launch_milestones_count",sql`${t.reachedCount} >= ${t.threshold}`)]);

// People name reservations (migration 0034). A private claim on the public
// display name an adult will use on the People board once its payments open: one
// active reservation per account and per folded name; the first 100 get the
// non-ranking Founding Member ordinal, never reissued. No rank, support or payment.
export const personNameReservations=sqliteTable("person_name_reservations",{
  id:text("id").primaryKey(),accountId:text("account_id").notNull().references(()=>accounts.id),
  displayName:text("display_name").notNull(),nameKey:text("name_key").notNull(),
  adultAttestedAt:integer("adult_attested_at").notNull(),foundingOrdinal:integer("founding_ordinal"),
  createdAt:integer("created_at").notNull(),releasedAt:integer("released_at"),
},t=>[uniqueIndex("person_name_reservations_account").on(t.accountId).where(sql`${t.releasedAt} IS NULL`),
  uniqueIndex("person_name_reservations_key").on(t.nameKey).where(sql`${t.releasedAt} IS NULL`),
  uniqueIndex("person_name_reservations_founding").on(t.foundingOrdinal).where(sql`${t.foundingOrdinal} IS NOT NULL`),
  check("person_name_reservations_name",sql`length(${t.displayName}) BETWEEN 2 AND 40 AND length(${t.nameKey}) BETWEEN 2 AND 40`),
  check("person_name_reservations_founding",sql`${t.foundingOrdinal} IS NULL OR ${t.foundingOrdinal} BETWEEN 1 AND 100`),
]);

// People profiles (migration 0045, lib/people/profile.ts): one per account, public only once approved.
export const personProfiles=sqliteTable("person_profiles",{
  accountId:text("account_id").primaryKey().references(()=>accounts.id),
  reservationId:text("reservation_id").notNull().references(()=>personNameReservations.id),
  displayName:text("display_name").notNull(),country:text("country").notNull(),category:text("category").notNull(),
  adultAttestedAt:integer("adult_attested_at").notNull(),selfAttestedAt:integer("self_attested_at").notNull(),
  state:text("state").notNull().default("pending"),revision:integer("revision").notNull().default(1),
  reviewReason:text("review_reason"),reviewedBy:text("reviewed_by"),reviewedAt:integer("reviewed_at"),reviewMutationId:text("review_mutation_id"),approvedDay:text("approved_day"),
  createdAt:integer("created_at").notNull(),updatedAt:integer("updated_at").notNull(),
},t=>[index("person_profiles_queue").on(t.state,t.updatedAt),index("person_profiles_approved_day").on(t.approvedDay),
  check("person_profiles_state",sql`${t.state} IN ('pending','approved','rejected','verification_required')`),
  check("person_profiles_country",sql`length(${t.country}) = 2`),
  check("person_profiles_category",sql`${t.category} IN ('creator','sport','music','art','business','science','other')`),
  check("person_profiles_approved",sql`${t.state} != 'approved' OR (${t.reviewedBy} IS NOT NULL AND ${t.approvedDay} IS NOT NULL)`)]);

// People portraits (migration 0046, lib/people/portrait.ts): one per account, public only once approved.
export const personPortraits=sqliteTable("person_portraits",{
  id:text("id").primaryKey(),accountId:text("account_id").notNull().references(()=>accounts.id),
  mimeType:text("mime_type").notNull(),width:integer("width").notNull(),height:integer("height").notNull(),
  byteSize:integer("byte_size").notNull(),checksum:text("checksum").notNull(),bytes:blob("bytes").notNull(),
  state:text("state").notNull().default("pending"),reviewReason:text("review_reason"),reviewedBy:text("reviewed_by"),
  reviewedAt:integer("reviewed_at"),reviewMutationId:text("review_mutation_id"),rightsAttestedAt:integer("rights_attested_at").notNull(),
  createdAt:integer("created_at").notNull(),updatedAt:integer("updated_at").notNull(),
},t=>[uniqueIndex("person_portraits_account").on(t.accountId),index("person_portraits_queue").on(t.state,t.updatedAt),
  check("person_portraits_state",sql`${t.state} IN ('pending','approved','rejected')`),
  check("person_portraits_type",sql`${t.mimeType} IN ('image/png','image/jpeg','image/webp')`),
  check("person_portraits_size",sql`${t.byteSize} BETWEEN 1 AND 262144 AND length(${t.bytes}) = ${t.byteSize}`)]);

// Sign-in with Google and Apple (migration 0035). A provider's stable subject
// belongs to one account; an in-flight sign-in is one single-use state row.
export const accountIdentities=sqliteTable("account_identities",{
  provider:text("provider").notNull(),subject:text("subject").notNull(),
  accountId:text("account_id").notNull().references(()=>accounts.id),
  email:text("email"),createdAt:integer("created_at").notNull(),
},t=>[primaryKey({columns:[t.provider,t.subject]}),index("account_identities_account").on(t.accountId),
  check("account_identities_provider",sql`${t.provider} IN ('google','apple')`)]);
export const oauthStates=sqliteTable("oauth_states",{
  state:text("state").primaryKey(),provider:text("provider").notNull(),nonce:text("nonce").notNull(),
  verifier:text("verifier").notNull(),bindingHash:text("binding_hash").notNull(),
  createdAt:integer("created_at").notNull(),expiresAt:integer("expires_at").notNull(),
},t=>[index("oauth_states_expiry").on(t.expiresAt),check("oauth_states_provider",sql`${t.provider} IN ('google','apple')`)]);

// A company's own profile (migration 0036): why it is here, a description and
// validated links (lib/business/profile.ts). Written by its representatives.
export const companyProfiles=sqliteTable("company_profiles",{
  companyId:text("company_id").primaryKey().references(()=>companies.id),
  whyHere:text("why_here").notNull().default(""),about:text("about").notNull().default(""),
  linksJson:text("links_json").notNull().default("[]"),
  updatedBy:text("updated_by").notNull().references(()=>accounts.id),updatedAt:integer("updated_at").notNull(),
  hiddenAt:integer("hidden_at"),hiddenBy:text("hidden_by"),hiddenReason:text("hidden_reason"),
},t=>[check("company_profiles_lengths",sql`length(${t.whyHere})<=160 AND length(${t.about})<=2000 AND length(${t.linksJson})<=4000`)]);

// Claims and counts automatic review runs (migration 0037, lib/business/auto-review-sweep.ts).
export const autoReviewRuns=sqliteTable("auto_review_runs",{
  applicationId:text("application_id").primaryKey().references(()=>applications.id),
  attempts:integer("attempts").notNull(),lastStartedAt:integer("last_started_at").notNull(),
},t=>[check("auto_review_runs_attempts",sql`${t.attempts} BETWEEN 1 AND 10`)]);

// Daily operations alert to the founder (migration 0040, lib/email/ops-alert.ts).
export const opsAlerts = sqliteTable("ops_alerts", {
  day: text("day").primaryKey(), summary: text("summary").notNull(),
  state: text("state").notNull().default("pending"), attempts: integer("attempts").notNull().default(0),
  providerMessageId: text("provider_message_id"),
  createdAt: integer("created_at").notNull(), updatedAt: integer("updated_at").notNull(),
}, t => [check("ops_alerts_day",sql`length(${t.day}) IN (10,12)`),
  check("ops_alerts_state",sql`${t.state} IN ('pending','sent','failed')`),
  check("ops_alerts_attempts",sql`${t.attempts} >= 0`)]);

// Listing notice to the company's own domain after a domain-basis automatic
// approval (migration 0041, lib/email/listing-notice.ts). One row per company.
export const listingNoticeOutbox = sqliteTable("listing_notice_outbox", {
  id: text("id").primaryKey(), companyId: text("company_id").notNull(), applicationId: text("application_id").notNull(),
  recipientEmail: text("recipient_email").notNull(), companyName: text("company_name").notNull(), domain: text("domain").notNull(),
  state: text("state").notNull().default("pending"), attempts: integer("attempts").notNull().default(0),
  lastErrorAt: integer("last_error_at"), deliveredAt: integer("delivered_at"), providerMessageId: text("provider_message_id"),
  deliveryStatus: text("delivery_status"), deliveryStatusAt: integer("delivery_status_at"),
  eventAt: integer("event_at").notNull(), createdAt: integer("created_at").notNull(), updatedAt: integer("updated_at").notNull(),
}, t => [uniqueIndex("listing_notice_company").on(t.companyId), index("listing_notice_pending").on(t.state,t.createdAt),
  index("listing_notice_provider_message").on(t.providerMessageId),
  check("listing_notice_state",sql`${t.state} IN ('pending','delivered','failed','cancelled')`),
  check("listing_notice_attempts",sql`${t.attempts} >= 0`),
  check("listing_notice_delivered",sql`${t.state} != 'delivered' OR ${t.deliveredAt} IS NOT NULL`)]);

// Statement of reasons to company members when a profile is hidden or restored
// (migration 0042, lib/email/moderation-notice.ts). One row per (event, member).
export const moderationNoticeOutbox = sqliteTable("moderation_notice_outbox", {
  id: text("id").primaryKey(), eventId: text("event_id").notNull(), companyId: text("company_id").notNull(),
  accountId: text("account_id").notNull(), action: text("action").notNull(), recipientEmail: text("recipient_email").notNull(),
  companyName: text("company_name").notNull(), reason: text("reason"),
  state: text("state").notNull().default("pending"), attempts: integer("attempts").notNull().default(0),
  lastErrorAt: integer("last_error_at"), deliveredAt: integer("delivered_at"), providerMessageId: text("provider_message_id"),
  deliveryStatus: text("delivery_status"), deliveryStatusAt: integer("delivery_status_at"),
  eventAt: integer("event_at").notNull(), createdAt: integer("created_at").notNull(), updatedAt: integer("updated_at").notNull(),
}, t => [uniqueIndex("moderation_notice_event").on(t.eventId,t.accountId), index("moderation_notice_pending").on(t.state,t.createdAt),
  index("moderation_notice_provider_message").on(t.providerMessageId),
  check("moderation_notice_action",sql`${t.action} IN ('hidden','restored')`),
  check("moderation_notice_state",sql`${t.state} IN ('pending','delivered','failed','cancelled')`),
  check("moderation_notice_attempts",sql`${t.attempts} >= 0`),
  check("moderation_notice_delivered",sql`${t.state} != 'delivered' OR ${t.deliveredAt} IS NOT NULL`)]);

// Aggregate visits a company profile sends to the company's own links
// (migration 0043, lib/business/outbound.ts). Counts only, per company and day.
export const outboundClicks = sqliteTable("outbound_clicks", {
  companyId: text("company_id").notNull(), day: text("day").notNull(), clicks: integer("clicks").notNull().default(0),
}, t => [primaryKey({columns:[t.companyId,t.day]}), check("outbound_clicks_day",sql`length(${t.day}) = 10`),
  check("outbound_clicks_count",sql`${t.clicks} >= 0`)]);

// Weekly recap to company members (migration 0044, lib/email/weekly-recap.ts). One row per (week, company, member).
export const weeklyRecapOutbox = sqliteTable("weekly_recap_outbox", {
  id: text("id").primaryKey(), week: text("week").notNull(), companyId: text("company_id").notNull(),
  accountId: text("account_id").notNull(), recipientEmail: text("recipient_email").notNull(),
  companyName: text("company_name").notNull(), rank: integer("rank").notNull(), previousRank: integer("previous_rank"),
  clicks: integer("clicks").notNull().default(0),
  state: text("state").notNull().default("pending"), attempts: integer("attempts").notNull().default(0),
  lastErrorAt: integer("last_error_at"), deliveredAt: integer("delivered_at"), providerMessageId: text("provider_message_id"),
  deliveryStatus: text("delivery_status"), deliveryStatusAt: integer("delivery_status_at"),
  createdAt: integer("created_at").notNull(), updatedAt: integer("updated_at").notNull(),
}, t => [uniqueIndex("weekly_recap_member_week").on(t.week,t.companyId,t.accountId), index("weekly_recap_pending").on(t.state,t.createdAt),
  index("weekly_recap_provider_message").on(t.providerMessageId),
  check("weekly_recap_week",sql`length(${t.week}) = 8`),
  check("weekly_recap_state",sql`${t.state} IN ('pending','delivered','failed','cancelled')`),
  check("weekly_recap_attempts",sql`${t.attempts} >= 0`),
  check("weekly_recap_delivered",sql`${t.state} != 'delivered' OR ${t.deliveredAt} IS NOT NULL`)]);

import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(), provider: text("provider").notNull(), subject: text("subject").notNull(),
  email: text("email").notNull(), workEmailVerifiedAt: integer("work_email_verified_at"),
  disabledAt: integer("disabled_at"), createdAt: integer("created_at").notNull(),
}, t => [uniqueIndex("accounts_provider_subject").on(t.provider,t.subject), uniqueIndex("accounts_email").on(t.email)]);

export const companies = sqliteTable("companies", {
  id: text("id").primaryKey(), slug: text("slug").notNull(), name: text("name").notNull(),
  legalName: text("legal_name").notNull(), registrationNumber: text("registration_number").notNull(),
  domain: text("domain").notNull(), country: text("country").notNull(), sector: text("sector").notNull(),
  summary: text("summary").notNull().default(""),
  verification: text("verification", {enum:["pending","verified","rejected","suspended"]}).notNull().default("pending"),
  rankingEligible: integer("ranking_eligible", {mode:"boolean"}).notNull().default(false),
  createdAt: integer("created_at").notNull(),
}, t => [uniqueIndex("companies_slug").on(t.slug), uniqueIndex("companies_domain").on(t.domain),
  check("companies_verification",sql`${t.verification} IN ('pending','verified','rejected','suspended')`)]);

export const memberships = sqliteTable("memberships", {
  companyId: text("company_id").notNull().references(()=>companies.id),
  accountId: text("account_id").notNull().references(()=>accounts.id),
  role: text("role",{enum:["owner","admin","viewer"]}).notNull(),
  createdAt: integer("created_at").notNull(),
}, t=>[primaryKey({columns:[t.companyId,t.accountId]}),index("memberships_account").on(t.accountId),
  check("memberships_role",sql`${t.role} IN ('owner','admin','viewer')`)]);

export const applications = sqliteTable("applications",{
  id:text("id").primaryKey(), companyId:text("company_id").notNull().references(()=>companies.id),
  applicantId:text("applicant_id").notNull().references(()=>accounts.id),
  state:text("state").notNull().default("draft"), attestedAt:integer("attested_at"),
  termsVersion:text("terms_version"), revision:integer("revision").notNull().default(1),
  mutationId:text("mutation_id"),
  updatedAt:integer("updated_at").notNull(),
},t=>[uniqueIndex("applications_company").on(t.companyId),
  check("applications_state",sql`${t.state} IN ('draft','submitted','under_review','accepted','rejected','changes_requested')`)]);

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

export const paymentOrders=sqliteTable("payment_orders",{
  id:text("id").primaryKey(), companyId:text("company_id").notNull().references(()=>companies.id),
  campaignId:text("campaign_id").notNull(), mode:text("mode").notNull(),
  kind:text("kind").notNull(), amountMinor:integer("amount_minor").notNull(),
  supportMinor:integer("support_minor").notNull(), currency:text("currency").notNull(),
  pricingVersionId:text("pricing_version_id").notNull().references(()=>pricingVersions.id),
  pricingTierId:text("pricing_tier_id").notNull(), providerCheckoutId:text("provider_checkout_id"),
  createdAt:integer("created_at").notNull(), expiresAt:integer("expires_at").notNull(),
},t=>[uniqueIndex("orders_checkout").on(t.providerCheckoutId),index("orders_company").on(t.companyId),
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
},t=>[uniqueIndex("events_provider_id").on(t.providerEventId),uniqueIndex("events_order_sequence").on(t.orderId,t.sequence),
  check("events_kind",sql`${t.kind} IN ('confirmed','refunded','disputed','reinstated')`),
  check("events_money",sql`${t.confirmedMinor} >= 0 AND ${t.reversedMinor} >= 0 AND ${t.reversedMinor} <= ${t.confirmedMinor}`)]);

export const foundingEntries=sqliteTable("founding_entries",{
  companyId:text("company_id").notNull().references(()=>companies.id), campaignId:text("campaign_id").notNull(),
  mode:text("mode").notNull(), ordinal:integer("ordinal").notNull(), confirmedAt:integer("confirmed_at").notNull(),
  orderId:text("order_id").notNull().references(()=>paymentOrders.id),
  foundingTen:integer("founding_ten",{mode:"boolean"}).notNull(),
},t=>[primaryKey({columns:[t.companyId,t.campaignId,t.mode]}),
  uniqueIndex("founding_ordinal").on(t.campaignId,t.mode,t.ordinal),check("founding_positive",sql`${t.ordinal}>0`)]);

export const brandAssets=sqliteTable("brand_assets",{
  id:text("id").primaryKey(),companyId:text("company_id").notNull().references(()=>companies.id),
  storageKey:text("storage_key").notNull(),mimeType:text("mime_type").notNull(),
  state:text("state").notNull().default("pending"),permissionVersion:text("permission_version"),
  approvedBy:text("approved_by").references(()=>accounts.id),approvedAt:integer("approved_at"),
},t=>[index("assets_company").on(t.companyId),
  check("assets_approval",sql`${t.state} != 'approved' OR (${t.permissionVersion} IS NOT NULL AND ${t.approvedBy} IS NOT NULL AND ${t.approvedAt} IS NOT NULL)`)]);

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
},t=>[index("campaigns_placement_window").on(t.placementId,t.startsAt,t.endsAt)]);

export const auditEvents=sqliteTable("audit_events",{
  id:text("id").primaryKey(),actorId:text("actor_id"),action:text("action").notNull(),
  targetId:text("target_id").notNull(),detailsJson:text("details_json").notNull(),createdAt:integer("created_at").notNull(),
},t=>[index("audit_target").on(t.targetId,t.createdAt)]);

export const outbox=sqliteTable("outbox",{
  id:text("id").primaryKey(),deduplicationKey:text("deduplication_key").notNull(),
  kind:text("kind").notNull(),payloadJson:text("payload_json").notNull(),
  state:text("state").notNull().default("pending"),createdAt:integer("created_at").notNull(),
},t=>[uniqueIndex("outbox_deduplication").on(t.deduplicationKey)]);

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

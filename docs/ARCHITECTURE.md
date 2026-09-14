# Architecture — paid pre-season

## Runtime and modules
Preserve React/TypeScript/Vinext and Sites Cloudflare Worker output.
Use D1 prepared statements behind a repository adapter with Drizzle-generated migrations. R2 is reserved for approved binary asset workflows. Do not assume PostgreSQL TCP.
- Identity: provider subject, separately verified work email, provider session/recovery.
- Company trust: applications, domains, Owner/Admin/Viewer memberships, attestation and review.
- Pricing: versioned EUR minor-unit campaign rules, initial-payment ordinals, expiring quotes.
- Payments: idempotent provider events, support/ad/Games allocations, refunds and disputes.
- Sponsored board: approved companies; descending eligible support; deterministic timestamp/ID ties.
- Advertising: independent inventory, approvals, disclosures, impression/click events.
- Operations/media: explicit roles, audit history, approved logos, podium outbox, share templates.

## Consistency
Enforce unique provider event IDs, company initial ordinals, domains and memberships in the database. D1 batch makes related writes atomic; no network calls inside database operations.
Every amount is a safe non-negative integer in minor units. Reversals cannot exceed confirmed credit. Duplicate/reordered webhooks must not duplicate support. Never accept browser totals.
Keep test/live currencies and scopes separate. Derive each public table from one consistent ledger snapshot. No changes to immutable applied migrations.

## Identity integration gate
Existing Sites dispatch-owned ChatGPT sign-in is not work-email verification. Email headers are contact/display information, not verified company authority.
Confirm supported public identity and email-delivery configuration before implementing registration. Keep the provider boundary explicit and reject unverified identities; do not ship fake login or trust client headers.

## Validation and deployment
Type check, lint and Worker build after coherent slices. Test pricing boundaries, ties, top-ups, reversals, idempotency, role checks and real SQLite migrations/repositories.
Existing domains are public. Do not activate money collection or sample paid credit without configured integrations and reviewed terms. Record exact blockers and continue independent work.

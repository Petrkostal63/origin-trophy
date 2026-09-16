# Persistence architecture

This document describes implemented technical boundaries. Product rules remain authoritative in `MASTER_PLAN.md`.

## Participant boundary

`participants` is the shared identity and lifecycle record. `business_participants` connects it to the current `companies` model; `person_participants` reserves a separately verified People profile. Every `ranking_universe` has an explicit `participant_type`, campaign, environment mode and currency. Repository validation rejects support whose recipient type differs from its universe.

Business P0 continues to use the existing company workflow. Creating, approving or changing ranking eligibility for a company now updates its canonical Business participant in the same database transaction. Migration `0003` backfills existing companies without changing their IDs or public slugs.

## Commercial accounting boundary

`support_records` identifies the recipient, source (`self`, `third_party` or controlled migration), ranking universe, currency and gross amount in integer minor units. Creating support does not grant ranking credit.

`commercial_ledger_entries` is append-only accounting evidence with a unique idempotency key. It deliberately keeps these categories distinct:

- gross support;
- eligible Sponsored Ranking credit;
- future reward liability;
- platform revenue;
- processor fee;
- reserve;
- refund;
- chargeback;
- advertising revenue;
- Games revenue.

Eligible rank credit requires matching confirmed support. Reward liability is rejected unless an explicit versioned policy is active; no split is assumed and P0 does not enable payouts. These entries are accounting facts, not a stored-value wallet.

## Configuration and events

Campaign prices remain versioned in `pricing_versions`. `feature_flags` stores fail-closed switches with JSON configuration. `participant_events` provides idempotent canonical events for future sharing and growth automation without making payment processing depend on external marketing systems.

`email_consents` separates transactional purpose from optional newsletter consent. The outbox is present, but production delivery lifecycle work remains tracked under P0.4 and must not be inferred from schema presence alone.

## Migration and test contract

Migrations are applied in filename order. Tests apply the complete chain to a fresh SQLite database and separately apply `0003` over a pre-existing company row to verify the backfill. Repository tests cover Business/People universe isolation, integer money, ledger replay conflicts, confirmed-support gating and disabled reward liability.

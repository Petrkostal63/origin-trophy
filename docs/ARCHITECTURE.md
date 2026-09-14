# Architecture plan

## Principles

- Start as a modular monolith.
- Make score calculation deterministic and independent from rendering.
- Keep public reads fast and immutable between weekly publications.
- Preserve an append-only audit trail for evidence and decisions.
- Share identity and company trust across Trophy and Games, while isolating both competition ledgers.

## Current scaffold

- Next-compatible React routes on Vinext
- TypeScript
- Tailwind-based design tokens and CSS
- Shadcn table primitive for accessible ranking tables
- Typed fictional fixtures in `lib/origin-data.ts`
- Cloudflare-compatible build and private Sites preview

## Target MVP shape

```text
Browser
  -> Public routes / Auth / Company workspace / Reviewer + moderator workspaces
  -> Application services
      -> Identity, sessions, company memberships and roles
      -> Company catalog
      -> Season entries
      -> Promotion evidence ledger
      -> Review workflow
      -> Scoring engine
      -> Ranking publication
      -> Challenges, matches, results and Games ratings
  -> Persistence adapters
      -> PostgreSQL + Drizzle (system of record)
      -> Object storage (evidence files)
      -> Job queue / scheduler (weekly snapshots)
```

The hosted preview can continue with fixtures. Production data access must use a Worker-compatible HTTP path or run on the future VPS application runtime; raw PostgreSQL TCP access is not assumed in the current Sites deployment.

## Module boundaries

### Catalog

Companies, legal entities, public profiles, country and sector taxonomy, claims, and representatives.

### Seasons

Season dates, statuses, eligibility version, score-formula version, entries, and publication calendar.

### Promotion ledger

Submissions, revisions, original currency, normalized currency, evidence objects, review decisions, and accepted totals. Financial values use integer minor units plus currency code.

### Scoring and ranking

Pure calculation functions consume an immutable input snapshot and emit company scores. Ranking publication creates immutable overall, country, sector, and promotion tables in one transaction.

### Operations

Reviewer assignments, anomaly flags, dual approval, publication approval, corrections, appeals, and audit events.

### Origin Games

This module owns challenges, rosters, matches, game sessions, immutable results, disputes, and Games ratings. It may publish a bounded championship input through a versioned interface; it does not write Trophy ranking tables directly. The first format is asynchronous Company Duel, so the MVP requires no WebSocket service.

## Initial data model

- `companies`
- `company_profiles`
- `company_claims`
- `representatives`
- `users`
- `user_emails`
- `auth_sessions`
- `company_domain_verifications`
- `company_memberships`
- `company_invitations`
- `seasons`
- `season_entries`
- `countries`
- `sectors`
- `promotion_submissions`
- `promotion_submission_revisions`
- `evidence_objects`
- `review_decisions`
- `score_formula_versions`
- `score_input_snapshots`
- `company_score_snapshots`
- `ranking_snapshots`
- `ranking_rows`
- `challenges`
- `challenge_rosters`
- `matches`
- `match_rounds`
- `match_submissions`
- `game_results`
- `game_result_confirmations`
- `game_disputes`
- `games_rating_events`
- `games_standings_snapshots`
- `audit_events`

Every season-scoped record carries `season_id`. Public ranking reads target a published `ranking_snapshot_id`, so a calculation never produces a partially updated table.

## Route contracts

Public route paths in the scaffold are stable. Replace fixture reads behind components instead of renaming routes. Add API or server-action boundaries only when a real write workflow is implemented.

## Security baseline

- Server-side authorization for every claim, review, and publish action
- Least-privilege company roles: Owner, Admin, Captain, Player, Viewer
- Separate platform roles: reviewer, senior reviewer, moderator, operator
- Verified work email and approved company membership required for play and challenges
- Step-up authentication for ownership transfer, domain changes, billing, and result overrides
- Signed upload URLs and private evidence objects
- File type, size, and malware checks before review
- CSRF protection and rate limits on writes
- Audit events for authentication, evidence, review, formula, and publication changes
- No secrets or personal evidence in logs

## Reliability and observability

- Idempotency keys for submissions, reviews, score runs, and publication
- Structured logs with season, company, submission, and snapshot identifiers
- Metrics for stale rankings, calculation failures, backlog age, and publication duration
- Alert when current time exceeds the scheduled update without a published snapshot
- Database backups and a rehearsed rollback to the previous ranking snapshot

## Testing strategy

- Unit tests for the scoring engine, money normalization, caps, and tie-breaks
- Unit tests for challenge eligibility, match scoring, rating updates, concurrency limits, and anti-farming rules
- Integration tests for review state changes and atomic publication
- Integration tests for invite → roster → challenge → game → result → dispute transitions
- Route tests for published snapshot reads
- A single representative end-to-end flow: claim → submit → review → calculate → publish
- Accessibility and responsive checks before public launch

## Deployment

The repository remains platform-portable. The current private preview runs through OpenAI Sites. The intended public domain is `origintrophy.com`; connect it only after production data, legal copy, and launch checks are complete.

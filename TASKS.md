# Origin Trophy execution queue

Last updated: 2026-09-14

Codex should work top to bottom within the highest-priority section. Complete one coherent slice, validate it, update this file, and continue while safe work remains.

## Now (P0) — make the rankings real

- [ ] Finalize the Founding Season score policy: eligible promotional categories, normalization, caps, non-spend inputs, tie-breaks, review cadence, and appeals. Record the approved formula as version `founding-1`.
- [ ] Replace fixtures with a persistence adapter and initial Drizzle schema for companies, seasons, entries, promotion submissions, evidence, reviews, score snapshots, and rank snapshots.
- [ ] Seed development with the current fictional companies through the persistence layer; keep the visible demo-data label.
- [ ] Add deterministic score calculation with fixture-based tests for caps, ties, rejected evidence, and snapshot reproducibility.
- [ ] Serve world, country, sector, and promotion rankings from one versioned ranking service.

## Next (P1) — company entry and operations

- [ ] Implement authorised company claims and representative verification.
- [ ] Turn `/join` into a resumable application flow with draft, submitted, under-review, changes-requested, accepted, and rejected states.
- [ ] Add evidence upload metadata, malware-safe object storage, review notes, and an append-only audit trail.
- [ ] Add a reviewer workspace with role checks and two-person approval for high-value promotion submissions.
- [ ] Generate company profile metadata from verified records.
- [ ] Add correction and appeal flows without rewriting historical snapshots.

## Launch (P2) — operate the Founding Season

- [ ] Create weekly score and rank snapshot jobs with idempotency and a visible last-updated timestamp.
- [ ] Add monitoring for failed calculations, stale rankings, evidence review backlog, and suspicious spend patterns.
- [ ] Add legal pages, rules, privacy terms, sponsorship disclosures, and regional compliance review.
- [ ] Complete accessibility, performance, security, and production data migration checks.
- [ ] Connect `origintrophy.com`, configure redirects, and rehearse rollback.
- [ ] Publish the Founding Season field only after every entry has a verified status.

## Later (P3) — Origin Games

- [ ] Write the Games rules and abuse model as a separate product RFC.
- [ ] Define events, rounds, teams, real-time state, scoring, moderation, and leaderboard integration.
- [ ] Prototype behind a disabled feature flag after two stable ranking cycles.
- [ ] Decide whether live transport belongs in the main app or an isolated service.

## Completed foundation

- [x] Create the standalone `origin-trophy` repository.
- [x] Add the premium championship visual system and responsive shell.
- [x] Scaffold world, promotional, country, and sector rankings.
- [x] Scaffold company profiles, Founding Season entry, and the Games boundary.
- [x] Add product, architecture, roadmap, decision, and Codex operating documentation.
- [x] Add a private deployable preview.

## Open decisions requiring founder input

These do not block technical groundwork, but they do block production scoring or public applications:

- Exact score weights and whether spend is capped by company size, sector, region, or all three
- Accepted currencies, conversion source, tax treatment, and season cut-off rules
- Evidence types and reviewer service-level targets
- Eligible company definition and prohibited categories
- Sponsorship disclosure language and commercial terms
- Whether the Founding Season is calendar-year 2026 or a custom season window

# Origin Trophy execution queue

Last updated: 2026-09-14

Codex should work top to bottom within the highest-priority section. Complete one coherent slice, validate it, update this file, and continue while safe work remains.

## Now (P0) — identity and trust foundation

- [ ] Add authentication with email verification, secure sessions, account recovery, and audit events.
- [ ] Require a verified work email before a user can compete, challenge, or join a company roster.
- [ ] Add company claim and domain-verification flows with DNS, domain mailbox, and manual-review paths.
- [ ] Add company memberships and Owner, Admin, Captain, Player, and Viewer roles with server-side authorization.
- [ ] Add invitations restricted to approved company domains and safe ownership transfer.
- [ ] Replace fixtures with a persistence adapter and an initial schema shared by Trophy and Games.

## Next (P1) — company workspace and rankings

- [ ] Turn `/join` into a resumable application flow with draft, submitted, under-review, changes-requested, accepted, and rejected states.
- [ ] Add a private company workspace for profile, representatives, roster, entry status, and notifications.
- [ ] Add evidence upload metadata, malware-safe object storage, review notes, and an append-only audit trail.
- [ ] Finalize the Founding Season score policy and record the approved formula as version `founding-1`.
- [ ] Add deterministic scoring and serve every public ranking from versioned snapshots.
- [ ] Add a reviewer workspace with role checks and two-person approval for high-value promotion submissions.

## Games MVP (P2) — verified company challenges

- [ ] Implement the challenge lifecycle, eligibility checks, expiry, scheduling, and roster lock.
- [ ] Add challenge inbox, public match page, and company challenge preferences.
- [ ] Implement Company Duel as the first asynchronous game with signed match seeds and server-owned scoring.
- [ ] Add immutable results, captain confirmation, forfeits, disputes, moderation, and audit history.
- [ ] Add a separate Games rating and season-points leaderboard with anti-farming limits.

## Launch (P3) — operate the Founding Season

- [ ] Create weekly score and rank snapshot jobs with idempotency and a visible last-updated timestamp.
- [ ] Add monitoring for failed calculations, stale rankings, evidence review backlog, and suspicious spend patterns.
- [ ] Add legal pages, rules, privacy terms, sponsorship disclosures, and regional compliance review.
- [ ] Complete accessibility, performance, security, and production data migration checks.
- [x] Connect `origintrophy.com` and `www.origintrophy.com` to the public deployment.
- [ ] Publish the Founding Season field only after every entry has a verified status.

## Later (P4) — expand Origin Games

- [ ] Validate the capped, versioned Games contribution to the Trophy score without mixing the ledgers.
- [ ] Add divisions, tournaments, achievements, and sponsor placements.
- [ ] Prototype live formats only after Company Duel participation and moderation are stable.
- [ ] Decide whether real-time transport belongs in the main app or an isolated service.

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

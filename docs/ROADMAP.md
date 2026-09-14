# Milestone roadmap

## M0 — Product foundation

Status: complete.

- Standalone repository and Codex entry point
- Product specification and architecture
- Premium responsive visual system
- Public route scaffold and fictional seed data
- Private deployment preview

Exit: a new contributor can run the app, understand the product, and pick the next task from one file.

## M1 — Identity and company trust

- Add authentication, verified work email, secure sessions, and recovery
- Add company claims and domain verification
- Add company memberships, invitations, and roles
- Add persistence, migrations, and audit events shared by both competitions

Exit: an authorized representative can verify a company, invite colleagues, and assign a Captain and Players without operator database edits.

## M2 — Company workspace and ranking core

- Resumable season application
- Private company workspace and roster management
- Private evidence upload
- Reviewer workspace and decisions
- Deterministic scoring and ranking services
- Corrections, appeals, and audit views

Exit: a verified company can reach an accepted entry and the same versioned inputs reproduce the same published ranking.

## M3 — Challenge MVP

- Challenge creation, inbox, accept/decline/expiry, and scheduling
- Company eligibility checks and roster lock
- Public match page and private challenge preferences
- Immutable lifecycle and notifications

Exit: two verified companies can schedule an eligible match without operator help.

## M4 — Company Duel

- Five-round asynchronous browser game for teams of 3–5
- Signed match seeds, deadlines, hidden submissions, and server-owned scoring
- Result confirmation, forfeits, disputes, and moderator console
- Separate Games rating and season-points table
- Anti-farming, rate limits, and integrity monitoring

Exit: two companies can complete a rated game and see an auditable standing update.

## M5 — Founding Season operations

- Weekly scheduling and atomic publication
- Anomaly detection and two-person approval
- Freshness, backlog, and failure monitoring
- Operator runbooks and rollback rehearsal
- Complete rules, privacy, sponsorship, and eligibility copy

Exit: operators can run two consecutive dry-run ranking cycles without manual database edits.

## M6 — Public launch

- Verify initial company field
- Production data migration
- Accessibility, performance, security, and legal sign-off
- Operate `origintrophy.com` and `www.origintrophy.com` with rollback rehearsed
- Publish and monitor the first official table

Exit: the Founding Season is public, auditable, and recoverable.

## M7 — Games expansion

- Add divisions, tournaments, achievements, and sponsor placements
- Test a capped Games-to-Trophy score-input contract
- Prototype live formats behind independent feature flags
- Decide service isolation and real-time transport only when live play requires it

Exit: Games can grow without coupling match results, payments, or live transport to the Trophy ledger.

# Origin Trophy platform map

## Product shape

Origin Trophy is one company identity network with two clearly separated competitions:

1. **Origin Trophy** — the public annual championship with world, country, and sector rankings.
2. **Origin Games** — verified companies challenge each other in browser-based team games and seasonal events.

They share company accounts, profiles, seasons, trust, and public presentation. They do not share an editable score ledger. Games can contribute only a capped, versioned input to the Trophy score after the rule is approved.

```mermaid
flowchart TD
    V[Public visitor] --> R[World / country / sector rankings]
    V --> P[Company profiles]
    V --> M[Public matches and results]

    U[Work-email user] --> A[Sign up and sign in]
    A --> E[Verify email and company domain]
    E --> C[Claim or create company]
    C --> W[Company workspace]

    W --> T[Founding Season entry]
    T --> S[Verified Trophy inputs]
    S --> R

    W --> TM[Team and roles]
    TM --> CH[Create or accept challenge]
    CH --> G[Play an Origin Game]
    G --> RV[Automatic result or mutual confirmation]
    RV --> D{Dispute?}
    D -- No --> GR[Games rating and season points]
    D -- Yes --> MOD[Moderator decision]
    MOD --> GR
    GR --> M
    GR --> BI[Capped championship input]
    BI --> S

    W --> PR[Promotion submission]
    PR --> VR[Evidence review]
    VR --> S
```

## Access model

### Public

- Browse all rankings, company profiles, match schedules, and finalized results.
- See how every published score was produced at a policy level.
- Cannot challenge, join a roster, play, submit evidence, or vote on results.

### Registered user

- Signs up with a verified work email.
- Belongs to one verified company by default.
- May request access to another company only through a separately reviewed relationship.

### Company roles

- **Owner** — controls the company claim, domain verification, billing, and owner transfer.
- **Admin** — manages the public profile, representatives, team, and season entry.
- **Captain** — creates and accepts challenges, selects rosters, and confirms results.
- **Player** — joins eligible rosters and plays games.
- **Viewer** — sees private company activity but cannot change it.

### Platform roles

- **Reviewer** — verifies company claims, eligibility, and submitted evidence.
- **Moderator** — resolves match disputes and abuse reports.
- **Operator** — opens seasons, publishes rankings, and manages policy versions.

## Registration and company verification

1. User enters name, work email, password or passkey, and accepts platform terms.
2. Email link proves control of the mailbox.
3. The email domain is matched to an existing company or starts a new claim.
4. Company ownership is verified through one of: DNS record, approved domain mailbox, or manual legal review.
5. The first approved representative becomes Owner and can invite colleagues at the same domain.
6. Generic mailboxes such as Gmail or Outlook may create a personal holding account, but cannot compete or claim a company until the company is verified.
7. Sensitive actions require recent authentication, are rate-limited, and create audit events.

## Challenge lifecycle

`draft → sent → accepted/declined/expired → scheduled → active → awaiting confirmation → final/disputed → resolved`

A challenge contains the two verified companies, game format and rules version, roster limits, timing, visibility, rating mode, and cancellation policy. Only Captains and Admins may send or accept it. A company cannot challenge itself, exceed concurrency limits, or repeatedly target a company that has declined.

Results should be automatic where possible. If manual confirmation is required, both captains confirm independently. A disagreement opens a time-limited dispute with evidence; neither participant can edit the result ledger.

## First playable format

Build **Company Duel** first: an asynchronous browser game for teams of 3–5, playable across time zones without video, streaming, or real-time infrastructure.

- One match contains five short rounds.
- Rounds combine business knowledge, estimation, prioritization, and constrained strategy.
- Each team submits one answer before the deadline; answers remain hidden until both submit or time expires.
- Scoring is deterministic and server-owned.
- Questions, answer order, and time limits are generated from a signed match seed.
- The result feeds a separate Games rating and season-points table.

Later formats can add live quiz, strategy simulations, and judged creative contests, but only after Company Duel has stable participation, moderation, and anti-cheat data.

## Competition integrity

- Promotional spend never buys a Games result.
- Trophy score, promotion ranking, and Games rating remain visibly separate.
- Games contribution to the Trophy is capped and based on approved season rules, not total match volume.
- Matchmaking limits repeated pairings and farming between related companies.
- Company ownership conflicts, shared domains, suspicious devices, forfeits, and result reversals are recorded.
- Every rating change points to an immutable finalized result and rules version.

## Recommended build order

### G0 — Identity and trust

Authentication, work-email verification, company claims, company roles, invitations, audit log, and account recovery.

### G1 — Company workspace

Private dashboard, profile management, roster management, season eligibility, notifications, and challenge preferences.

### G2 — Challenge MVP

Challenge creation, inbox, accept/decline/expiry, scheduling, roster lock, and public match page.

### G3 — Company Duel

One asynchronous game, server-owned scoring, finalized result ledger, rating calculation, forfeits, and basic anti-cheat controls.

### G4 — Season operations

Games standings, divisions, matchmaking limits, dispute console, moderation, achievements, and notification delivery.

### G5 — Trophy integration and monetization

Capped Games input, sponsor placements, paid company tools, invoices, and disclosures. Monetization ships only after fair-play rules and useful free participation are proven.

### G6 — Live formats

Real-time rooms, spectators, broadcasts, tournaments, and additional games behind independent feature flags.

## MVP boundary

The first public gaming release is complete when two verified companies can create teams, issue and accept a challenge, complete Company Duel, finalize or dispute the result, and see the immutable Games standings update. It does not require chat, streaming, native apps, betting, a game marketplace, or multiple game formats.

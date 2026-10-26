# Independent review of PR #182 (`claude/brave-heisenberg-q6qspr` against `main`)

Reviewer: independent agent. The code was judged against `docs/AI_REVIEW_PROTOCOL.md`, `docs/MASTER_PLAN.md` and `AGENTS.md`. No code was changed.

## Part 1: Code review

### Gates (run locally)

| Gate | Result |
|---|---|
| `npm test` | 1717 passed, 0 failed, 1 skipped |
| `npm run check` (tsc) | clean |
| `npm run lint` | 0 errors, 3 warnings |
| `npm run build` | not run (as instructed) |

### Scope reviewed in depth

I read these in full: migrations 0039–0042; `lib/email/ranking-mail.ts`, `listing-notice.ts`, `moderation-notice.ts`, `ops-alert.ts` and `mail-consumer.ts`; `workers/mail/index.ts`; `lib/business/ownership-transfer.ts` and `scripts/transfer-company-owner.ts`; `lib/preseason/rank-events.ts` and `share.ts`; `app/api/share`, `app/api/podium-card`, `lib/rankings/view.ts`, `lib/business/brand-storage.ts` and `lib/business/server.ts`; the `lib/admin/overview.ts` funnel; the autosave in `components/business-application-form.tsx`; and the English and Czech legal diffs.

I only spot-checked the 18 translated legal files, the CSS and the i18n string changes.

### Protocol checklist

| Check | Result |
|---|---|
| Fixtures never shown as real | OK. Share moments are derived from live board rows or live Founding Ten seats. The podium card returns 404 on an empty board. The funnel counts live mode only. See F4 for a wording issue. |
| Server-side authorization | OK. There is no new web mutation surface. Ownership transfer runs only through the TTY CLI, which uses the existing remote-import path. Moderation and listing notices are projected from audit rows written server-side. |
| Integer money | OK. `passGap` and the share cards use minor units. Ranking mail never states an amount. |
| Idempotency | OK. Each outbox is unique on (event, account), or on company for the listing notice. Every send uses a provider idempotency key from the row. `ops_alerts` is keyed by UTC day. |
| Business/People separation | OK. Ranking mail joins `participants.type='business'` and `business_participants`. The funnel and alerts are scoped to the business preseason. |
| Refunds remove credit | Unchanged. Rank events still come from the applied payment state. The overview now shows `rankingEligible` next to rank credit. |
| No silently changed founder rule | Mostly OK. The terms and policies record automatic approval and the breach/no-refund clause (from `docs/LEGAL_VAT_AI_REVIEW.md` B6) with version bumps. Lawyer sign-off is still open. See F5. |
| Migration safety after 0038 | OK. 0039–0042 only add new tables and indexes, with no `ALTER` on or rewrite of existing tables, so they apply cleanly on a live D1. The CHECK constraints match the code's state and purpose values. |
| Mail only to real members | Ranking mail: verified current member, live board only (a test board only with the capture provider), disabled or opted-out or departed members cancelled before sending, suppressions honoured. Moderation notice: owners and admins only, verified and enabled. Listing notice: by design goes to `info@`/`contact@` of the company's domain, not to a member. This is a deliberate anti-impersonation notice (see F6). |
| No secrets in logs | OK. Worker logs carry only counts and event names. The CLI prints the operator, reason, e-mails and operation id, and nothing secret. |
| SQL injection | OK, with the caveat in F7. `ownershipTransferSql` builds SQL text. The slug is validated by regex `^[a-z0-9][a-z0-9-]{0,99}$`. E-mails are validated by a regex that excludes `'`, `"`, `\` and whitespace. The operator and reason are free text but go through `quote()` (doubling `'`) after `validateBootstrapAudit` rejects control characters. The operation id must be a UUID. Numbers are checked with `Number.isSafeInteger`. The SQL-built parts of `ranking-mail.ts` (`PRIORITY_SQL`, the backoff `CASE`) and `ops-alert.ts` (`MAIL_OUTBOXES`) interpolate only frozen constants or loop indices. All values are bound. |

### Findings

**F1 — MINOR — `lib/email/ranking-mail.ts:101-104`: the rate limit can suppress the most important later event.**
The 12-hour window counts any pending or delivered ranking mail for the member, whatever its purpose.
- Scenario: company A gets "Someone moved ahead" at 10:00. At 14:00 A tops up and becomes #1. The `new_number_one` row is stored as `skipped/rate_limited`, so the owner is never told about the moment they paid for. The other way round, a stream of overtakes cannot flood the member, which is the point of the limit.
- Priority ordering only helps within one payment (same `occurred_at`).
- Fix: let `ranking_new_number_one` and `ranking_entered_top_three` bypass the window, or apply the window per purpose class (gains versus losses). Add a test for "overtaken, then new #1 within 12 h".

**F2 — MINOR — `lib/email/ops-alert.ts:278-285`: the day's summary is frozen at first detection.**
- Scenario: at 00:05 UTC one application has waited 48 hours, so the alert is sent. At 09:00 the payment webhooks start failing, and nothing is mailed until the next UTC day. The `sent` state short-circuits every later run.
- On a healthy day, no row is written, so every scheduled run recomputes `readOpsHealth`, including `pendingRankEvents`, which loads the full board and the rank-event history.
- Fix: send a second alert when a payment or ranking signal appears that was not in the sent summary. Payment failures are launch-critical. Cache the healthy result per hour, or compute `rankingBehind` only on the overview.
- Acceptance: at least payment failures re-alert within the day.

**F3 — MINOR — `lib/email/templates.ts:260-300`: ranking mail exists only in `cs` and `en`.**
The outbox records 20 locales, but 18 of them get English. This matches the founder rule that new copy is in English, but this is a recurring retention mail.
- Acceptance: record it as a known gap in `TASKS.md`, or translate the four short templates before ranking mail is enabled in live mode.

**F4 — MINOR — `lib/preseason/share.ts:12` and `app/api/share/[slug]/route.ts:17`: the "NEW SPONSORED #1" label.**
The label is applied whenever `rank===1`, including for a company that has held #1 for weeks. "New" is then an activity claim that is not true, which conflicts with "scarcity and activity are only ever real".
- Fix: label it "SPONSORED #1". Use "NEW" only when a `new_number_one` event exists for the participant within N days.
- In `app/companies/[slug]/page.tsx:60`, the moment is picked as leader, then country, then sector, then founding. A Founding Ten company that is first in its country never gets its more durable founding card. Consider letting the user choose, or preferring founding.

**F5 — MINOR (process) — `lib/legal/policies.ts`, `lib/legal/translations/*`, `lib/business/participation-terms.ts`: the legal text changes need sign-off.**
The changes are: automatic approval, the no-refund-after-breach-removal clause, the DSA single point of contact, and "Registered in the Czech Trade Register", across 20 languages.
- The changes are consistent with `docs/LEGAL_VAT_AI_REVIEW.md` and are versioned (`POLICIES_VERSION`, terms version 2026-10-26), but they come from an AI legal review.
- Acceptance: record founder confirmation in issue #6 and keep the P0.11 lawyer check open. Have a native speaker check CS, DE and one more locale, as `MARKET_ASSESSMENT.md` §11.2 requires. Do not describe the terms as legally approved.

**F6 — MINOR — `lib/email/listing-notice.ts:32-54,58-83`: the notice is not re-checked at send time.**
- Scenario: an impersonating application is auto-approved, then rejected or removed by the operator within minutes. The real company's `info@` still receives "an application in your name was approved", which is confusing and partly untrue.
- `COALESCE(basis,'domain')` also treats auto-approvals without a recorded basis as domain-basis.
- Fix: cancel pending rows whose application is no longer `accepted` or whose company is removed. Require an explicit `basis='domain'` for new rows.

**F7 — MINOR — `scripts/transfer-company-owner.ts:370` and `lib/business/ownership-transfer.ts:229-233`: atomicity rests on the import path.**
The safety argument relies on `executeBootstrapFile` applying the whole file atomically, so that the NOT NULL `audit_events.target_id` rolls back the earlier statements. Unit tests run on `node:sqlite`, not on remote D1 import semantics.
- Acceptance: one staging dry run against a remote D1 copy, with a deliberately refused transfer (wrong `--from`), confirming that no claim or membership row was written. Record the result in the PR.
- The removed previous owner also keeps their `business_work_email_claims` row. This is harmless today because `authorizeCompany` needs a membership, but note it.

**F8 — NIT — `lib/email/ranking-mail.ts:95`: skipped rows are re-selected on every run.**
Rows skipped by `continue` (unknown purpose, or an id failing `EVENT_ID`) are never inserted, so they are selected again on every run and could fill the 100-row `LIMIT` and starve the projection. This cannot happen today because ids are UUIDs, but inserting them as `cancelled` would make it robust.

**F9 — NIT — `lib/admin/overview.ts:276-298`: overview cost.**
The overview now calls `pendingRankEvents` and a full `board()` for the funnel on each load. This is fine at launch scale. Watch it as events grow.

No BLOCKER or MAJOR issues were found. The brand-asset fix (`Array.isArray` byte arrays from D1) is correct and tested. The autosave correctly avoids resetting a verified work-mailbox claim on blur.

### Verdict

**APPROVED WITH FOLLOW-UP.** Fix F1 and F4 before ranking mail and the share-card moments go live, because both affect truthfulness or the core retention mail. Give F2 a follow-up issue. F5 and F7 are acceptance conditions: founder confirmation in #6 and a staging run of the transfer CLI. Because the PR touches migrations, ownership and ranking notification, the critical-review gate applies: this review satisfies it on condition that F5 and F7 are recorded.

Counts: BLOCKER 0, MAJOR 0, MINOR 7, NIT 2.

---

## Part 2: Product proposals

These build on what already exists: the share bar and SVG cards, the self-updating badge, the gap to the place above, the country and sector standings, the Founding Ten counter and ranking mail. All of them stay within the invariants: they use only real data, the paid position stays labelled sponsored, and there are no countdowns or fake scarcity.

| # | Proposal | Where | Mechanism | Effort | Risk |
|---|---|---|---|---|---|
| 1 | **Real social unfurl images.** No page sets `og:image`; `companiesMetadata` returns only a title and description. The cards are SVG, which LinkedIn, X, Slack and WhatsApp do not render as previews. Render PNGs (resvg-wasm or satori on the Worker) at `/api/og/company/[slug].png` and `/api/og/podium.png`, and set `openGraph.images` and `twitter:card=summary_large_image` on the home, `/rankings` and `/companies/[slug]` pages. | `lib/i18n/metadata.ts`, `app/companies/[slug]/page.tsx`, new route | Social proof and distribution: every shared link becomes a visible trophy card. This is the single biggest multiplier for the share mechanics already built. | 1–2 days | Worker CPU and bundle size; cache by board version. |
| 2 | **"Take the place back" one-click support with the exact amount.** Ranking mail and the company page link to `companies/[slug]/support?amount=<passGap>`, prefilled with the real gap from `passGap` and `surroundings`. The copy stays factual: "EUR 12 more puts Acme at #4." | `lib/email/templates.ts`, `app/companies/[slug]/support`, `lib/rankings/view.ts` | Competition: it turns the overtaken mail into the bidding war that `MARKET_ASSESSMENT` §3.6 says is missing. | 1 day | It must not become a pressure tactic: no timers, the exact real figure, and a sponsored label on the amount. |
| 3 | **Public "Board moves" feed and weekly recap.** Add `/rankings/moves`, built from live `participant_events` (new #1, overtakes, new entries, top-three changes), with the company names linked. Add an optional weekly digest mail to members and an RSS feed. | new page, `lib/preseason/rank-events.ts` | Social proof and real activity: visitors see a living board, and companies see that moving is noticed. It also feeds the weekly rivalry posts from §6. | 1–2 days | Show only real events. On an empty week, show "no moves" honestly. |
| 4 | **Rank history and "highest position reached" on the profile and badge.** `highest_rank_reached` and `rank_changed` already exist. Show a sparkline, "Best: #2 (12 Nov)" and "On the board since". | `app/companies/[slug]/page.tsx`, the badge route | Status and identity: a record that a company owns permanently and that is worth keeping on the board. | 1 day | Make it clear that history is sponsored-position history. |
| 5 | **Referral value report for owners.** Count server-side, in aggregate, the outbound clicks from the profile and badge to the company website (no cookies, a daily counter per company). Show "34 visitors sent to your site this month" in the owner's account and in the weekly mail. | profile link redirect route, account page | Utility: the only argument that survives after the novelty fades (§3.2). It gives a reason to renew and top up. | 2 days | Update the privacy policy. Mark the links `rel="sponsored"`. Never sell the numbers as SEO. |
| 6 | **Moment badges and embeds.** The badge already updates itself. Add opt-in variants: "Founding Company No. 3 of 10", "#1 in Czechia (sponsored)" and "#1 in sector". Use the same eligibility rules as the share moments (fixing F4 first). | badge route, `components/badge-offer.tsx` | Identity and status: a permanent founding mark is the strongest reason to buy early. | 1 day | Each variant must be backed by live data and switch off when the claim stops being true. |
| 7 | **A live counter for the Early Founder tier (11–100).** Today's counter is for the Founding Ten. Show a real "63 of 90 Early Founder places left at EUR 50" on `/join`, the payment step and the home page once the Ten are gone, as `MARKET_ASSESSMENT` §11.4 recommends. | `lib/founding-counter.ts`, `app/join/page.tsx` | Real scarcity: urgency for the weakest-selling tier without changing the price. | 0.5–1 day | Show it only while payments are open, as the existing counter does. |
| 8 | **Country and sector leaderboard pages with their own titles.** Turn `/rankings?country=CZ` into canonical, indexable pages such as `/rankings/czechia` and `/rankings/sector/saas`, each with its own podium card and "first company from X" slot. The smaller pool lets small companies reach #1. | `app/countries`, `app/sectors`, `lib/preseason/standings.ts` | Status and competition: winnable races, and local press angles ("first Czech company"). | 1–2 days | Filtered boards must keep the sponsored disclosure. |
| 9 | **"We just passed X" share text after a move.** After a confirmed top-up that moved the company, the payment-success page and the mail offer a prefilled post ("Acme is now #3 on the sponsored Origin Trophy board, ahead of …") with the card. | payment-success page, the share bar | Competition and social proof: rivalry made public, which brings the rival back to the board. | 1 day | Name the passed rival only with neutral wording. Let the company choose whether to name them at all. |
| 10 | **People launch package, as its own event.** The pieces are: a separate landing hook ("Put your name on the world board from EUR 10. Yes, you can buy it."); a personal share card and badge; a moderation queue before any name goes public; a daily cap on new public entries; and a "put a friend on the board" waitlist, held until third-party support is cleared. | `app/people`, `lib/preseason/share.ts` | Fun and identity, and it reaches the outbid.lol audience. | 3–5 days | Impersonation, minors and abuse. The launch conditions in §11.1 are hard requirements. Keep it separate from Business campaigns. |

Recommended order for the next week: 1, 2, 7, 4, 3. Then 6 and 8 together, since both depend on the eligibility helpers, and finally 5, 9 and 10.

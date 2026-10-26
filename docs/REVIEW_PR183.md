# Independent AI review — PR #183 (People profiles)

Reviewer: fresh review agent (did not write the change), 2026-10-26. AI review, not legal approval.
Initial verdict: **CHANGES REQUIRED**. Verified holds: reviewer re-check inside the write, origin/CSRF gate, daily cap under D1's single writer, revision race, no e-mail leaked, nothing public.

| # | Severity | Finding | Outcome |
|---|---|---|---|
| 1 | BLOCKING | A released reservation could still be approved; an approved entry kept a released name | Fixed: decision requires an active reservation (`name_released`); the release CLI sets the entry back to rejected in the same import. Tests. |
| 2 | SHOULD-FIX | An approval racing a resubmit wrote a false "resubmitted" audit row and reported success | Fixed: upsert `RETURNING`, audit row guarded by the write's own mutation id, `approved_locked` otherwise. Test. |
| 3 | SHOULD-FIX | Lost decision always reported as daily cap / revision conflict | Fixed: the cause is re-read (`whyLost`). |
| 4 | SHOULD-FIX | Decision audit guard could match another decision in the same millisecond | Fixed: `review_mutation_id` column, guard on it. |
| 5 | SHOULD-FIX | Stored display name is a copy | Follow-up: `reservation_id` is authoritative; the public reader (person board slice) must join the active reservation. |
| 6 | SHOULD-FIX | Test gaps | Added: disabled reviewer, own profile, rejected entry, lost-update audit, released name, resubmit race; endpoint layer (403 for non-reviewers, cross-site submit refused) in tests/person-profile-http.test.ts. |
| 7 | NIT | Reviewer saw their own entry | Fixed: queue excludes it. |
| 8 | NIT | Client bundle imported the service | Fixed: `lib/people/profile-shared.ts`. |
| 9 | NIT | No rate limit / 503 on decisions | Fixed: `peopleReview` limit, try/catch. |
| 10 | NIT | 0045 after the 0039–0044 gap | Independent: none of 0039–0044 touches `person_profiles`, reservations, accounts or platform roles. |
| 11 | NIT | Reason shown to the applicant | Fixed: the field says so. |

## Second review — People board (commit 9a191ba)

Initial verdict: **REQUEST CHANGES**.

| # | Severity | Finding | Outcome |
|---|---|---|---|
| 1 | BLOCKING | Several live person universes/currencies summed into one score | Fixed: one universe (`PEOPLE_BOARD` campaign + currency), currency must match. Test. |
| 2 | BLOCKING | Draft/hidden universe credit reached the public board | Fixed: `u.state='published'`. Test. |
| 3 | BLOCKING | One account with two person participants listed twice | Fixed: unique index on `person_participants.owner_account_id` (0045). Test. |
| 4 | SHOULD-FIX | Disputed/reversed support counted | Fixed: only `confirmed`/`partially_reversed` support counts. Test. |
| 5 | SHOULD-FIX | Ledger row not matched to its support's recipient and currency | Fixed in the join. |
| 6 | SHOULD-FIX | Participant id sent to the browser as a React key | Fixed: keyed by rank; `PersonRow` has no id. |
| NIT | | Tie-break comment, portable HAVING, silent errors | Fixed: comment reworded, `HAVING SUM(...)`, error logged. Tests through `appendLedger`: follow-up with the People payment slice. |

Re-review of cec2648: **APPROVED** (no blocking findings; findings 1-6 verified fixed; the new unique index is safe because nothing inserts person participants yet). Should-fix: the board.ts comment no longer claims payments create the universe; TASKS records that the payment slice must create `people-launch`/EUR.

## Third review — People portraits (commit 8a932a9)

Verdict: **APPROVE** (no blocking findings). Verified: no pending/rejected/replaced photo leaks (same 404 for unknown and hidden ids), an approval of an old id cannot land on a replacement, byte-sniffed PNG/JPEG/WebP only with sandboxed headers, reviewer checked inside the write, upload and audit in one batch.

| # | Severity | Finding | Outcome |
|---|---|---|---|
| 1 | SHOULD-FIX | Public photos cached for ~6 minutes in shared caches after an entry is withdrawn | Fixed: `Cache-Control: no-cache` with ETag, so every view is re-authorized. |
| 2 | NIT | Every bad upload body reported as 413 | Fixed: 400 `invalid_request` unless the declared size is over the limit. |
| 3 | NIT | Bodies without Content-Length are read before the cap (shared `readJsonBody`) | Accepted: the cap still applies and uploads are limited to 10 an hour. |

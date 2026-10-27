# Independent AI review — PR #187 (account erasure, pricing CLI)

AI review, not legal approval. First verdict: **request changes**. Verified sound: marker guard, withdrawn-deletion race, foreign keys and triggers, quote escaping, partial unique index, open checkouts keep their version.

| # | Severity | Finding | Outcome |
|---|---|---|---|
| 1 | BLOCKING | TOTP secret and login name survived | Fixed: cleared with the account. Test. |
| 2 | BLOCKING | Drafts, mail addresses and consents kept the address | Fixed: drafts deleted; every mail record's address anonymised and pending mail cancelled; consents revoked and anonymised. The waitlist stays under its own consent rules (comment). Test. |
| 3 | SHOULD-FIX | Sole-owner check outside the write | Fixed: re-checked in the UPDATE. |
| 4 | SHOULD-FIX | One failing account stops the run | Fixed: per-account try/catch, `failed` counted and logged by id only. |
| 5 | SHOULD-FIX | Slug not anonymised | Comment: the person slug is the participant id, never a name. |
| 6 | SHOULD-FIX | Blocked owners never surfaced | Follow-up in TASKS (operator overview row). |
| 7 | SHOULD-FIX | Any campaign id accepted | Fixed: only `preseason`. Test. |
| 8 | SHOULD-FIX | People pricing activation had no effect | Fixed: refused; docs say People prices are a code change. |
| 9 | SHOULD-FIX | Atomicity relied on the import | Fixed: deactivation is guarded on the new id being free; a refused reuse deactivates nothing. Test. |
| 10 | SHOULD-FIX | Top-up floor | Documented: the floor is for tiers; business top-ups have their own minimum. |
| NIT | | name_key length, audit detail, hostile quotes test | Fixed. |
| Re-review | BLOCKING | Two consents of one purpose collided on the unique index and stopped erasure | Fixed: each consent gets its own address from its row id. Test. |
| Re-review | SHOULD-FIX | Reused operation id could activate a version without its audit row | Fixed: the operation id guards both statements. |

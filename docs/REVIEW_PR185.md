# Independent AI review — PR #185 (privacy row for individuals)

AI review, not legal approval. Initial verdict: **changes requested**.

| Severity | Finding | Outcome |
|---|---|---|
| BLOCKING | 2.3 (what is public) did not mention the approved photo | Fixed in all 20 languages, with "a person checks every name and photo before it is shown". |
| SHOULD-FIX | Translations dropped "on the board" | Fixed: every language names the ranking/board. |
| SHOULD-FIX | Row missed the photo-rights confirmation, image technical data, submission/upload audit | Fixed: all listed. |
| SHOULD-FIX | "10 years" had no start; "life of the entry" had no end in code | Fixed: "with the account; a photo until replaced or the account is closed; audit 10 years from the decision". Account deletion is manual today; TASKS records that it must include People rows and photo bytes. |
| SHOULD-FIX | PRIVACY_VERSION | Kept 2026-10-26: the People features and this text are not deployed yet (migrations 0039+ not applied on production). Bump the version if production accepted the earlier 2026-10-26 text before this is deployed. |
| NIT | fr "vérification", ko 관리 | Fixed: "modération", 모더레이션. |

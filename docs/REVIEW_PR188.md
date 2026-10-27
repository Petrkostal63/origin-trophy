# Independent AI review — PR #188 (advertising)

AI review. Verdict: **approve with should-fixes**; no blocking findings. Verified with probes: quoting, every refused case rolls back with no false audit, overlap rule, triggers on old rows, destination validation (no open redirect), superseded logo stops rendering, label in 20 languages, pages are dynamic.

| # | Severity | Finding | Outcome |
|---|---|---|---|
| 1 | SHOULD-FIX | A click still worked after the ad stopped rendering | Fixed: the click route uses the same conditions as the slot. Test. |
| 2 | SHOULD-FIX | Two approved logos would break campaign creation | Fixed: the latest approved logo is the creative. |
| 3 | SHOULD-FIX | Counts can be inflated (UA filter only) | Documented: indicative, not billable; sell by time. |
| 4 | SHOULD-FIX | Overlap per placement, not per page | Fixed: overlap is checked per surface. Test. |
| NIT | | aria-label read twice, noreferrer, silent truncation of the payment reference | Fixed. |

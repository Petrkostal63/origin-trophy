# Independent AI review — PR #184 (People payments)

Reviewer: fresh review agent, 2026-10-26. AI review, not legal approval.
Verdict: **OK to merge as a test-mode slice; not for live money until the items below are closed.** No blocking findings. Verified with probes: no paying without an approved entry or for another participant, safe participant-id collision, dispute and daily-limit guards, no live checkout under draft terms, null company metadata, session idempotency, reconcile on person orders, company-only code paths skip person orders without crashing.

| # | Severity | Finding | Outcome |
|---|---|---|---|
| 1 | SHOULD-FIX | Payment confirmed after the entry was withdrawn: money kept, not ranked, nobody told | Fixed for operators: the overview lists every person with live rank credit on a non-public entry as "refund owed". Automatic expiry of open sessions on rejection: follow-up. Test. |
| 2 | SHOULD-FIX | Operators could not see person money | Fixed: "Money by individual, live mode" in the operator overview. |
| 3 | SHOULD-FIX | A released name's money moves to the account's next name | **Founder decision needed** (see TASKS). |
| 4 | SHOULD-FIX | No own mail for person payments | Before live: confirm Stripe sends the receipt (Checkout collects the email; invoice e-mails must be on in Stripe), or add a person branch to payment mail. |
| NIT | | Shared rate-limit key, migration date in the future, unused value, no campaign window | Fixed: `peopleCheckout` limit, 2026-10-26 timestamp, unused read removed, the comment states pricing has no end date. |

`PERSON_PAYMENT_TERMS_FINAL` must stay false until 3 has a decision and 4 is confirmed.

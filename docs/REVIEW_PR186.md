# Independent AI review — PR #186 (support never moves to another name)

AI review, not legal approval. Verdict: **approve after should-fix**; no blocking findings. Board and overview SQL verified correct (no duplicate rows, credit and its later refunds on an old order excluded together, a refunded old order is no longer owed).

| Severity | Finding | Outcome |
|---|---|---|
| SHOULD-FIX | Terms could read as overriding the 14-day withdrawal | Fixed: "None of this affects your right to withdraw within 14 days." |
| SHOULD-FIX | Unclear whether a self-requested name change is refunded | Fixed: "including at your own request" is refunded. |
| SHOULD-FIX | "Refund in full" with no fallback | Fixed: to the original payment method or, if that fails, by bank transfer. |
| SHOULD-FIX (legal) | Keeping money as a sanction may be challenged (Directive 93/13, Civil Code §1813) | Founder declined a lawyer. Mitigated: the person is told why and may object; recorded in TASKS. |
| SHOULD-FIX | Refund-owed flag cannot tell a deliberate breach | Fixed: the overview shows the entry's last review reason next to the flag. |
| SHOULD-FIX | `cur` join duplication | Not possible: `person_profiles.account_id` is the primary key (commented). |
| NIT | Rank credit without order would not rank | Commented in board.ts. |

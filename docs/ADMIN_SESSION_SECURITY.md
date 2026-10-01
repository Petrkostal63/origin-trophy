# Administrator authentication integrity

Implementation/review note; not a product specification.

## Guard and transaction

The sign-in service verifies the password and, for an administrator, requires
an intact sealed TOTP enrollment. A missing decryption key or damaged/incomplete
enrollment rejects authentication rather than skipping the factor. The
bootstrap rejects admin/no-TOTP plans before any database write.

TOTP validation returns the matched counter; a boolean cannot prevent replay.
The SQL batch inserts a fresh session only while the account is enabled and
its credential algorithm/cost/salt/hash, platform role and exact enrollment are
the same facts inspected by this attempt. The matched factor step must exceed
the previously accepted step. An older code is therefore also rejected after
a future-window code was accepted.

The new random session ID marks the winner for the dependent counter update
and account.signin audit. A replay cannot use another attempt's winner. D1
batch atomicity is required: a statement failure rolls everything back. A
stale/replayed guard failure returns the existing neutral rejection; unrelated
database failures are not swallowed. Session secrets are hashed. No password,
factor secret, code or credential hash enters the audit JSON.

The stateless verifyTotp helper is for algorithm/window checks, not consumption.
Login uses matchingTotpStep and the consuming batch. RFC 6238 section 5.2
requires rejecting an OTP after successful validation:
https://www.rfc-editor.org/rfc/rfc6238#section-5.2 .

## Migration and rollout

0025_totp_replay.sql adds nullable accounts.totp_last_used_step constrained to
a nonnegative integer. Existing enrollments start with no consumed step.
Explicit operational re-enrollment resets the counter with a new factor.
There is no public API for resetting the consumed counter.

This depends on pending PR #54 and 0024_platform_roles.sql. No remote migration
or provisioning occurred. Independent review is required. Before combining
mail replay PR #86, reconcile its conflicting 0024 and test the complete fresh
and upgraded migration chain. Deploy code only after the column exists.

Business reviewer permissions remain independently guarded; an administrator
is not automatically granted them. PR #85 and mail replay PR #86 still need their own acceptance. Sign-in timing
PR #53 was independently accepted at 4fcab4ba362599eec1147169bd6569a5a314631c
and merged to main as 5279dea37c8be43784ccd7cc18ef063e0ccbfbb7 after this
correction was implemented. This branch still uses original #54 as its base:
integrate the new accepted main before final acceptance and preserve #53's
awaited bucketed rejection-audit contract. This patch does not enable customer
mail/payments or complete staff-role/workspace integration.

## Regression evidence

Against original #54 HEAD c14b7d2 the first 11-case reproduction failed ten
cases: missing factor, password-only bootstrap, replay, concurrent duplicate
login, four inspection/commit races, promotion with a newly enrolled factor,
and audit failure leaving a session. Later tests cover old-window replay,
damaged enrollment, missing envelope key and secret storage.

Tests use the real migrated SQLite schema, KDF, TOTP, encrypted factor and SQL
service. Simulated concurrent state changes happen at the commit boundary.
Concurrent batches serialize like D1, avoiding artificial nested transactions
on one SQLite connection. No production credentials are used.

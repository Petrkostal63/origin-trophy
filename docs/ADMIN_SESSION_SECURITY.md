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

The whole PR #54 foundation is included in PR #88, together with 0024_platform_roles.sql. No remote migration
or provisioning occurred. Independent review is required. Before combining
mail replay PR #86, reconcile its conflicting 0024 and test the complete fresh
and upgraded migration chain. Deploy code only after the column exists.

Business reviewer permissions remain independently guarded; an administrator
is not automatically granted them. Business workspace PR #85 is independently accepted; genuine reviewer provisioning and browser smoke remain outstanding. Mail replay PR #86 still needs full-line acceptance. Sign-in timing
PR #53 was independently accepted at 4fcab4ba362599eec1147169bd6569a5a314631c
and merged to main as 5279dea37c8be43784ccd7cc18ef063e0ccbfbb7 after this
correction was implemented. This branch now includes accepted main26fb4de694cf779748f969f8841560ab1f0175bd, preserving #53's awaited bucketed rejection-audit contract and #89's executed-query tests. This patch does not enable customer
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

## Browser mutation capability

The mutation guard returns a request-local context, not a boolean/null permission. Every current caller must adopt it (enforced by the return type). Authenticated non-exempt writes are wrapped in a D1 batch whose first statement asserts the original session is live, unrevoked and unexpired, and the current account is active, enabled and user/admin. The named CHECK in0026_mutation_authorization.sql aborts the whole batch on lost standing; the assertion is deleted before a successful commit. Binding and first/all execution remain wrapped, including WITH-prefixed writes. Existing domain SQL guards are retained. No shared context or browser identity assertion supplies this capability.

Only the named assertion failure becomes a generic authorization refusal. Other SQL failures still propagate to the existing service/HTTP boundary. Anonymous token/credential flows and named guest sign-out remain available as before. External queue acceptance is not a distributed DB transaction and is not retroactively undone by a later role change; no provider transport is enabled here.

### Execution-time expiry and typed rejection

The mutation assertion compares the stored session expiry to SQLite's clock evaluated inside the winning statement, with integer millisecond precision; equality is expired. No JavaScript timestamp is bound into this assertion, so network/DB queue delay cannot keep a timed-out session valid. SQLite documents that repeated 'now' evaluations in one step agree: https://www.sqlite.org/lang_datefunc.html . Test-only virtual SQL clocks retain existing deterministic fixtures; a separate native-clock delayed-batch regression verifies rejection and complete rollback without that override.

Brand-upload storage handling, registration validation and registration uniqueness-race recovery propagate only MutationPermissionError to the existing neutral403 authorization boundary. Existing invalid-input/storage-failure mappings remain unchanged.

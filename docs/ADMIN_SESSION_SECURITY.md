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

PR #88 includes the original PR #54 foundation and administrator migrations
0024_platform_roles.sql, 0025_totp_replay.sql and
0026_mutation_authorization.sql. It was independently accepted at exact
da4b5c969435cda2f4991f5db709004c17a21179 and merged as main
da9f36edbc2b0ea70b9a02e47ddcae75a6646033. Mail PR #86 was independently
accepted at exact 75be0a42530f76339afb91316c30fbf55e2e5489 and merged as main
53f8b0b597fccb11633434946cf16a7192cee0ad. Its migration now uses 0027;
the numbering collision is resolved locally and admin 0024–0026 remain intact.

PR #90, codex/private-reviewed-release, integrated only this accepted main.
Turing independently APPROVED WITH FOLLOW-UP exact
f72a53048c7f96a0499426bdccd93d770f132d57, including seven lifecycle regressions.
Actual CI 36878096497 passed 736 tests and check/lint/build (0 lint errors,
3 existing warnings); tree 6850de24885bdf91aa9b52477272822803628033.
It merged as main bf966c0e65cb2f0fcf2e6181749e851dedef4d57;
actual main CI 36880024373 is SUCCESS.

Post-deployment checks verified the required account role/TOTP fields and
mutation_authorization_guards/mail_provider_requests tables. The internal MFA
envelope key is configured as a base64-encoded 32-byte AES key, key ID
sites-private-k1, with a DPAPI-protected backup. No secret value is documented.
CSRF protections are preserved. There are 0 application accounts, so genuine
admin/TOTP provisioning and authenticated operational browser proof remain
outstanding. Follow docs/OPERATIONAL_ACCOUNTS.md for provisioning; schema/key
presence alone does not prove a working app-admin or Business reviewer session.

/admin remains a placeholder without operational tools. Business workspace
PR #85 is independently accepted, but genuine reviewer provisioning and browser
smoke remain outstanding. Business reviewer standing and work-domain proof are
separate from the administrator role; that role grants neither automatically.
CSRF/session protections remain in force. No live provider, customer mail,
payments, payouts or queue/scheduled drain is enabled by this integration.

The verified full-foundation rollout at Sites version 7 deployed exact
f72a53048c7f96a0499426bdccd93d770f132d57.
Deployment appgdep_6abea27785f881918c977aedb68f9579 SUCCEEDED, environment
revision 6; policy revision 3 remains single-owner private, without external access.
The owner browser rendered the homepage and real empty board. With the standard
OAI-Sites-Authorization Bearer format, owner GET /, /sign-in and /api/auth/csrf
returned 200; the CSRF token field was present, with no value recorded.
Anonymous homepage/sign-in/CSRF/brand-mark/email-preview GETs remained 401.
This proves owner API reads, not an app session, sign-in success or admin/reviewer
standing. The earlier raw-header-format 401 probe is superseded.
docs/PRIVATE_SITE_UPDATE.md records that rollout’s exact opaque version and
remaining gates. The documentation/banner handoff has no authentication or
provider behavior changes; any private banner publication needs its own
independent exact-source review and passing CI. Record any subsequent deployed
version in master issue #6; no later version is claimed here.

### Superseded historical provenance

Sign-in timing PR #53 was accepted at 4fcab4ba362599eec1147169bd6569a5a314631c
and merged as main 5279dea37c8be43784ccd7cc18ef063e0ccbfbb7. Subsequent
accepted main 26fb4de694cf779748f969f8841560ab1f0175bd preserved its awaited
bucketed rejection-audit contract and PR #89 executed-query tests. These are
historical foundations; earlier statements that PR #88/#86 acceptance or
migration-number reconciliation remained pending are superseded above. Earlier
version-6 and pending schema/key rollout statements are also historical;
the verified full-foundation rollout at version 7 does not establish
account/provider readiness.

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

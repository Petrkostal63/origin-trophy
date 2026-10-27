# Operational accounts — `admin-origin` and `guest`

The operational accounts are provisioned manually by a trusted operator; this
document does not assert that either account exists in any database. The operator
chooses the password at an echo-free local terminal prompt.

| account | role | signs in as | second factor | may change data |
| --- | --- | --- | --- | --- |
| `admin-origin` | `admin` | `admin-origin` | yes, required | yes |
| `guest` | `guest` | `guest` | no | **no** |

Everyone who signs up on the site is `user`. The role is a different axis from
company membership and neither implies the other.

## What each role may do

- **`user`** — the product as everyone else has it. `/admin` does not exist for
  them: the route answers 404, not "you may not", so the surface cannot be
  enumerated by signed-in users.
- **`admin`** — reaches `/admin`. The page renders nothing by itself; every
  administrative action still authorises server-side in its own endpoint, so a
  page that renders is never the thing that decides what may be done.
- **`guest`** — reads public pages and already authorized account/company views; it does not gain new domain-read permissions and cannot change product data. Every
  state-changing endpoint passes through one gate (`guardMutation`), and a guest
  is refused there with `read_only_role` (HTTP 403). That is deliberate: a
  mutation written next month is refused for a guest without anyone remembering
  to add a check. The only exception is signing out, named explicitly, because a
  session you cannot end is worse than one you can.

  Guest browser mutations are refused before product writes. For an authenticated request that began before a demotion/revocation, the request-local database guard rechecks standing inside each write batch. Normal session-liveness metadata is still tracked; this is not a claim that reads perform no database writes. External provider events retain their separate verified boundary.

## Before the first run

1. **Migrations `0024_platform_roles.sql`, `0025_totp_replay.sql` and `0026_mutation_authorization.sql` must be applied to the target
   database**, along with everything before it. For the founder preview that is
   `npm run cf:preview:migrate`; `cf:migrate` is the production command and must
   not be used for the preview.
2. **Wrangler must be signed in** as the account that owns the database.
3. **The locally installed Wrangler must be the reviewed version `4.92.0`.** The
   script refuses another version before reading a password or contacting D1.
4. **Supply a nonsecret `--operator` self-description and `--reason`** identifying
   the human doing the approved manual operation and why. These are required; do
   not put passwords, factor keys, or other secrets in either field. Wrangler
   authenticates database access; the script does not authenticate an application
   operator. These descriptions are not proof of identity or an application role.
5. **For any account enrolling a factor (required for `admin-origin`):** `AUTH_MAIL_ENVELOPE_KEY` must be in your
   environment, the same key the deployment holds. The second-factor secret is
   sealed with it, so a database read alone yields nothing usable — and a
   deployment without that key locks the administrator out rather than waving the
   second factor through.

## Creating them

Run these in a real terminal. The script refuses `--no-totp` for administrators before prompting or writing.
It refuses to read a password from a pipe,
so it cannot be run from CI or a script — which is the point.

The administrator, with a second factor:

```bash
npm run account:bootstrap -- --username admin-origin --role admin --database origin-trophy-preview --operator "Your name / approved operator" --reason "Approved initial administrator provisioning"
```

The guest, without one:

```bash
npm run account:bootstrap -- --username guest --role guest --database origin-trophy-preview --no-totp --operator "Your name / approved operator" --reason "Approved guest provisioning"
```

For the production database, use `--database origin-trophy-production`.

What happens:

1. It validates the options, terminal, and reviewed Wrangler version, prints the
   proposed operation and its generated UUID, and asks you to confirm. You may
   supply a UUID with `--operation-id` to correlate an approved operation.
2. It reads the existing account's actual ID with a SELECT through Node's
   `process.execPath` and Wrangler's JavaScript entry. No shell processes the
   arguments, including on Windows; complete SQL and paths with spaces stay intact.
3. It asks for the password twice with echo off, streams UTF-8 correctly even when
   characters arrive across byte boundaries, and deletes whole Unicode graphemes
   on backspace. Enter, Ctrl-C, EOF and input errors restore the previous raw mode,
   flow state and listeners. Ctrl-C cancels without provisioning.
4. It derives the existing scrypt credential locally at the application's pinned
   cost. It seals any TOTP secret against `totp:<actual-account-id>`. The password
   never becomes a file, argument, database value, log or printed error.
5. It writes one SQL file outside the repository with POSIX mode `0600`; Windows
   access follows the temporary directory's ACL, so use a private OS account/temp
   directory. The file contains a credential hash and encrypted factor, not their
   plaintext. The file and directory are removed in a finally block on normal
   success or failure; abrupt OS/process termination can leave the file behind.
6. One remote D1 import applies account role/name, credentials, encrypted factor,
   replay-state reset, session revocation, and the final audit INSERT together.
   Import briefly blocks other database queries. Audit or other SQL failure restores
   the original database state. A stale account ID or duplicate operation UUID also
   fails the operation; it cannot silently bind a factor to another account.
7. Child output is captured, Wrangler disk logs and telemetry are disabled, and
   provider errors are replaced with a fixed nonsecret message. Successful import
   must be confirmed by Wrangler's JSON result before printing success.
8. After confirmed success, an enrolled factor's `otpauth://` URI and manual key
   appear once for enrollment. This is deliberate sensitive terminal output:
   disable terminal recording/transcripts and do not copy it into logs or chat.
   The database stores only the encrypted factor; the audit stores no factor value.

### Audit and remote atomicity

Each operation appends `account.operational_provisioned` to `audit_events` with
`target_id` read from the actual account row and `actor_id=NULL`. Details contain
`source=trusted_manual_cli`, operator self-description, reason, operation UUID,
assigned role and username, credential replacement, factor enrollment/removal,
replay reset, and the exact number of previously live sessions revoked. They
contain no password, hash, salt, factor plaintext/envelope, or session token.
The script does not confer company/work-email proof or enable mail.

Atomicity was independently checked against bundled Wrangler **4.92.0**
(`node_modules/wrangler/wrangler-dist/cli.js`, `executeRemotely`): remote
`--file` uploads the entire file to D1's **import** endpoint, polls until
`status=complete`, and explicitly documents restoration on failed execution.
It does not run the statements as separate remote query calls. Cloudflare's
[import/export guide](https://developers.cloudflare.com/d1/best-practices/import-export-data/)
identifies `d1 execute --remote --file` as import and requires removing manual
transaction statements. The
[import API reference](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/import/)
documents that imports block D1 while running. No `BEGIN`, `COMMIT` or
`ROLLBACK` is emitted. A plain local SQLite `exec` script is not evidence of
remote atomicity; regression tests explicitly model the verified import contract
with a local transaction and inject a final audit failure to assert full rollback.
No live remote rollback experiment has been performed by these tests.

If Wrangler changes, bootstrap fails closed until its remote import behavior and
logging controls are independently reverified and the pin/tests updated. Do not
bypass this by running individual provisioning statements manually.

If the process loses its response, do not assume rollback or automatically retry:
the server may have committed successfully. Query `audit_events` for the printed
operation UUID (audit ID `bootstrap:<UUID>`) with a read-only database command.
A present row confirms that operation committed. Resolve an in-progress import
before retrying; use a new approved operation UUID and choose new credentials if
another run is needed. Reusing a committed UUID fails and rolls back rather than
silently provisioning again.

Choose the passwords yourself, in your password manager, at least 12 characters.
Do not send them to anyone, do not put them in the repository, an issue, a
GitHub Secret or a chat message. Nobody but you needs them: there is no
mechanism here that reads a password back, including for me.

## Signing in

Both accounts sign in at `/sign-in` from anywhere — the normal login page, no
special URL, no local-only path. Enter the **login name** (`admin-origin` or
`guest`), not an email address. The field accepts either; an address is treated
as an address, anything else as a name.

For `admin-origin`, the password alone is answered with "a code is wanted" and a
six-digit field appears. A successfully used code cannot sign in again; wait
for the authenticator to produce its next code before a second login.
That refusal only happens when the password was right,
which is why it is the one message that reveals the next step.

## Re-running it

Running the bootstrap again for the same account is how you change its password.
It keeps the actual account ID, replaces the credential and factor state, resets
the TOTP replay counter, revokes existing live sessions, and appends a new audited
manual operation atomically. An audit failure leaves the old account and sessions
intact. It never creates a second account for the same operational address.

## What these accounts are not

- They receive no mail, ever. Their addresses are `admin-origin@accounts.invalid`
  and `guest@accounts.invalid` — a reserved domain that can never resolve. The
  address exists because the column is `NOT NULL` and unique, not because
  anything sends to it.
- Once provisioned they are real rows, subject to the same domain authorization as other accounts; this document does not imply provisioning occurred.
- The guest is not a weaker administrator. It is a reader, and the gate it is
  refused at is the same gate that protects everything else.

## Rate limiting and lockout

Sign-in is limited both per client and per account, so guessing at
`admin-origin` from many addresses is counted against the account as well. A
wrong second-factor code is refused with the same neutral rejection shape as a wrong password. Rejected-password paths preserve the configured derivation and awaited bucketed audit; MFA failures are also bucketed. These structural guarantees are not a claim of exact latency equality.

If you lose the second factor, re-run the bootstrap. There is deliberately no
"disable the second factor" switch reachable from the application.

## Company reviewers (`account:grant-role`)

Approving a company needs the `reviewer` role in `platform_roles` on an
ordinary, signed-up account. That account must also hold a verified work
mailbox. Nothing in the product grants that role. Before 2026-10-14 the only way
was a raw database edit; the local end-to-end run found this gap. The trusted
manual CLI does it now, in one atomic import with its audit event:

```bash
npm run account:grant-role -- --email founder@example.com --role reviewer --database origin-trophy-preview --operator "Your name" --reason "First company reviewer"
```

- **Before you run it.** The account must exist, have a verified e-mail and a
  verified work mailbox. To get the work mailbox, verify one in a Business
  application draft (`/join/business`, "Send confirmation to the work e-mail").
  The draft never needs to be submitted. The script states which condition is
  missing before asking anything.
- **Revoking.** Add `--revoke` to take the role away. `--role operator` grants
  the operator tools (re-entry, top-up caps) the same way.
- **Audit.** Each run writes one `platform_role.granted` or
  `platform_role.revoked` audit event with ID `platform-role:<operation UUID>`.
  If the account does not qualify, nothing is written at all.
- **Where to use it.** Run it only in a real terminal, signed in to Wrangler
  4.92.0. For production, use `--database origin-trophy-production`.

The reviewer then sees a Business review link on `/account` and works at
`/review`.

## Releasing a People name (`people:release-name`)

When a reserved name impersonates a real person or brand, an operator releases
it with a reason, in one atomic import with its audit event:

```bash
npm run people:release-name -- --name "Jana Nová" --database origin-trophy-preview --operator "Your name" --reason "Impersonation report #12"
```

- The name is matched the way it was reserved (case, diacritics and punctuation
  ignored). The script shows the holder's e-mail and asks before writing.
- The row is kept with `released_at`; its Founding Member ordinal is never
  reissued. The name is free to reserve again at once.
- Each run writes one `person.name_released` audit event with ID
  `name-release:<operation UUID>`, the operator, the reason, the name and the
  ordinal. With no active reservation under that name, nothing is written.
- The holder is not notified automatically; tell them by e-mail.

## Company ownership transfer

Founder decision 2026-10-26: when an owner leaves or hands the company over, an
operator transfers ownership from a terminal. There is no web surface yet.

```
npm run company:transfer-owner -- --company <slug> --from <current-owner-email> --to <new-owner-email> \
  --previous-owner admin|remove --database <d1-name> --operator "Your name" --reason "Why"
```

Before running it, the new owner signs up, verifies their e-mail, starts a
Business application draft and verifies a work mailbox on the company's own
domain (they do not submit it). The command takes their company claim from that
draft, makes them owner, and keeps the previous owner as `admin` or removes
them. It writes everything, including a `company.owner_transferred` audit event
with your name and reason, in one import. If `--from` is no longer the owner,
or the new owner does not qualify, nothing is written.

## Changing prices (`npm run pricing:activate`)

Prices live in `pricing_versions`, one active version per campaign. Only the company campaign `preseason` can be repriced this way: People checkout still charges its fixed list `people-eur-v1` (from EUR 10), so changing it needs a code change. To change them without a code release, write the new price list as JSON (same shape as `launchPricing` in `lib/preseason/rules.ts`, with a new `id`) and run:

    npm run pricing:activate -- --file prices.json --database origin-trophy --operator "Petr" --reason "Why"

It prints the tiers, asks for confirmation and, in one atomic import, deactivates the current version, activates the new one and writes a `pricing.activated` audit row. A version id can be used only once; no tier may be below EUR 10. Orders already placed keep their version. Update the public price text (payment terms, rules page) in the same change if the visible prices move.

## Selling an ad (`npm run ads`)

Ads are separate from the board: an ad never changes a sponsored position. A placement is a labelled slot on a page (`home` below the homepage board, `rankings` below the full board) with a price and a sales window; a campaign shows one verified company's **approved** logo, a short headline (80 characters) and an https link.

1. Create the placement once, from JSON `{"id":"home-sponsor","name":"Homepage sponsor","surface":"home","priceMinor":20000,"startsAt":<ms>,"endsAt":<ms>,"disclosure":"Advertisement"}`:
   `npm run ads -- placement --file placement.json --database origin-trophy --operator "Petr" --reason "Why"`
2. After the company paid (invoice by hand), create the campaign from `{"id":"spring-acme","placementId":"home-sponsor","companySlug":"acme","headline":"…","destination":"https://…","startsAt":<ms>,"endsAt":<ms>,"paymentReference":"INV-…"}`:
   `npm run ads -- campaign --file campaign.json …`
3. Check it and approve: `npm run ads -- approve --id spring-acme …` (also `reject`, `pause`). An approval that overlaps another approved campaign in the same placement is refused.

The slot shows nothing unless a campaign is approved, inside its dates and the company's logo is still the approved one. It is always labelled "Advertisement" in the visitor's language, and the link is marked sponsored. Impressions and clicks are daily totals in `ad_stats` with obvious bots excluded by their user agent: they are **indicative, not verified or billable figures**, so sell placements by time, not by impressions. The `--reason` of approve, reject or pause is stored as the campaign's review reason. Every step is in `audit_events`.

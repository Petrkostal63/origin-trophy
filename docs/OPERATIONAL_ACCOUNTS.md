# Operational accounts — `admin-origin` and `guest`

Two accounts exist that nobody signs up for. They are created by hand, once, by
the founder, and their passwords never exist anywhere a second person could read
them.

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
- **`guest`** — reads the whole product, changes none of it. Every
  state-changing endpoint passes through one gate (`guardMutation`), and a guest
  is refused there with `read_only_role` (HTTP 403). That is deliberate: a
  mutation written next month is refused for a guest without anyone remembering
  to add a check. The only exception is signing out, named explicitly, because a
  session you cannot end is worse than one you can.

  So a guest triggers no payment, no mail, no webhook and no external call at
  all — not because each of those was blocked one at a time, but because nothing
  a guest does ever reaches a write.

## Before the first run

1. **PR #49 must be merged.** The bootstrap hashes the password with the same
   code the application verifies it with. Until #49 is in, that code is PBKDF2
   at 600k iterations, which the Workers runtime refuses — a credential written
   now could never be verified in the deployed app. After #49 it is scrypt, and
   it works. This is an ordering requirement, not a preference.
2. **Migration `0024_platform_roles.sql` must be applied to the target
   database**, along with everything before it.
3. **Wrangler must be signed in** as the account that owns the database.
4. **For `admin-origin` only:** `AUTH_MAIL_ENVELOPE_KEY` must be in your
   environment, the same key the deployment holds. The second-factor secret is
   sealed with it, so a database read alone yields nothing usable — and a
   deployment without that key locks the administrator out rather than waving the
   second factor through.

## Creating them

Run these in a real terminal. The script refuses to read a password from a pipe,
so it cannot be run from CI or a script — which is the point.

The administrator, with a second factor:

```bash
npm run account:bootstrap -- --username admin-origin --role admin --database origin-trophy-preview
```

The guest, without one:

```bash
npm run account:bootstrap -- --username guest --role guest --database origin-trophy-preview --no-totp
```

For the production database, use `--database origin-trophy-production`.

What happens:

1. It prints what it is about to do and asks you to confirm.
2. It asks for the password **twice**, with the terminal's echo off. Nothing
   appears on screen.
3. It hashes the password locally, with the application's own hashing code. Only
   the hash is written. The password is never put in a file, never passed as an
   argument (which would put it in your shell history and in the process list),
   never printed and never logged.
4. The SQL goes to a temporary file outside the repository, `0600`, deleted
   immediately afterwards.
5. For the administrator it prints an `otpauth://` URI **once**. Scan it into
   your authenticator app before closing the terminal. It is not stored anywhere
   readable and is not shown again — if you lose it, re-run the bootstrap to
   enrol a new one.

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
six-digit field appears. That refusal only happens when the password was right,
which is why it is the one message that reveals the next step.

## Re-running it

Running the bootstrap again for the same account is how you change its password.
It keeps the account, replaces the credential, and revokes every session that
existed under the old password. It never creates a second account.

## What these accounts are not

- They receive no mail, ever. Their addresses are `admin-origin@accounts.invalid`
  and `guest@accounts.invalid` — a reserved domain that can never resolve. The
  address exists because the column is `NOT NULL` and unique, not because
  anything sends to it.
- They are not test fixtures. They are real rows in the real database, subject to
  the same authorization as every other account.
- The guest is not a weaker administrator. It is a reader, and the gate it is
  refused at is the same gate that protects everything else.

## Rate limiting and lockout

Sign-in is limited both per client and per account, so guessing at
`admin-origin` from many addresses is counted against the account as well. A
wrong second-factor code is refused exactly like a wrong password, and the
timing does not distinguish an account that exists from one that does not.

If you lose the second factor, re-run the bootstrap. There is deliberately no
"disable the second factor" switch reachable from the application.

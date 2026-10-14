# Origin Trophy — deployment (Cloudflare)

**Status (2026-09-24): the founder preview is live, behind Access.** The
one-time setup below (steps 1-9) was run on 2026-09-24 with the founder's
explicit approval, ahead of the final review of this runbook's pull request: Zero
Trust Free (team `origintrophy`), Access for all Workers (All traffic, reusable
policy "Founder only": petrko63@gmail.com, One-time PIN login), Wrangler login,
D1 `origin-trophy-production` (EU jurisdiction, migrations 0000-0018), an
unreachable bootstrap deploy, `AUTH_CSRF_SECRET`, then the preview on
`https://origin-trophy.petrko63.workers.dev`, with the gate check passing on
every path. Nothing about DNS, the nameservers, the domain or the live site has
changed.

**Deployed now (2026-09-25):** `main` `1a6447dee5dad1616f195a97df54e8875fc40da5`
(the merge of #45), Worker version `bea73436-cfc0-4d15-b0e3-27fbed5a6022`. The
database has migrations `0000`-`0021`; the D1 Time Travel bookmark taken before
`0020` and `0021` was
`00000005-00000002-000050f1-4f1041f2e8378ef25c8a8cbdb081a674`. The gate check
passed on `/`, `/api/auth/csrf`, `/sign-in` and a static asset: all four stop at
the `origintrophy.cloudflareaccess.com` login.

**The mail Worker exists and sends nothing.** The queues `origin-trophy-mail`
(id `57691b68c6fe4d95a8ca153960b8313e`) and `origin-trophy-mail-dlq` (id
`4a5afad00df44895b685c948c0cd9d53`) were created on 2026-09-25, and
`origin-trophy-mail` is deployed as version
`785bc455-3e45-4d8a-8dc6-10676db6eb73`: consumer of that queue, cron every
minute, `MAIL_ENABLED` `"false"`. `AUTH_MAIL_ENVELOPE_KEY` is set in its secret
store (generated and piped, never displayed); `RESEND_API_KEY` is not, because
the Resend account does not exist yet. The application has no queue bindings, so
nothing writes an intent, and the mail routes still answer 503. The verified
starting state and the reasons for the move are in
`docs/HOSTING_MIGRATION_CLOUDFLARE.md`. This file is the runbook: what gets
deployed, the one-time setup, the founder-only preview, and how the domain and
routine deployments follow.

The order is fixed: **Access first, then a Worker nobody can reach, then its
secret, then the founder-only preview on workers.dev.** DNS, nameservers and the
domain are touched only after the founder has tested the preview and accepted it.
At no point is a Worker publicly reachable, and at no point does a reachable
Worker lack its secret.

## What gets deployed

- **One Worker**, `origin-trophy`, on the founder's Cloudflare account
  (`afd50342ae6cd4bc20c74321d85b3f1d`), on the **Workers Paid** plan.
- **One D1 database**, `origin-trophy-production`, bound as `DB`, migrated from
  `drizzle/` by `wrangler d1 migrations apply`. D1 applies each migration file as
  one transaction.
- **Two phases of that one Worker**, each with a committed descriptor:

  | Phase | Descriptor | Answers on | `APP_BASE_URL` |
  |---|---|---|---|
  | founder preview | `deploy/cloudflare.preview.json` | `https://origin-trophy.petrko63.workers.dev` only, behind Access | exactly that address |
  | production | `deploy/cloudflare.production.json` | no workers.dev address; the domain from the domain phase on | `https://origintrophy.com` |

  The Origin check accepts form posts from exactly one origin, `APP_BASE_URL`.
  The preview cannot use `https://origintrophy.com` (every form would be
  refused), and production must never use a workers.dev address, so each phase
  carries its own and nothing accepts more than one origin.
- **Generated configs.** `npm run build` writes `dist/server/wrangler.json` with a
  placeholder database for local preview and ChatGPT Sites. `npm run cf:config`
  (production) and `npm run cf:preview:config` (preview) overlay their descriptor
  onto it and write `dist/server/wrangler.production.json` or
  `dist/server/wrangler.preview.json`. A command only ever reads its own phase's
  file. The overlay refuses to write a config while the database id is a
  placeholder, while a variable looks like a secret, while the descriptor is for
  the other phase, or while `APP_BASE_URL` is not exactly that phase's origin.
  Neither phase enables per-version preview URLs.
- **The mail Worker**, `origin-trophy-mail` (P0.4, `workers/mail`), with **one
  queue**, `origin-trophy-mail`, and its dead-letter queue,
  `origin-trophy-mail-dlq`. The application writes mail intents (a password
  reset, an e-mail verification, a work-email verification) to the queue. The
  mail Worker prepares each one (token, audit event and sealed outbox row, in one
  transaction) and sends it through Resend. It uses the same database and has no
  address. Its config is written from the same descriptors, by the same
  commands, to `dist/mail/wrangler.preview.json` or
  `dist/mail/wrangler.production.json`. See "The mail Worker" below.

`petrko63` is the account's workers.dev subdomain (Workers & Pages → Account
details, read 2026-09-23). The preview descriptor pins it as
`workersDevSubdomain`, and the overlay accepts exactly
`https://<workerName>.<workersDevSubdomain>.workers.dev` as the preview's
`APP_BASE_URL`, nothing else; a test pins the committed value. If the founder
renames the subdomain, the descriptor and that test change together in a reviewed
pull request.

## Configuration

| Name | Kind | Set in | Value |
|---|---|---|---|
| `DB` | D1 binding | both descriptors | `origin-trophy-production` |
| `APP_BASE_URL` | variable | each descriptor | see the table above |
| `APP_ENV` | variable | both descriptors | `production`. Forces `Secure` cookies. The preview runs exactly as production does. |
| `RESEND_WEBHOOK_SECRET` | secret | Worker secrets | The `whsec_` signing secret Resend shows for the webhook endpoint `<APP_BASE_URL>/api/webhooks/resend`. It only verifies incoming deliveries. Until it is set, the endpoint answers 503. Set by the founder at the `wrangler secret put` prompt (docs/EMAIL.md, gate 4). |
| `AUTH_CSRF_SECRET` | secret | Worker secrets | 32 random bytes, base64. Set by the founder. Never in the repository, CI, a chat, a file or a plain variable. |
| `AUTH_RESET_QUEUE`, `AUTH_VERIFICATION_QUEUE`, `BUSINESS_WORK_EMAIL_QUEUE` | queue bindings | written by the overlay | All three name the one mail queue, and only while the descriptor's `mail.vars.MAIL_ENABLED` is `"true"`. Otherwise they are absent, and password reset and e-mail verification answer 503, which is the truthful state. |

The mail Worker's own configuration:

| Name | Kind | Set in | Value |
|---|---|---|---|
| `DB` | D1 binding | written from the descriptor | the application's database |
| `APP_ENV`, `APP_BASE_URL` | variables | copied from the phase's own `vars` | so the links in mail point where the application is served |
| `MAIL_ENABLED`, `MAIL_PROVIDER`, `COMPANY_EMAIL_READY` (and the other `MAIL_*` of `lib/email/config.ts`) | variables | the descriptor's `mail.vars` | committed with `MAIL_ENABLED` `"false"`. The overlay refuses a combination `lib/email/config.ts` would refuse. |
| `AUTH_MAIL_ENVELOPE_KEY_ID` | variable | the descriptor's `mail.vars` | `k1`: the name of the envelope key, not the key |
| `AUTH_MAIL_ENVELOPE_KEY` | secret | mail Worker secrets | 32 random bytes, base64. Seals the links held in the outbox. Only the mail Worker has it. |
| `RESEND_API_KEY` | secret | mail Worker secrets | From the Resend dashboard. Only the mail Worker has it; the web application never does. |

A deployment replaces the Worker's variables with the ones in its config
(`--keep-vars` is not used), so switching phase switches `APP_BASE_URL`. Secrets
are never removed by a deployment.

Rotating `AUTH_CSRF_SECRET` invalidates only form tokens signed with the old
value: a form that is open in a browser at that moment has to be reloaded.
Sessions are not affected.

## One-time setup: the founder preview

👤 marks a step only the founder can take: a payment, a plan, consent to an
OAuth grant, or a credential. The other steps can be run by the implementation
agent once the 👤 step before them is done. Every change to a committed file
goes through a reviewed pull request. None of these steps touches DNS, the
nameservers, the domain or the live site.

1. 👤 **Workers Paid** on the account. This is a billing change. It is required:
   password hashing (PBKDF2-SHA256, 600,000 iterations) costs about 370 ms of CPU
   per sign-in, and the Free plan allows 10 ms.
2. 👤 **Zero Trust**, Free plan: Cloudflare dashboard → *Zero Trust*, choose a
   team name, choose the Free plan. Access for Workers needs it; the Workers
   overview says so until it exists. Note the team name: the login lives on
   `<team>.cloudflareaccess.com`, and the gate check in step 9 needs it.
3. 👤 **Put every Worker on the account behind Access, before any exists.**
   *Workers & Pages* → the *Protect all Workers* (Cloudflare Access) card →
   *Enable Access* → **All traffic** (not "Previews only", which would leave the
   workers.dev address public) → a policy that admits the founder alone → *Apply*:
   - *Cloudflare account* (members of this Cloudflare account; the founder is the
     only member), or
   - a reusable Access policy (*Zero Trust* → *Access* → *Policies*) that includes
     exactly the founder's e-mail address, signed in with a one-time PIN.

   **Never** an *Email domain* policy for `gmail.com`: that admits every Gmail
   user. Access for Workers covers workers.dev, preview URLs, routes and custom
   domains alike, and it is enforced by Cloudflare before the Worker runs, so it
   also protects the static assets. The account has no other Workers (checked
   2026-09-23), so nothing else is affected.
4. 👤 **Wrangler login** on the machine that runs the setup: `npx wrangler login`,
   then approve in the browser. `npx wrangler whoami` must show the account
   above.
5. **Create the database**:
   `npx wrangler d1 create origin-trophy-production --jurisdiction eu`. The EU
   jurisdiction keeps the data stored and processed in the EU (GDPR); Workers
   reach it from anywhere. It can only be set at creation. Put the printed
   `database_id` into the **production** descriptor through a reviewed pull
   request. The id identifies the database and is not a secret. Done 2026-09-24:
   `c15f5004-18a3-4c14-a93e-66c2dde446a4`, region EEUR, jurisdiction `eu`.

   The founder preview has its **own** database, created the same way
   (`origin-trophy-preview`, `31a06960-5847-4097-a395-7c60b7c76f9a`, same
   jurisdiction), named only in the preview descriptor. A test holds the two
   descriptors to *different* databases, because sharing one meant testing
   sign-up wrote a real account into production data.
6. **Bootstrap deploy, unreachable**, from an up-to-date `main`: `npm run build`,
   `npm run cf:migrate`, then `npm run cf:deploy`. This deploys the *production*
   phase: no workers.dev address, no route, no domain, and Access in front of it
   anyway. The Worker now exists so that its secret can be set; nobody can reach
   it.
7. 👤 **Set the runtime secret, immediately.** This generates the secret and pipes
   it straight to Cloudflare, so the value is never displayed, copied or stored
   anywhere:

   ```bash
   node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64'))" | npx wrangler secret put AUTH_CSRF_SECRET --name origin-trophy
   ```

   `wrangler deploy --secrets-file` could set it during step 6, but it reads the
   secret from a file, and this secret is never written to one.
8. **Open the founder preview**: `npm run cf:preview:migrate`, then
   `npm run cf:preview:deploy`. The Worker now answers on
   `https://origin-trophy.petrko63.workers.dev`, behind Access.

   The migration command matters as much as the deploy. `cf:migrate` writes the
   *production* descriptor and applies the chain to `origin-trophy-production`;
   only `cf:preview:migrate` applies it to `origin-trophy-preview`. Using the
   wrong one migrates production while the preview's schema stays behind the code
   deployed on top of it.
9. **Check the gate from outside**, before anyone uses the address:

   ```bash
   npm run cf:verify-gate -- https://origin-trophy.petrko63.workers.dev --team <team name from step 2>
   ```

   Every checked path (a page, `/api/auth/csrf`, `/sign-in` and a static asset)
   must answer with a redirect into that team's login on
   `<team>.cloudflareaccess.com`, or to `/cdn-cgi/access/` on the same host.
   Another team's login, like anything else, fails the check; see "If the gate
   check fails".
10. 👤 **Test on phone and PC.** Sign in through Access, then check at least:
    the homepage and the "Where do you belong?" choice, `/api/auth/csrf` returns
    200, sign-up and sign-in, starting a Business application, `/people`.

The preview is the same Worker code as production with its **own** database,
`origin-trophy-preview`. Data created while testing stays there and never
appears in `origin-trophy-production`. That is the whole point of the
separation: testing sign-up no longer writes a real account into production
data.

What passes here is still what goes live, because the code and the migration
chain are the same. What does *not* carry over is the data, so a check that
depends on a row created in the preview proves nothing about production.

If "Install app" does not appear in the preview, that is expected: browsers
usually fetch the web-app manifest without cookies, so Access intercepts it.

### Updating the preview

From an up-to-date `main`: `npm run build`, `npm run cf:preview:migrate`,
`npm run cf:preview:deploy`, then the gate check again. Once the mail Worker
exists, also `npm run cf:mail:preview:deploy`. The GitHub workflow is not used
during the preview (below).

**Never `cf:migrate` here.** It is the production command, and running it while
updating the preview would apply a schema change to `origin-trophy-production`
and leave `origin-trophy-preview` stale - the exact coupling the separate
preview database exists to remove. A test pins each command to its own
descriptor so the two cannot drift.

**The mail Worker and its queue are shared between the two phases**, and that is
deliberate while only one phase is live at a time. It also means the consumer's
database binding is whichever phase was deployed last: `cf:mail:preview:deploy`
binds it to the preview database, `cf:mail:deploy` to production. So while the
founder preview is the live phase, do not deploy the production mail Worker - it
would rebind the shared consumer to production and the preview's queued mail
would be prepared against the wrong database. Switching phases means deploying
both the application and the mail Worker for that phase, in that order.

## The mail Worker

It consumes the mail queue in batches of up to 10. Each intent is prepared by
the reviewed service method for its kind. An intent that was already prepared
(the queue delivers at least once) is recognised by its request id and never
gets a second token. An intent that is malformed, of an unknown kind or older
than 15 minutes is acknowledged and dropped. Only a failed preparation is
retried, after 30, 60, 120 and then 240 seconds. After 5 retries the queue moves
it to the dead-letter queue, which nothing consumes. Its messages are stale
anyway and are there to be looked at.

Sending happens after each batch and once a minute. A mail whose delivery failed
waits 30 s, then 1, 2, 4, 8 and 15 minutes before the next attempt. It is resent
byte for byte under the same Resend idempotency key, and it is parked as
`failed` after 8 attempts. The Worker logs counts only, never an address, a
token or a link.

It refuses to half-work. Without the database, a mail configuration
`lib/email/config.ts` accepts with `MAIL_ENABLED` `"true"`, and the envelope
key, it prepares and sends nothing. The queue gets its batch back, and the
minute-by-minute drain stays quiet while mail is simply switched off.

### One-time setup

None of this sends mail: the committed descriptors keep `MAIL_ENABLED`
`"false"`, and the application stays without queue bindings.

1. **Create the queues**:
   `npx wrangler queues create origin-trophy-mail`, then
   `npx wrangler queues create origin-trophy-mail-dlq`.
2. **Deploy the mail Worker, switched off**: `npm run build`, then
   `npm run cf:mail:preview:deploy`. It has no address, and with mail off it does
   nothing.
3. 👤 **Set its envelope key.** The value goes straight to Cloudflare and is
   never displayed:

   ```bash
   node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64'))" | npx wrangler secret put AUTH_MAIL_ENVELOPE_KEY --name origin-trophy-mail
   ```

   Replacing this key later makes the links already sealed in the outbox
   unreadable. Their rows are parked as `failed`, and the people concerned have
   to ask again. Rotate it only while the outbox has nothing pending.
4. 👤 **Set the Resend API key**, once the Resend account and the
   `mail.origintrophy.com` sending domain exist (docs/EMAIL.md, gate 1). Run
   `npx wrangler secret put RESEND_API_KEY --name origin-trophy-mail` and paste
   the key at its prompt: never into a chat, a file or a command line.

### Switching mail on, and off

Mail goes on only when every gate in `docs/EMAIL.md` is met. It is a reviewed
pull request that sets `MAIL_ENABLED` and `COMPANY_EMAIL_READY` to `"true"` in
the descriptor. The overlay refuses the change while the mail configuration is
not one `lib/email/config.ts` accepts. After the merge, the consumer goes first:

1. `npm run build`, `npm run cf:mail:preview:deploy` (the mail Worker, now on);
2. `npm run cf:preview:deploy` (the application, now with its queue bindings);
3. the gate check, then the smoke tests in `docs/EMAIL.md`.

Switching off is the reverse, again through the descriptor. Deploy the
application first, so no new intent is written, then the mail Worker.

`npx wrangler queues list` shows both queues and their backlog, and the mail
Worker's logs show `mail.batch` and `mail.drain` lines with counts.

The GitHub production workflow does not deploy the mail Worker yet. That is
added in the domain phase, together with the domain itself.

### If the gate check fails

Stop the preview rollout and record the failed paths/statuses without tokens.
Do not run a production deployment as a preview recovery shortcut: the phases
share Worker and queue identities, so that command may affect production.
The founder must restore the intended Access policy before testing continues.
Keep all writes and consumers quiescent if protection cannot be established;
see [Preview recovery and release evidence](PREVIEW_RECOVERY.md) for the freeze
and exact-version recovery requirements. Retest the private gate before any
approved preview rollout.

Seen on the first preview deploy (2026-09-24): run immediately after
`cf:preview:deploy`, the check failed on `/` and `/api/auth/csrf` with a 404 whose
body was `error code: 1042`, while the other paths already redirected to Access.
1042 is Cloudflare's edge answering that the workers.dev route is not active (the
same answer came back for every path once the address was taken down); the
application never answered. The address was taken down, the preview redeployed,
and the check passed on every path. If you see 1042, the route has not
propagated yet: take the address down anyway, redeploy, and check again.

## The domain, then public launch

Each step is a founder approval point, taken only after the founder has accepted
the preview. `docs/HOSTING_MIGRATION_CLOUDFLARE.md` has the details and the DNS
values recorded from Namecheap.

1. Add `origintrophy.com` to Cloudflare and reconcile its DNS records with the
   ones recorded from Namecheap. Nothing changes for anyone yet.
2. Switch the nameservers at Namecheap.
3. Attach `origintrophy.com` and `www.origintrophy.com` to the Worker as custom
   domains through a reviewed pull request that adds them to the production
   descriptor (the overlay learns about routes in that pull request) and removes
   the preview descriptor. Deploy with `npm run cf:deploy`; redirect `www` to the
   apex. Access for all Workers already covers custom domains, so the domain is
   founder-only from its first request.
4. `npm run cf:verify-gate -- https://origintrophy.com --team <team>` and the same
   for `www`, then the founder signs in on phone and PC.
5. Enable the GitHub deploy workflow (below).

Public launch is lifting Access from production traffic (for example by
switching the all-Workers setting from step 3 to *Previews only*). That is a
founder decision, and it is the last step, not part of this runbook.

## Routine deployment of production (GitHub)

GitHub → *Actions* → **Deploy to Cloudflare (production)** → *Run workflow* on
`main`. The workflow deploys the production phase only; it never reads the
preview descriptor. During the preview it stays switched off, because running it
would replace the preview with the production phase and take the preview address
down. It is enabled in the domain phase:

- Cloudflare → *My Profile* → *API Tokens* → create a **custom token** for this
  account only, with *Account · Workers Scripts · Edit*, *Account · D1 · Edit* and
  *Zone · Workers Routes · Edit* for `origintrophy.com`.
- GitHub → *Settings* → *Environments* → `production`: add the secret
  `CLOUDFLARE_API_TOKEN`. If your GitHub plan offers protection rules for a
  private repository, also require yourself as a reviewer and allow deployments
  from `main` only. The workflow's own guard enforces `main` either way.
- GitHub → *Settings* → *Secrets and variables* → *Actions* → *Variables*, at
  **repository** level (the job's `if:` cannot read environment variables):
  `CLOUDFLARE_ACCOUNT_ID` = `afd50342ae6cd4bc20c74321d85b3f1d`, then
  `CLOUDFLARE_DEPLOY_ENABLED` = `true` last.

The job:

1. installs, then runs `npm test`, `check`, `lint` and `build` on the exact commit
   being shipped;
2. writes the production config, which fails closed;
3. stops if `AUTH_CSRF_SECRET` is missing from the Worker (it reads secret names
   only, never values);
4. prints the D1 Time Travel bookmark for the moment just before this deployment;
5. applies pending migrations to the remote database; a file that fails changes
   nothing and stops the job before any code ships;
6. deploys the Worker.

The API token is given to steps 3–6 only. Install scripts, tests and the build
never see it. `tests/deploy-workflow.test.ts` pins that, the manual-only
trigger, the `main`-only guard, the step order and that only the production
phase is deployed.

## When something goes wrong

- **Gates or config fail:** nothing was touched. Fix it in a pull request.
- **A migration fails:** that file changed nothing. Files applied earlier in the
  same run stay applied, and the previous Worker version keeps serving. Before
  running again, check that the running code tolerates the migrations that did
  apply, then fix forward in a pull request.
- **Bad code:** select a specific accepted preview application/mail version
  pair after checking its live routing, database/queue bindings and compatibility
  with the applied schema. Do not blindly choose the previous version: it may
  belong to the other phase. Follow [Preview recovery](PREVIEW_RECOVERY.md).
  Code rollback does not undo migrations or restore external provider state.
- **Mail misbehaves:** switch mail off in the same order as above. First deploy
  the application from a commit with mail switched off: that removes its queue
  bindings, so no new intent is written. Then deploy the mail Worker from that
  commit, and it stops sending. Mail still in the outbox stays there, and its
  links expire on their own.
- **Bad data after a migration:**
  `npx wrangler d1 time-travel restore origin-trophy-production --bookmark <bookmark>`
  (the workflow prints the bookmark before migrating; by hand,
  `npx wrangler d1 time-travel info origin-trophy-production` before
  `cf:migrate`). This discards every write made after that moment, so it is a
  founder decision and never automatic. The preview has its own database, so the
  same applies there with `origin-trophy-preview` and `cf:preview:migrate` -
  take the bookmark for the database you are about to migrate, not the other one.

## Local end-to-end runs

`npm run dev` can run the whole journey on one machine: sign-up, the
verification mail, the work-mailbox proof, application, review and approval.
Create an ignored `.env` with `LOCAL_E2E=true` and local test values for
`APP_ENV=development`, `APP_BASE_URL`, `AUTH_CSRF_SECRET`,
`AUTH_MAIL_ENVELOPE_KEY(_ID)`, `MAIL_ENABLED=true`, `MAIL_PROVIDER=capture`
and `COMPANY_EMAIL_READY=true`.

- **Mail.** `vite.config.ts` adds the mail queue and the local mail Worker
  (`workers/mail/dev.ts`) under `vite dev` only. Mail to `.test` addresses is
  printed to the dev server log between `DEV-MAIL` markers. Capture refuses any
  other address and refuses to run in production, so nothing can leave the
  machine.
- **Database.** Apply the migrations to the local D1 first with
  `wrangler d1 migrations apply DB --local --persist-to .wrangler/state` and a
  config that names `site-creator-d1`, the placeholder ID and `drizzle/` as
  `migrations_dir`.

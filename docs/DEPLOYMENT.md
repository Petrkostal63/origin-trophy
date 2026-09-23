# Origin Trophy — production deployment (Cloudflare)

**Status (2026-09-23): prepared, not executed.** Nothing here has been run
against Cloudflare yet. The verified starting state and the reasons for the move
are in `docs/HOSTING_MIGRATION_CLOUDFLARE.md`. This file is the runbook: what
production consists of, the one-time setup, and how a routine deployment works.

Prerequisite: migration 0016 must be the D1-compatible version (PR #32). Until
that is merged, applying the chain to any D1 database stops at 0016.

## What production is

- **One Worker**, `origin-trophy`, on the founder's Cloudflare account
  (`afd50342ae6cd4bc20c74321d85b3f1d`), on the **Workers Paid** plan.
- **One D1 database**, `origin-trophy-production`, bound as `DB`, migrated from
  `drizzle/` by `wrangler d1 migrations apply`. D1 applies each migration file
  as one transaction.
- **One config.** `npm run build` generates `dist/server/wrangler.json`, which
  carries a placeholder database for local preview and ChatGPT Sites.
  `npm run cf:config` overlays `deploy/cloudflare.production.json` onto it and
  writes `dist/server/wrangler.production.json`. That is the only config a
  production command reads. The overlay refuses to write it while the database
  id is a placeholder, while a variable looks like a secret, or while
  `APP_BASE_URL` is not exactly an https origin.
- **No public address yet.** `workers_dev` and preview URLs are off, and no
  route or custom domain is configured. A Worker deployed in this state is
  reachable by nobody. The domain is attached only after an Access application
  protects it (see the domain section below).

## Configuration

| Name | Kind | Set in | Value |
|---|---|---|---|
| `DB` | D1 binding | descriptor | `origin-trophy-production` |
| `APP_BASE_URL` | variable | descriptor | `https://origintrophy.com`. The Origin check accepts form posts only from here. |
| `APP_ENV` | variable | descriptor | `production`. Forces `Secure` cookies. |
| `AUTH_CSRF_SECRET` | secret | Worker secrets | 32 random bytes, base64. Set by the founder. Never in the repository, CI, a chat, or a plain variable. |
| `AUTH_RESET_QUEUE`, `AUTH_VERIFICATION_QUEUE`, `BUSINESS_WORK_EMAIL_QUEUE` | queue bindings | — | Not configured until P0.4. Without them, password reset and e-mail verification answer 503, which is the truthful state. |

Rotating `AUTH_CSRF_SECRET` invalidates only form tokens signed with the old
value: a form that is open in a browser at that moment has to be reloaded.
Sessions are not affected.

## One-time setup

👤 marks a step only the founder can take: payment, consent to an OAuth grant,
or a credential. The other steps can be run by the implementation agent once
the 👤 step before them is done. Every change to a committed file goes through a
reviewed pull request.

1. 👤 **Workers Paid** on the account. This is a billing change. It is required:
   password hashing (PBKDF2-SHA256, 600,000 iterations) costs about 370 ms of CPU
   per sign-in, and the Free plan allows 10 ms.
2. 👤 **Wrangler login** on the machine that runs the setup: `npx wrangler login`,
   then approve in the browser. `npx wrangler whoami` must show the account
   above.
3. **Create the database**: `npx wrangler d1 create origin-trophy-production`.
   Put the printed `database_id` into `deploy/cloudflare.production.json` through
   a reviewed pull request. The id identifies the database and is not a secret.
4. **Migrate and deploy once, by hand**, from an up-to-date `main`:
   `npm run build`, then `npm run cf:migrate`, then `npm run cf:deploy`. The
   Worker now exists, but it has no public address.
5. 👤 **Set the runtime secret.** This generates the secret and pipes it straight
   to Cloudflare, so the value is never displayed, copied or stored anywhere:

   ```bash
   node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64'))" | npx wrangler secret put AUTH_CSRF_SECRET --name origin-trophy
   ```

6. 👤 **Let GitHub deploy.**
   - Cloudflare → *My Profile* → *API Tokens* → create a **custom token** for this
     account only, with *Account · Workers Scripts · Edit* and
     *Account · D1 · Edit*. The domain phase later adds
     *Zone · Workers Routes · Edit* for `origintrophy.com`.
   - GitHub → *Settings* → *Environments* → `production`: add the secret
     `CLOUDFLARE_API_TOKEN`. If your GitHub plan offers protection rules for a
     private repository, also require yourself as a reviewer and allow
     deployments from `main` only. The workflow's own guard enforces `main`
     either way.
   - GitHub → *Settings* → *Secrets and variables* → *Actions* → *Variables*,
     at **repository** level (the job's `if:` cannot read environment
     variables): `CLOUDFLARE_ACCOUNT_ID` = `afd50342ae6cd4bc20c74321d85b3f1d`,
     then `CLOUDFLARE_DEPLOY_ENABLED` = `true` last.

## Routine deployment

GitHub → *Actions* → **Deploy to Cloudflare (production)** → *Run workflow* on
`main`. The job:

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
trigger, the `main`-only guard and the step order.

### When something goes wrong

- **Gates or config fail:** nothing was touched. Fix it in a pull request.
- **A migration fails:** that file changed nothing. Files applied earlier in the
  same run stay applied, and the previous Worker version keeps serving. Before
  running again, check that the running code tolerates the migrations that did
  apply, then fix forward in a pull request.
- **Bad code:** `npx wrangler rollback` returns to the previous Worker version.
  It restores code only and does not undo migrations.
- **Bad data after a migration:**
  `npx wrangler d1 time-travel restore origin-trophy-production --bookmark <bookmark from step 4>`.
  This discards every write made after that moment, so it is a founder decision
  and never automatic.

## Founder-only access, then the domain

The order matters, and each step is a founder approval point. The plan document
has the details and the recorded DNS values.

1. Add `origintrophy.com` to Cloudflare and reconcile its DNS records with the
   ones recorded from Namecheap.
2. Switch the nameservers at Namecheap.
3. Enable Cloudflare Zero Trust (Free) and create an **Access application**
   covering `origintrophy.com` and `www.origintrophy.com`. The policy allows only
   the founder's e-mail, with a one-time PIN login. Check from a private window
   that a visitor who is not signed in sees only the Access login.
4. Only then attach the custom domains to the Worker, through a reviewed pull
   request that adds them to the descriptor (the overlay learns about routes in
   that pull request), and redirect `www` to the apex.

Removing the Access application is the public launch. That is a founder
decision.

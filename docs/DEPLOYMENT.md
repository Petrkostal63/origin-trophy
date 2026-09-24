# Origin Trophy — deployment (Cloudflare)

**Status (2026-09-24): the founder preview is live, behind Access.** The
one-time setup below (steps 1-9) was run on 2026-09-24 with the founder's
explicit approval, ahead of the final review of this runbook's pull request: Zero
Trust Free (team `origintrophy`), Access for all Workers (All traffic, reusable
policy "Founder only": petrko63@gmail.com, One-time PIN login), Wrangler login,
D1 `origin-trophy-production` (EU jurisdiction, migrations 0000-0018), an
unreachable bootstrap deploy, `AUTH_CSRF_SECRET`, then the preview on
`https://origin-trophy.petrko63.workers.dev`, with the gate check passing on
every path. The deployed application code is `main` (`6f7f388`). Nothing about
DNS, the nameservers, the domain or the live site has changed. The verified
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
| `AUTH_CSRF_SECRET` | secret | Worker secrets | 32 random bytes, base64. Set by the founder. Never in the repository, CI, a chat, a file or a plain variable. |
| `AUTH_RESET_QUEUE`, `AUTH_VERIFICATION_QUEUE`, `BUSINESS_WORK_EMAIL_QUEUE` | queue bindings | — | Not configured until P0.4. Without them, password reset and e-mail verification answer 503, which is the truthful state. |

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
   `database_id` into **both** descriptors through a reviewed pull request (a
   test holds them to the same database). The id identifies the database and is
   not a secret. Done 2026-09-24: `c15f5004-18a3-4c14-a93e-66c2dde446a4`, region
   EEUR, jurisdiction `eu`.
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
8. **Open the founder preview**: `npm run cf:preview:deploy`. The Worker now
   answers on `https://origin-trophy.petrko63.workers.dev`, behind Access.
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
    200, sign-up and sign-in, starting a Business application, `/people`. The
    preview is the production Worker and database, so what passes here is what
    goes live.

Data created while testing stays in the production database. Accounts are
private, and an application stays unverified, unlisted and off every board until
the normal review, approval and payment flow says otherwise, so nothing created
in the preview becomes public by itself.

If "Install app" does not appear in the preview, that is expected: browsers
usually fetch the web-app manifest without cookies, so Access intercepts it.

### Updating the preview

From an up-to-date `main`: `npm run build`, `npm run cf:migrate`,
`npm run cf:preview:deploy`, then the gate check again. The GitHub workflow is not
used during the preview (below).

### If the gate check fails

Take the address down first, investigate second: `npm run cf:deploy` redeploys
the production phase, which has no workers.dev address. Then check the Access
setting from step 3 (all Workers, **All traffic**, a founder-only policy) and run
the check again before redeploying the preview.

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
- **Bad code:** `npx wrangler rollback --name origin-trophy` returns to the
  previous Worker version.
  It restores code only and does not undo migrations.
- **Bad data after a migration:**
  `npx wrangler d1 time-travel restore origin-trophy-production --bookmark <bookmark>`
  (the workflow prints the bookmark before migrating; by hand,
  `npx wrangler d1 time-travel info origin-trophy-production` before
  `cf:migrate`). This discards every write made after that moment, so it is a
  founder decision and never automatic.

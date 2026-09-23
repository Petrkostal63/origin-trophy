# Hosting migration: ChatGPT Sites → the founder's own Cloudflare account

Status: **PLAN ONLY.** Nothing in this document has been executed except where it
says "done". Every production-affecting step is marked **[FOUNDER APPROVAL]** and
must not be performed without an explicit yes for that step.

Owner of the decision: the founder. Author: the implementation agent, from a
read-only inventory taken on 2026-09-23.

## 1. Why this document exists

On 2026-09-23 the founder asked for the current `main` to be running on
`origintrophy.com` behind a founder-only gate. The investigation showed that the
site has not been deployed since 2026-09-15 and that the hosting it sits on cannot
carry the product to launch. This records what was found, what was decided, and
the exact order of the move, so the next deployment does not depend on anyone
remembering it.

## 2. Verified current state (2026-09-23)

### 2.1 Hosting

| Fact | Value |
|---|---|
| Platform | ChatGPT Sites (OpenAI, beta) |
| Project | `appgprj_6aa811cd63e4819184f7ddd6908add59` (matches `.openai/hosting.json`) |
| Platform URL | `origin-trophy.aglow-tick-4910.chatgpt.site` |
| Custom domains attached | `origintrophy.com`, `www.origintrophy.com` |
| Live version | version 5, deployed 2026-09-15 11:59:32 UTC from commit `05914fe` (recorded in `docs/CODEX_STATE.md` at `d248784`) |
| Current `main` | `1865563` (2026-09-23), CI "Quality gates" run #43 green |
| Visibility | "Visible only to you" — anonymous requests to both hosts get HTTP 401 and a "Continue with ChatGPT" page |
| Environment variables | `APP_BASE_URL=https://origintrophy.com`, `APP_ENV=production` (set 2026-09-23); `AUTH_CSRF_SECRET` set by the founder 2026-09-23 as a secret |

The live build is therefore eight days and more than twenty merged pull requests
behind `main`. It predates the whole P0.2C HTTP auth boundary and every P0.3
slice, which is why no account or application control on the live site works.

**How Sites deploys:** only through a ChatGPT (web or desktop app) or Codex
conversation, which consumes the plan's usage limit. There is no CLI, API, deploy
button or GitHub integration (`openai/sites` ships only `@openai/create-sites`
and `@openai/sites-vite-plugin`). The vendored plugin
(`build/sites-vite-plugin.ts`) copies `drizzle/` into `dist/.openai/drizzle`, and
the control plane applies those migrations on deploy.

### 2.2 DNS (Namecheap BasicDNS, `dns1/dns2.registrar-servers.com`)

Domain registered at Namecheap, 2026-09-14 → 2027-09-14, auto-renew on.

| Type | Host | Value | Purpose |
|---|---|---|---|
| A | `@` | `162.159.143.30` | ChatGPT Sites edge |
| A | `@` | `172.66.3.26` | ChatGPT Sites edge |
| CNAME | `www` | `custom-domains.chatgpt.site.` | ChatGPT Sites |
| TXT | `@` | `google-site-verification=7PNN83xZKN7YP8TLGSG9Cb2RzKQVen1Mr562O69k1-E` | Google domain verification |
| TXT | `_cf-custom-hostname` | `8106c062-dd36-4e3b-860e-964e556b0005` | OpenAI's Cloudflare-for-SaaS hostname validation (apex) |
| TXT | `_cf-custom-hostname.www` | `00ad4e8c-0a8b-4166-a8e3-961c966ebbdc` | same, `www` |
| TXT | `_openai-site-verification` | `openai-site-verification=HokQpqJjtQpxUjhpyGzU2Yv40jhUrf8L73oths9CObM` | ChatGPT Sites domain verification (apex) |
| TXT | `_openai-site-verification.www` | `openai-site-verification=3ijYKzXKnLNt79TGbaCjWTrGk1cc5h9CjmITYEuaTAc` | same, `www` |

Mail settings: **Namecheap Email Forwarding** is the selected mail mode (MX
`eforward1..5.registrar-servers.com`, SPF `v=spf1 include:spf.efwd.registrar-servers.com ~all`,
locked by that mode) — but **no forwarders and no catch-all are defined**. No
DKIM, no DMARC, no Google Workspace MX. Consequence, independent of this
migration: **no address at `@origintrophy.com` receives mail today.** The
Google Workspace setup described in the master plan is not live.

### 2.3 Cloudflare account

Account `afd50342ae6cd4bc20c74321d85b3f1d` (founder's). Empty: no zones, no
Workers, no D1 databases, no subscriptions (Free), Zero Trust/Access not
enabled. The account's workers.dev subdomain is `petrko63.workers.dev`, so the
Worker's own address will be `origin-trophy.petrko63.workers.dev`.

## 3. Why the product cannot launch on ChatGPT Sites

1. **Deploys depend on a chat quota.** Every release needs an AI conversation
   and plan usage; on 2026-09-23 the five-hour limit was exhausted and no deploy
   was possible for several hours. There is no reproducible "deploy this exact
   reviewed commit" path, which the review protocol assumes.
2. **No Cloudflare Queues.** `.openai/hosting.json` exposes only `d1` and `r2`
   bindings. The reviewed P0.2 mail design schedules every mail through
   `QueueBinding.send()` (`lib/auth/runtime.ts`: `AUTH_RESET_QUEUE`,
   `AUTH_VERIFICATION_QUEUE`, `BUSINESS_WORK_EMAIL_QUEUE`). P0.4 cannot be wired
   as designed on Sites, and without P0.4 no account email can be verified.
3. **Beta product.** "Plan-specific usage limits apply across all Sites during
   the beta." Running payments (P0.5) on it is an avoidable risk.
4. **No direct database access** was found in the Sites settings: no query,
   export or backup. A business holding payment records needs all three.

## 4. Runtime requirement found while planning: Workers Paid is mandatory

Password hashing is PBKDF2-HMAC-SHA256 at 600,000 iterations (floor 210,000,
enforced in code and by a DB CHECK). Measured in the local Workers runtime
(workerd via Miniflare, compatibility date 2026-05-15), one derivation costs:

| Iterations | Result | Time |
|---|---|---|
| 100,000 | ok | 63 ms |
| 210,000 | ok | 123 ms |
| 600,000 | ok | 369 ms |

The Workers **Free** plan allows **10 ms CPU** per request, so sign-up and
sign-in would fail with "exceeded CPU time limit". **Workers Paid** (default
30 s CPU) is required from the first deploy, not only for Queues. No iteration
cap was hit — workerd accepted 600,000.

## 5. Target state

- **Worker** `origin-trophy` on the founder's account, **Workers Paid** plan.
- **D1** `origin-trophy-production`, migrations `0000`–`0018` applied with
  `wrangler d1 migrations apply --remote`. A new database is necessary here, not
  a preference: the Sites D1 is provisioned inside OpenAI's platform and cannot be
  bound to a Worker on another account. It holds no real participation data
  (registration was never reachable), so nothing needs to be copied.
- **Two phases of that one Worker** (PR #33, `docs/DEPLOYMENT.md`): first a
  founder-only **preview** on its own `https://origin-trophy.petrko63.workers.dev`
  with `APP_BASE_URL` set to exactly that address, then **production** with no
  workers.dev address and `APP_BASE_URL=https://origintrophy.com`. The app
  accepts form posts from one origin only, so each phase carries its own.
- **Vars** `APP_BASE_URL` (per phase), `APP_ENV=production`;
  **secret** `AUTH_CSRF_SECRET` created fresh with `wrangler secret put` (the
  founder generates and enters the value; it is never committed or pasted into a
  conversation).
- **Custom domains** `origintrophy.com` and `www.origintrophy.com` on the Worker,
  with a **redirect rule `www` → apex**. The app accepts form posts only from the
  single origin in `APP_BASE_URL`, so this redirect is also what makes forms work
  for someone who types `www`.
- **Cloudflare Access for Workers** (Zero Trust Free), enabled for **all Workers**
  on the account with **All traffic**, with a policy that admits the founder
  alone. It is enforced by Cloudflare before the Worker runs and covers the
  workers.dev address, preview URLs, routes and custom domains alike, so it is
  in place before the first deploy and covers the domain from its first request.
  This is the founder-only gate requested on 2026-09-23 ("only the founder, after
  verifying their e-mail"), external to the application.
- **Deploy pipeline**: a GitHub Actions workflow, started by hand from `main`
  (PR #33), that runs the existing quality gates and then
  `wrangler d1 migrations apply --remote` and `wrangler deploy` for the
  production phase, authenticated by a `CLOUDFLARE_API_TOKEN` the founder creates.
  The existing read-only CI stays as it is for pull requests.
- **Mail**: Cloudflare Email Routing (free) replaces Namecheap Email Forwarding
  for inbound human mail, with forwarders the founder chooses — or Google
  Workspace MX if the founder activates Workspace. Transactional mail (Resend on
  `mail.origintrophy.com`) remains P0.4.
- **Queues** for the three mail schedulers are added with P0.4, not before — no
  queue consumer exists yet, and a producer without a consumer would only
  accumulate messages.

## 6. Order of the move

Each phase is reversible until Phase 4. The live site keeps working on ChatGPT
Sites until Phase 4.

### Phase 0 — repository (no production effect)
- PR #33: the deploy descriptors for both phases (a fail-closed overlay on the
  config the build generates), the manual production deploy workflow, the
  outside gate check `npm run cf:verify-gate`, and the runbook
  `docs/DEPLOYMENT.md`.
- Pull request + independent review: deploy pipeline and production
  configuration are on the critical-review list in `docs/AI_REVIEW_PROTOCOL.md`.

### Phase 1 — founder-only preview on workers.dev (no DNS or live-site effect)
The exact commands are in `docs/DEPLOYMENT.md`. In this order, so that no Worker
is ever publicly reachable and no reachable Worker ever lacks its secret:
- **[FOUNDER APPROVAL]** Subscribe to Workers Paid (~5 USD/month). The founder
  performs the purchase; the agent never enters payment details.
- **[FOUNDER APPROVAL]** Enable Zero Trust on the Free plan, then Access for all
  Workers with **All traffic** and a founder-only policy, *before* the first
  deploy.
- **[FOUNDER APPROVAL]** Authorise Wrangler for the account (`wrangler login`,
  OAuth in the founder's browser; the founder clicks Allow).
- Create D1 and commit its id (reviewed PR), apply migrations `0000`–`0018`, and
  deploy the production phase once: it has no address at all, and Access is in
  front of it anyway.
- The founder sets `AUTH_CSRF_SECRET` immediately.
- Deploy the preview phase to `origin-trophy.petrko63.workers.dev`. Verify:
  `npm run cf:verify-gate` shows every checked path stopped by Access; the
  founder signs in through Access; `GET /api/auth/csrf` returns 200; sign-up and
  sign-in succeed.
- **[FOUNDER APPROVAL]** The founder tests on phone and PC and accepts the
  preview. Nothing in Phase 2 starts before that.

### Phase 2 — add the zone to Cloudflare (no effect yet)
- Add `origintrophy.com` to the account on the Free plan. Cloudflare scans the
  current records.
- Reconcile the imported records against the table in §2.2 line by line; add any
  it missed. Nameservers are still Namecheap's, so nothing changes for anyone.
- Prepare Email Routing forwarders (founder chooses addresses) and the
  `www` → apex redirect rule.

### Phase 3 — **[FOUNDER APPROVAL]** move the nameservers
- At Namecheap, switch from BasicDNS to the two Cloudflare nameservers.
- The site is untouched: the A/CNAME records still point at ChatGPT Sites; only
  who answers DNS changes. Namecheap Email Forwarding stops, which loses nothing
  because it has no forwarders (§2.2).
- Rollback: switch Namecheap back to BasicDNS. Screenshot the Namecheap record
  table before switching so it can be re-entered if Namecheap does not restore it.
- Verify with public resolvers: NS, A, CNAME and TXT all answer as before.

### Phase 4 — **[FOUNDER APPROVAL]** point the domain at the Worker
- Confirm Access for all Workers is still on with **All traffic**; it covers
  custom domains, so the domain is founder-only from its first request.
- Attach both hostnames to the Worker as custom domains through a reviewed PR
  that adds them to the production descriptor and removes the preview one
  (this replaces the Sites A/CNAME records), deploy the production phase, and
  enable the redirect rule.
- Verify with `npm run cf:verify-gate` for both hosts, then the founder signs in
  on phone and PC.
- Rollback: detach the custom domains and restore the Sites A/CNAME records from
  §2.2.

### Phase 5 — clean up
- Remove the custom domains from the ChatGPT Sites project and delete the
  `_cf-custom-hostname*` and `_openai-site-verification*` TXT records.
- Keep the Sites project (owner-only) for a few weeks as a fallback, then delete
  it on the founder's word.
- Enable the deploy workflow. As prepared in PR #33 it is started by hand, from
  `main` only, and deploys the production phase only; whether every merge should
  deploy automatically is a separate founder decision.

## 7. Founder decisions

Decided:

- **Hosting (2026-09-23):** production stays on the founder's own Cloudflare
  account. The founder weighed a friend's server and Google Cloud first. Both
  need a port off the Workers runtime; the friend's server would also move
  operations and personal data to a third party. A later move stays possible
  because the repository is kept portable, but none is planned.

Still open:

- Workers Paid subscription.
- The mail destination for human mail (Email Routing forwarders or Google
  Workspace).
- Who Access admits during the preview: "members of this Cloudflare account"
  (only the founder today) or the founder's e-mail with a one-time PIN.
- When to make the site public — that is P0.14 launch, not this migration; this
  plan keeps the site founder-only throughout.

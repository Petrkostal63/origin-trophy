# Origin Trophy — continuous integration

This document covers `.github/workflows/quality-gates.yml`. It replays the four
gates `AGENTS.md` requires after every coherent slice, so that a commit SHA
carries independent CI evidence rather than only a local agent's report.

The only other workflow, `.github/workflows/deploy-cloudflare.yml`, deploys to
production. It is started by hand and is described in `docs/DEPLOYMENT.md`. It
runs the same gates with the same pinned runtime and package manager before it
touches anything.

Reviews of P0.2C and P0.3 both recorded that a slice's gate results were
"local-agent evidence rather than replayed CI evidence". This workflow closes
that gap and nothing else.

## What it runs

On `ubuntu-latest`, after checkout and after the pinned Node and npm are in
place (see *Runtime and package manager*), in order, failing the job at the
first failure:

1. `npm run install:ci` — the repository's own clean install (`npm ci` from the
   committed `package-lock.json`, then a check that the local `vinext`
   executable is present and executable).
2. `npm test` — the full `tests/*.test.ts` suite.
3. `npm run check` — `tsc --noEmit`.
4. `npm run lint` — `eslint .`.
5. `npm run build` — the production `vinext build`.

## Triggers

- `pull_request` — every pull request, so a PR carries status checks.
- `push` to `main` — so merged history stays green.
- `workflow_dispatch` — manual re-run without pushing a commit.

There is no `pull_request_target`. The workflow therefore never runs untrusted
fork code with access to repository secrets.

## Runtime and package manager

These are two separate pins, and the workflow sets them separately.

- **Node** is pinned to `22.13.0` — the floor `package.json` `engines` declares.
  CI exercises the oldest runtime the project claims to support, so the claim is
  tested rather than assumed.
- **npm** is pinned to `11.6.1`, installed over the runtime's bundled npm by
  `npm install --global npm@11.6.1` before any install step. It is an exact
  version, not `latest`, so the toolchain does not drift underneath a green
  check.

### Why npm is pinned separately

Each Node release bundles an npm, and the bundled npm is not the one this
lockfile was written by. The first CI run pinned Node `22.13.0` and used its
bundled npm `10.9.2`. `npm ci` failed before any gate ran:

```
npm error `npm ci` can only install packages when your package.json and
npm error package-lock.json or npm-shrinkwrap.json are in sync.
npm error Missing: @emnapi/core@1.10.0 from lock file
npm error Missing: @emnapi/runtime@1.10.0 from lock file
```

`@rolldown/binding-wasm32-wasi` (an optional transitive dev dependency) pins
`@emnapi/core` and `@emnapi/runtime` at exactly `1.10.0`. The committed
`package-lock.json` carries only the hoisted `1.11.3` and nested entries for
that package's *other* dependencies, so the subtree is incomplete as npm 10
reads it.

What the evidence shows, precisely: **npm `10.9.2` rejects this lockfile and npm
`11.6.1` accepts it.** It is a package-manager compatibility issue. It says
nothing about the Node runtime — Node 22.13.0 installs and runs this project
fine once npm 11 is doing the installing, which is what the workflow now proves.
An earlier revision of this document read the failure as "Node 22 cannot install
this repository"; that conflated the runtime with its bundled npm and was wrong.

The incomplete subtree is still a real weakness in the dependency manifest:
`package.json` declares no `packageManager` field, so a contributor on Node 22
with the stock npm hits the same wall CI did. Repairing it means rewriting
`package-lock.json` — that changes dependency resolution and belongs in its own
reviewed change, not in a CI-only PR. Options, for whoever takes it:

- repair the lockfile so npm 10 accepts it too; or
- declare the requirement in `package.json` (a `packageManager` field, or an
  `engines.npm` floor) so the constraint is enforced at the source instead of
  only in CI.

Either way, `package.json` and the workflow's two pins must move together.

## Deliberate boundaries

This workflow is infrastructure only. It does not, and must not without separate
review:

- use production secrets, a real database, or any deployment step;
- use `pull_request_target`, or otherwise run fork code with write access;
- auto-merge, auto-approve, auto-label, or push commits;
- request any permission beyond `contents: read`;
- run automation agents.

`persist-credentials: false` on checkout keeps the job's `GITHUB_TOKEN` out of
the git config, and third-party actions are pinned to full commit SHAs with the
version in a trailing comment.

`concurrency` groups a pull request's runs under `quality-gates-pr-<number>`
with `cancel-in-progress: true`, so pushing again to a PR cancels the run it
superseded. Every other event — a push to `main`, a manual dispatch — is grouped
under `quality-gates-<run id>`, which is unique per run. A unique group is
necessary and not merely tidy: GitHub also replaces an older *pending* run when
a newer one enters the same group, so `cancel-in-progress: false` alone would
not have guaranteed that every push to `main` completes. Under distinct groups,
no main or manual run can cancel or displace another.

`timeout-minutes: 20` bounds a hung job. The full local gate sequence takes a
few minutes, so this is headroom, not a target.

## Relationship to the review protocol

CI does not replace the independent review gate in
`docs/AI_REVIEW_PROTOCOL.md`. A green run is evidence that the gates pass at a
SHA; it is not acceptance. Money, ranking, auth/security and participant
architecture still require explicit independent review before merge.

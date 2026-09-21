# Origin Trophy — continuous integration

One workflow exists: `.github/workflows/quality-gates.yml`. It replays the four
gates `AGENTS.md` requires after every coherent slice, so that a commit SHA
carries independent CI evidence rather than only a local agent's report.

Reviews of P0.2C and P0.3 both recorded that a slice's gate results were
"local-agent evidence rather than replayed CI evidence". This workflow closes
that gap and nothing else.

## What it runs

On `ubuntu-latest`, in order, failing the job at the first failure:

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

## Node runtime

Pinned to `24.11.0`, the exact runtime the gates are run on locally, so a CI
result and a local result mean the same thing.

CI was first pinned to `22.13.0`, the floor declared by `package.json`
`engines`, on the theory that CI should exercise the oldest supported runtime.
That run failed immediately, and the failure is worth recording:

```
npm error `npm ci` can only install packages when your package.json and
npm error package-lock.json or npm-shrinkwrap.json are in sync.
npm error Missing: @emnapi/core@1.10.0 from lock file
npm error Missing: @emnapi/runtime@1.10.0 from lock file
```

`@rolldown/binding-wasm32-wasi` (an optional transitive dev dependency) pins
`@emnapi/core` and `@emnapi/runtime` at exactly `1.10.0`. The committed
`package-lock.json` carries only the hoisted `1.11.3` and nested entries for
that package's *other* dependencies, so the subtree is incomplete. npm 11.x —
bundled with Node 24 and used locally — accepts it. npm 10.9.x — bundled with
every Node 22 release — rejects it.

**This means `npm ci` cannot install this repository on Node 22 at all, even
though `engines` claims `>=22.13.0`.** That is a real defect in the dependency
manifest, not a property of CI. Repairing it means rewriting
`package-lock.json`, which changes dependency resolution and belongs in its own
reviewed change rather than in a CI-only PR. Until it is resolved, `engines`
overstates what the project supports.

Resolving it later means either:

- repairing the lockfile so both npm majors accept it, then lowering
  `node-version` back to the `engines` floor; or
- raising `engines` to `>=24` to match what actually installs.

Whichever is chosen, `package.json` `engines` and the workflow's `node-version`
must move together.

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

`concurrency` cancels superseded runs for the same pull-request ref only; pushes
to `main` always run to completion.

`timeout-minutes: 20` bounds a hung job. The full local gate sequence takes a
few minutes, so this is headroom, not a target.

## Relationship to the review protocol

CI does not replace the independent review gate in
`docs/AI_REVIEW_PROTOCOL.md`. A green run is evidence that the gates pass at a
SHA; it is not acceptance. Money, ranking, auth/security and participant
architecture still require explicit independent review before merge.

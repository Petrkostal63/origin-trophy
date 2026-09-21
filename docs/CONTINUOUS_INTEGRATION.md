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

Pinned to `22.13.0`, the floor declared by `package.json` `engines`. Local
development runs a newer Node, so CI deliberately exercises the oldest runtime
the project claims to support. If that floor is ever raised, change both
`package.json` `engines` and the workflow's `node-version` together.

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

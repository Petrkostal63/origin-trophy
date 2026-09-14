# Codex operating instructions

Read `README.md` and `TASKS.md` before changing the repository.

Work autonomously from the first unchecked item in the highest-priority section. Make safe, reversible assumptions and record consequential product or architecture decisions in `docs/DECISIONS.md`. Ask the founder only when an unresolved choice changes scoring, money treatment, eligibility, legal claims, access, or public launch behavior.

Preserve these invariants:

- Demo values remain labelled until backed by accepted evidence.
- Ranking calculations are deterministic, versioned, and replayable.
- Published snapshots are immutable and atomic.
- Evidence and review changes append history.
- Origin Games cannot write ranking tables directly.
- Existing public route paths remain stable unless a migration is documented.

For each completed slice:

1. Keep the visual system consistent with the championship-led black, white, and metal direction.
2. Add only the tests that protect meaningful business behavior.
3. Run `npm run check`, `npm run lint`, and `npm run build`.
4. Update `TASKS.md` and affected documentation.
5. Leave the repository in a deployable state.

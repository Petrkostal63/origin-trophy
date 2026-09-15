# Origin Trophy launch acceptance gate

Public pre-season launch is blocked until all launch-critical routes pass the functional-completeness standard in `docs/FUNCTIONAL_COMPLETENESS.md`.

Minimum gate:

- no dead buttons/links/CTAs on launch-critical routes;
- all destinations contain meaningful content and next actions;
- complete join/application flow works end-to-end;
- complete test-mode payment/top-up/rank/refund loop works end-to-end;
- company profile, countries, sectors, ranking hub and Games teaser are honest and useful;
- admin/reviewer can operate ordinary launch workflows without direct DB edits;
- role/permission checks are server-side;
- loading/empty/error/unauthorized/not-found states are handled;
- mobile and PWA paths are tested;
- production build/type/lint checks pass;
- manual interaction audit contains no `dead-fix-required` item on launch-critical routes.

Visual polish alone does not satisfy this gate.
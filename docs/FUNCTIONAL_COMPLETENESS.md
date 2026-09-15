# Origin Trophy — functional completeness acceptance criteria

Status: founder-approved launch requirement, 2026-09-15.

The live website must stop behaving like a visual prototype. Every visible control, button, link, card action and form must have a real purpose, a complete destination or flow, and a user-understandable result. No dead buttons, placeholder CTAs, fake interactions, demo-only actions presented as production, or routes that end in a thin shell.

This document is the acceptance standard for turning the current live site into a complete pre-season product.

## 1. Global rule

For every visible interactive element, Codex must answer all of these before marking it complete:

1. What does the user expect when they tap/click it?
2. Is the target route, modal, form, mutation or external action implemented?
3. Is the required backend/state persistence implemented where applicable?
4. Are loading, success, empty, validation, permission and error states handled?
5. Is there a clear way to continue or go back?
6. Does it work on desktop, mobile and installed PWA?
7. Is the copy honest about what is live now versus future Origin Games functionality?
8. Is analytics/event tracking emitted for launch-critical actions?

A visually clickable element that does nothing is a launch blocker.

## 2. Required end-to-end public surfaces

### Homepage `/`

The homepage must be a complete product entry point, not just a showcase.

Required working actions/surfaces:

- logo/brand navigation returns home;
- main navigation links all resolve to real routes;
- pre-season/founding CTA starts the real join flow;
- Sponsored Founding Board preview links to full sponsored ranking;
- top-three podium cards open complete company profiles;
- approved company logos are rendered from verified brand assets only;
- map activity is data-backed or clearly ambient/decorative; never fake live match claims;
- country/sector links lead to meaningful filtered/context pages;
- advertising/sponsor placements have approved destinations and disclosure labels;
- PWA install affordance works only when install is actually available;
- footer legal/help/contact links resolve to complete pages.

### Sponsored ranking `/rankings/promotion`

Must include:

- deterministic ranking by descending total confirmed eligible support;
- top-three podium and full ranking;
- company logo, company name, country, sector, support amount/approved display metric, verification state;
- transparent explanation of why each position exists;
- stable tie-break rule;
- company row/card click opens profile;
- approved company representative sees a clear `Increase Support` / top-up action;
- before checkout, show current eligible support, chosen top-up and expected provisional rank effect using current board data;
- final rank is only updated after confirmed eligible payment;
- refunds/chargebacks recalculate rank;
- rank-change history is available at least to operators and may be public if approved later.

### Company profile `/companies/[slug]`

Must be a real profile, not a thin card expansion.

Public section should support:

- approved logo and brand name;
- verified badge/status explanation;
- website link;
- country and sector;
- current Sponsored Founding Board rank;
- total eligible promotional support or approved transparent metric;
- Founding Ten status where applicable;
- approved description/about section;
- approved social links where supplied;
- visibility/ad placements if commercially appropriate and clearly labelled;
- share action;
- future Games area clearly marked `coming later` until real Games data exists.

Owner/admin section must be protected and support editing only permitted fields, brand asset submission, verification status, payments/top-ups and application state.

### Countries `/countries`

Must not be a decorative list only.

Required:

- list/search/browse countries with participating approved companies;
- counts and leading sponsored company where data exists;
- click-through to useful country context/filter rather than a dead tile;
- sensible empty state for countries with no approved participants;
- no fabricated activity.

### Sectors `/sectors`

Same standard as countries:

- sector list;
- participant counts;
- sector leader where data exists;
- useful filtered ranking/company view;
- no dead cards;
- explicit empty states.

### General ranking `/rankings`

Until an official competitive scoring model exists, do not present a fake overall competitive champion.

Either:

- make the route a clear ranking hub that explains and links to live Sponsored Founding Board plus future Games rankings; or
- disable/remove misleading competitive tables until real rules/data exist.

### Games `/games`

Until Games is implemented, this must be a high-quality teaser/information route, not fake playable UI.

It should explain:

- what Origin Games will become;
- verified company-vs-company challenge concept;
- examples of intended disciplines without implying live availability;
- distinction from Sponsored Founding Board;
- interest/waitlist action if that flow is implemented;
- no fake `Play`, `Challenge`, `Watch Live` or match buttons unless their complete flows exist.

## 3. Complete join/application flow `/join`

A real company must be able to finish the flow without founder/manual database edits.

Minimum journey:

1. create/sign in to account;
2. verify email;
3. enter legal company details;
4. provide official domain and work email;
5. choose/confirm primary country and sector;
6. submit representative attestation;
7. submit approved company display name, description, website and logo asset;
8. accept current terms/disclosures;
9. save draft and resume later;
10. submit application;
11. see status: submitted / under review / changes requested / accepted / rejected;
12. respond to requested changes;
13. once eligible, proceed to applicable payment flow;
14. after confirmed payment and approval, appear publicly according to rules.

All form fields need validation, human-readable errors, retry behaviour and persisted state.

## 4. Authentication, account and company workspace

Required production behaviour:

- sign in;
- sign out;
- verified email flow;
- expired/invalid token handling;
- session persistence;
- account recovery/reset;
- role-based company access;
- company Owner/Admin/Viewer minimum roles;
- invitation/roster behaviour only where actually implemented;
- server-side authorization for every protected mutation;
- audit log for security-sensitive and money/ranking-affecting actions.

Do not rely on disabled-looking UI as authorization.

## 5. Payments and top-ups

The complete launch payment loop is mandatory:

- applicable introductory minimum price is calculated from configuration;
- company sees exact amount and commercial meaning before checkout;
- checkout is created server-side;
- payment provider return/success/cancel pages work;
- webhook processing is idempotent;
- confirmed payment creates eligible support ledger entry only when business rules allow;
- failed/cancelled payment does not alter public rank;
- top-up flow works from company workspace/profile;
- top-up preview shows provisional expected rank movement;
- confirmed top-up recalculates board;
- refunds/chargebacks remove affected eligible support and recalculate ranking;
- duplicate webhook/retry cannot double-count money;
- receipts/invoice references/provider IDs are retained as applicable;
- all money/ranking changes have audit history.

Do not switch from test to live payment mode until provider/account/legal/tax setup is ready.

## 6. Top-three podium mechanics

The podium is the primary promotional surface.

Required:

- positions #1, #2 and #3 always derive from the same canonical ranking data as the full board;
- verified approved logos are displayed prominently;
- podium updates after confirmed rank-affecting payment events;
- a top-three composition/order change emits an internal event;
- that event can generate a share/social card;
- no automatic social posting until account credentials/review controls are deliberately enabled;
- never post every minor lower-table movement by default.

## 7. Advertising inventory

If advertising is visible in the UI, it must be operable end-to-end.

Operator requirements:

- create/edit/deactivate placement types;
- define placement window/availability;
- set price/configuration;
- associate approved company and creative;
- destination URL validation;
- approval state;
- sponsored/ad disclosure;
- start/end scheduling;
- impression/click instrumentation;
- payment/contract reference field where applicable;
- audit history.

Public requirements:

- ad links work;
- expired/unapproved campaigns never render;
- ad purchase alone does not change Sponsored Founding Board rank unless an explicit offer creates a separate eligible ranking-support ledger component.

## 8. Admin/reviewer completeness

The founder/operator must not need to edit database rows manually for ordinary operations.

Admin/reviewer interface must cover launch-critical workflows:

- application queue;
- application detail;
- approve/reject/request changes;
- company verification state;
- company profile/brand asset approval;
- payment ledger visibility;
- ranking eligibility controls;
- top-up/refund/chargeback visibility;
- pricing configuration;
- Founding Ten/Early Founder cohort configuration;
- ad inventory/campaign management;
- public visibility toggle where safe/necessary;
- audit log.

Dangerous manual overrides require reason text and audit event.

## 9. Navigation and button audit

Codex must perform a repository-wide and runtime audit of every:

- `<button>`;
- link/navigation element;
- CTA component;
- card with pointer/click styling;
- icon button;
- form submit;
- dropdown action;
- mobile menu action;
- footer link;
- external/social link;
- install/share control.

Classify every interaction as one of:

- implemented and tested;
- intentionally informational/non-interactive (must not look clickable);
- future feature (must be clearly disabled/labelled and must not pretend to work).

Remove or repair ambiguous/dead controls.

## 10. Detail depth rule

Every destination opened by a user must contain enough information to justify the click.

Avoid pages whose only content is a title plus one sentence. For every route, provide meaningful content, context, next actions, related links and honest empty states.

Examples:

- company page -> company details, ranking context, verification, support, share, related country/sector;
- country page/filter -> participants, leader, ranking context;
- sector page/filter -> participants, leader, ranking context;
- rules page -> exact current pre-season rules;
- pricing/participation explanation -> current configured tier logic and sponsored ranking rule;
- verification page -> what is verified and what the badge means.

## 11. States that must exist everywhere applicable

Every data-driven surface must deliberately handle:

- loading;
- empty;
- success;
- validation error;
- server/provider error;
- unauthorized;
- forbidden;
- not found;
- stale/retry state;
- mobile layout;
- reduced motion where animation exists.

No raw stack traces, silent failures or endless spinners.

## 12. Quality and launch acceptance

Before calling the pre-season site complete:

- test all routes and visible controls manually in addition to automated checks;
- test desktop and mobile viewport;
- test installed PWA path;
- test unauthenticated visitor, applicant, approved company admin and operator roles;
- test payment success, cancellation, duplicate webhook and refund/chargeback paths in test mode;
- test zero companies, one company, top three, ties and larger ranking data sets;
- test logo/asset missing and rejected states;
- test expired sessions and permission boundaries;
- run repository type/check, lint and production build;
- no launch-critical TODO button/placeholder links may remain.

## 13. Definition of done

A page is not done because it renders.

A feature is done only when the user can start the intended action, understand the required information, complete it, receive an accurate result, recover from normal errors, and continue to the next logical step — with the result persisted and reflected everywhere it should be.

This functional-completeness work is launch-critical and takes priority over additional visual experimentation, Origin Games implementation, cinematic AI-video generation, native store apps, or nonessential future features.
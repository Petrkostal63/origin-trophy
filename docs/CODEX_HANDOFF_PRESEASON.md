# Codex handoff — Origin Trophy pre-season launch pivot

Status: founder-approved direction, 2026-09-14.

This document captures the latest product direction from the founder conversation. Treat it as the current execution brief for the next development cycle. Where it conflicts with older ranking-first assumptions, this handoff wins until the main specs are reconciled.

## 1. Immediate goal

Ship a production-capable pre-season version within days, not the full Games platform.

The pre-season product should validate demand, recruit real companies, generate early revenue, and finance the slower build-out of the future Origin Games platform.

The founder wants the first real company to be able to:

1. understand the concept,
2. apply/register,
3. be verified or enter review,
4. pay a clearly disclosed pre-season participation/support amount,
5. receive public visibility on the pre-season board,
6. share that visibility externally.

Do not block this launch on the Games engine, AI video pipeline, complex scoring, native mobile apps, or large-scale KYC automation.

## 2. Product structure

### A. Pre-season / Sponsored Founding Board — launch now

This is the near-term monetisation and validation layer.

- Companies join the upcoming Origin Trophy ecosystem before the official competitive season.
- The Sponsored Founding Board is intentionally a **direct pay-for-visibility ranking**.
- **Ranking rule: the company with the highest total confirmed eligible promotional-support payment is #1; the next-highest is #2; and so on, descending by total paid support.**
- Total paid support includes the applicable base participation payment plus any confirmed eligible promotional-support top-ups, unless an admin-configured campaign rule explicitly says otherwise.
- There is no normalization, quality score, hidden editorial weighting, or performance score on this sponsored board. More confirmed eligible support = higher sponsored position.
- The board must show this rule clearly enough that nobody can mistake it for an independent assessment of company quality or future competitive ability.
- A base participation amount should be configurable by launch cohort. Introductory pricing is described in section 14 below.
- Companies may add further promotional support after entry; once confirmed and eligible, the board must recalculate deterministically from total eligible paid support.
- Publicly show ranking position, company, country, sector, total eligible support/visibility amount (or a legally reviewed transparent equivalent), and verification state.
- Tie handling must be deterministic and disclosed. Working rule: equal support totals are ordered by the earlier timestamp at which the current tied total was first confirmed; keep this configurable if product/legal review changes it.
- This ranking is explicitly commercial/sponsored. Never imply that the company is objectively the best, smartest, or the eventual Trophy winner because it paid more.
- Copy and UI must make the distinction obvious: paid visibility/support now; competitive performance later.
- Make payment/visibility rules configurable from admin.
- Preserve complete payment and ranking audit history, including every top-up and rank-changing event.

### B. Origin Games — build gradually, launch later

The long-term flagship product is an exclusive company-vs-company competitive platform.

- Participation is curated and company identity is verified.
- The actual Trophy cannot be bought.
- Competitive results and game titles are earned by play, not payment.
- Future game modes may include chess, knowledge quizzes, a proprietary fast tactical game inspired by the feel of classic social mini-games (but with original name, rules, art, code, and IP), company/team knowledge challenges, AI-agent battles, employee-vs-employee battles, and hybrid human+AI formats.
- A challenge flow should eventually support: select verified opponent -> issue challenge -> opponent accepts/declines -> agree game -> agree time -> payment/production terms -> official match page -> live/recorded distribution -> immutable result.
- One attractive commercial model is a sponsored challenge: the challenger can say, in effect, "we pay the production/entry fee if you accept." Payment is for participation/production/marketing, never a wager on the outcome.
- Keep Games rating/results separate from sponsored pre-season ranking data.

## 3. Brand and positioning

Origin Trophy must not feel like a generic gaming website, casino, esports template, trophy shop, startup directory, or cheap pay-to-rank clone.

Target feeling:

- exclusive,
- mysterious,
- globally relevant,
- premium,
- serious enough for major brands,
- playful enough to create culturally shareable brand rivalries.

Core idea: companies already compete in markets; Origin Trophy creates a new public arena where brands can eventually challenge one another directly through intelligence, strategy and skill.

The platform should sell prestige and visibility, not mass-market access.

## 4. Visual direction for the current website

Keep the current premium black/white/metal direction but simplify it further.

### Intro

- On first meaningful visit, show only the Origin Trophy logo/mark on a dark field.
- Elegant, dramatic animation; no gaming effects, swords, crowns, trophy clip-art, neon HUDs, or esports clichés.
- Subtle pulse/breathing motion is acceptable.
- Transition smoothly into the main world-map experience.
- Respect reduced-motion preferences and do not make the intro obstructive on repeat visits.

### World map

The map is a signature visual, not a game board.

Pre-season state:

- thin white/grey geometric world lines on deep black,
- very restrained gold accents,
- subtle ambient pulses on countries/regions where verified companies or activity exist,
- slow highlight sweeps across selected regions are acceptable,
- no web of four or more connected nodes,
- no fake "live battles" if none exist,
- keep it mysterious and calm.

Future real match state:

- only two relevant locations pulse,
- one thin elegant connection line between them,
- never present a chaotic gaming network.

### Brand system

- Main signature: custom handwritten/calligraphic "Origin Trophy", readable and distinctive, not wedding-script styling.
- Secondary symbol: minimal abstract OT mark suitable for favicon, metal engraving, chess pieces, certificates and the physical Trophy.
- Palette: deep black, ivory/white, restrained metallic gold.
- Gold is an accent, not a large background color.
- Avoid generic trophy, laurel, crown, medal, sword, controller and startup-rocket motifs as brand identity.

## 5. Homepage information architecture for pre-season

The homepage should be visually dramatic but operationally simple.

Suggested order:

1. Logo intro.
2. World map hero.
3. One concise explanation of what Origin Trophy is becoming.
4. Clear pre-season / Founding Season call to action.
5. Sponsored Founding Board / visibility ranking.
6. Selected company profiles and country/sector context.
7. Short story/manifest section that introduces the larger future concept without pretending the Games already exist.
8. Teaser for future Origin Games.
9. Trust, verification, rules, commercial disclosure, privacy/legal links.

Do not turn the first viewport into a dense dashboard. Premium spacing and restraint matter more than displaying every metric immediately.

## 6. Company verification and security

The desired end-state is high-trust company participation.

Separate these concepts:

1. legal entity exists,
2. applicant is a real person,
3. applicant is actually authorised to represent the company,
4. account access is secure.

MVP/pre-season:

- work-email verification,
- company-domain verification,
- legal-entity/company details,
- manual-review path,
- explicit representative attestation,
- audit trail,
- secure sessions and strong account recovery.

Later / higher-risk or higher-value accounts:

- KYC/identity vendor,
- business/KYB verification,
- authorised-representative verification,
- passkeys / WebAuthn,
- stronger manual review and dual approval.

Do not implement bespoke identity-document handling if a specialist provider can be used later. Design interfaces so a KYC/KYB vendor can be plugged in without rebuilding the account model.

## 7. Payment model for pre-season

- Use a normal commercial payment flow; Stripe Checkout or equivalent is acceptable subject to processor approval.
- Payment purchases participation/visibility/marketing exposure, not a chance-based prize and not a wager.
- Never use copy suggesting "bet", "stake", or "winner pays/loser pays".
- Show price and commercial effect before payment, including the fact that larger confirmed eligible support produces a higher position on the Sponsored Founding Board.
- Allow subsequent top-ups from an approved company account, subject to the same payment and eligibility controls.
- Keep pricing, currency support, minimums, top-up rules, refund policy, taxes and season cut-off configurable.
- Persist payment provider IDs, amount, currency, status, refunds, chargebacks and audit events.
- Only confirmed/settled eligible amounts affect the public sponsored board.
- Refunds/chargebacks must recalculate the eligible support total and sponsored rank deterministically; never leave stale paid ranking credit after money is no longer eligible.

## 8. Legal/compliance design requirements

The code and UI must support transparent separation between:

- sponsored visibility/pre-season ranking,
- future competitive Games results,
- sponsorship/partner placements,
- editorial or operational decisions.

Required launch surfaces include Terms, Privacy, Commercial/Sponsorship Disclosure, Pre-season Rules, Refund/Cancellation policy, verification statement, and a clear explanation that sponsored position does not represent independent quality assessment.

Do not encode legal conclusions into product copy as if already approved by counsel. Make copy/config easy to revise after legal review.

## 9. Story and AI video pipeline — design now, do not block launch

The founder wants a distinctive cinematic pre-launch story, not a generic "coming soon" page.

Creative direction:

- depict the evolution of the modern world through archetypes/sectors rather than unauthorised use of real company logos,
- include technology, food, healthcare, construction, finance, communications, industry, space and AI,
- suggest familiar competitive archetypes without falsely implying participation by real brands,
- evolve from human progress into a stylised near-future world where companies can directly test strategy/intelligence,
- humour should be subtle; a recurring alien observer was discussed as a possible light running joke,
- the result should feel cinematic and premium, not kitschy "caveman to spaceship" stock montage.

Architecture request:

- create a provider-agnostic AI-video pipeline boundary,
- storyboard-first workflow,
- reusable visual bible/style frames,
- scene prompts/versioning,
- asset approval states,
- output one hero film plus shorter social teasers and vertical crops,
- do not hard-wire the product to one model/vendor.

This pipeline is P3/P4 unless it can be scaffolded without delaying pre-season launch.

## 10. Social/content distribution

Future matches and pre-season ranking changes should create shareable content automatically.

Plan reusable templates for:

- new pre-season #1 / sponsor leader,
- new founding company,
- country/sector milestone,
- future challenge issued,
- challenge accepted,
- upcoming match,
- result,
- rivalry history,
- champion/certificate.

Do not auto-post to external networks in the first launch unless credentials and review controls are ready. Generate assets and share links first.

## 11. Technical priorities

For the next Codex cycle, implement in this order unless the repo already has a better-completed equivalent:

P0-A. Reconcile docs/specs with this pivot.
P0-B. Company/account data model and persistence.
P0-C. Authentication + work-email verification.
P0-D. Company claim/application and manual review.
P0-E. Configurable pre-season pricing/support model.
P0-F. Payment checkout/webhook/audit model in test mode.
P0-G. Public Sponsored Founding Board sourced from real persisted records and ranked directly by descending total confirmed eligible paid support.
P0-H. Admin controls for applications, verification and ranking eligibility.
P0-I. Refine homepage/intro/map to the restrained luxury visual direction above.
P0-J. Share-card generation and basic analytics instrumentation.

After each coherent slice run the repository quality commands and update TASKS.md / DECISIONS.md.

## 12. Hard product rules

- The official competitive Trophy is not purchasable.
- The Sponsored Founding Board **is** intentionally pay-to-rank: more confirmed eligible promotional support means a higher sponsored position.
- Sponsored visibility must be labelled as sponsored/commercial.
- Games results must never be changed by payment amount.
- Do not invent participation by major brands.
- Do not display real corporate logos unless we have a lawful basis/permission for the use being made.
- Demo companies/data must remain explicitly labelled as demo.
- Security-sensitive actions require server-side authorisation and audit events.
- Money movement and ranking effects must be idempotent and traceable.
- The near-term objective is a trustworthy paid pre-season MVP, not feature completeness.

## 13. Codex operating rule

Continue autonomously through safe, reversible work. If blocked by missing credentials, external approval, legal decision, payment-provider onboarding, or usage limits, save exact state and next action in the repo rather than losing context. Do not fabricate credentials, company data, legal approvals, payment success, or live activity.

## 14. Founder-approved launch pricing experiment

Use staged introductory **minimum entry prices** for the first launch instead of starting every company immediately at EUR 100. These tiers reduce initial friction but do **not** determine Sponsored Founding Board position. Sponsored rank is always determined by total confirmed eligible paid support.

Initial working structure:

- **Founding Ten:** the first 10 paid companies by accepted/confirmed initial payment timestamp have a EUR 25 minimum entry price.
- **Early Founders:** companies 11–50 by accepted/confirmed initial payment order have a EUR 50 minimum entry price.
- **Standard pre-season entry:** company 51 onward has a EUR 100 minimum entry price.
- Start with EUR as the launch currency unless finance/legal requirements dictate otherwise.
- Do not give the first ten away for free: the experiment should validate willingness to pay, even at a symbolic founding price.
- Founding Ten participants keep a permanent non-ranking founding badge/status recognising that they were among the first ten paid companies.
- **Important example:** a Founding Ten company that pays only EUR 25 can rank below a later company that pays EUR 50, EUR 100, EUR 500, or more. The ranking follows total confirmed eligible paid support, not signup cohort.
- Any approved company may add optional promotional-support top-ups. After confirmation, those top-ups increase its eligible support total and can move it upward immediately on the Sponsored Founding Board.
- The founding badge must not create fake promotional spend, extra ranking credit, or competitive advantage in future Origin Games.
- Never imply that paying the base fee or a larger top-up improves a future competitive Games result or buys the annual Trophy.
- Display the applicable minimum entry price and the ranking effect of additional support before checkout; no surprise price at the end of the flow.
- Pricing tiers, thresholds, currency, top-up rules and any campaign dates must be editable from admin/configuration without code changes.
- Preserve the exact pricing tier and pricing version used for each payment in the audit/payment ledger.

### Product Hunt / early-launch presentation

Prepare the UI so a launch campaign can present the introductory scarcity honestly, for example **Founding Ten — first 10 paid founding companies get the EUR 25 entry minimum** with the number remaining. Do not describe these as rank positions 1–10. Their actual Sponsored Founding Board rank depends only on their total confirmed eligible support. Do not promise free entry if the active campaign is paid, and never exchange ranking position, benefits or payment discounts for Product Hunt upvotes or other platform engagement.

Codex should implement both pricing and ranking as configurable data-driven rules so the founder can change 25/50/100, tier sizes, top-up options, campaign timing, or disclosed tie-break rules later without rebuilding checkout or ranking logic.

## 15. Founder-approved podium + advertising model

The marketing/content system should **not** generate noisy updates for every movement in the table. The public promotional focus is the podium and premium ad inventory.

### Podium

- The top **three** companies on the Sponsored Founding Board are the main public-facing positions.
- Podium cards should prominently show the verified company logo, rank (#1/#2/#3), company name, country/sector context, and the sponsored/commercial nature of the placement.
- Automatic social/share content should primarily trigger when the composition or order of the top three changes, especially a new #1.
- Do not create a social post for every small movement outside the top three unless a separate campaign rule explicitly enables it.
- The rest of the full ranking remains available on the site, but the podium is the high-value visual surface.
- Company logos used in public podium/social placements must come from verified/approved company assets and be covered by the platform terms/brand-use permissions.

### Paid advertising inventory

Ranking support and advertising are related commercial products but should be tracked separately in the system.

Create a configurable advertising inventory layer for additional paid brand exposure, for example:

- homepage premium sponsor slot,
- map/region spotlight,
- sector sponsor placement,
- country sponsor placement,
- featured company/profile placement,
- sponsored story/article/video slot,
- newsletter/Telegram/social campaign sponsor,
- future Origin Games match/challenge sponsor.

Do not hard-code the final packages or prices yet. Build the data model/admin boundary so operators can create named placements, availability windows, prices, purchased campaigns, assets, destinations, start/end dates, impression/click tracking, approval state, and disclosure labels.

A company buying an ad placement does not automatically receive Sponsored Founding Board rank credit unless the commercial offer explicitly includes an eligible promotional-support component. Keep **ranking-support payments**, **advertising purchases**, and **future Games payments/results** distinguishable in the ledger and UI.

The intended monetisation is therefore two-track from the start:

1. companies can pay more eligible promotional support to move higher on the Sponsored Founding Board;
2. companies can separately purchase premium advertising/brand exposure across Origin Trophy surfaces.

This distinction should allow the business to increase revenue without cluttering the public ranking or turning every site surface into a leaderboard.
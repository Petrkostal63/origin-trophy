# Product specification

## Product promise

Origin Trophy is an annual, global company championship. It gives audiences a clear table to follow and gives eligible companies a transparent way to compete for visibility across the world, their country, and their sector.

The product must feel closer to a premium sports championship than a directory or advertising marketplace.

## Audiences

1. **Audience member** — discovers leading companies and follows weekly movement.
2. **Company representative** — claims a company, submits evidence, and understands its standing.
3. **Reviewer** — verifies eligibility and evidence consistently.
4. **Operator** — runs a season, publishes snapshots, handles corrections, and audits decisions.
5. **Sponsor or partner** — understands disclosed commercial participation without influencing hidden rules.

## Core user journeys

### Follow the championship

Open the site, see the current world leader and update time, move between world/country/sector tables, and open a company profile.

### Enter the Founding Season

Verify representative identity, claim or create a company, confirm country and sector, submit eligible promotion evidence, respond to review, and see the accepted entry.

### Operate a weekly ranking

Close the evidence window, resolve reviews, calculate scores with a versioned formula, inspect anomalies, approve a snapshot, publish it atomically, and preserve the previous snapshot.

## MVP scope

### Included

- One active Founding Season
- Public world, country, sector, and promotional-support rankings
- Public company profiles
- Company claim and application workflow
- Evidence submission and review
- Versioned score and rank snapshots
- Operator review and publishing
- Corrections and appeals with audit history

### Excluded

- Payments and invoicing
- Public comments or social feeds
- Native mobile apps
- Open self-service APIs
- Live Origin Games
- Automated acceptance of evidence

## Ranking model

The production model is not yet approved. The implementation must support:

- verified promotional support as one explicit input;
- normalization so raw budget alone cannot automatically purchase the world title;
- non-spend inputs such as verified momentum or championship performance;
- sector, country, or company-size caps;
- deterministic tie-breakers;
- a human-readable formula version;
- replayable weekly calculations;
- separate public tables for overall score and verified promotional support.

The current UI values are fictional fixtures and must remain labelled as demo data.

## Company eligibility

An entry needs a legal entity, official domain, authorised representative, primary country, primary sector, public display name, and accepted championship rules. A company cannot occupy multiple primary sectors in one season. Eligibility details remain a founder/legal decision before applications open.

## Evidence principles

- Every accepted amount points to evidence and a review decision.
- Original submissions are immutable; corrections create a new revision.
- Currency conversion stores source rate, source date, original amount, and normalized amount.
- Reviewer identity and timestamps are retained.
- High-value or anomalous submissions can require two reviewers.

## Success measures

- Ranking freshness and publication reliability
- Percentage of displayed values backed by accepted evidence
- Time from application to first reviewer decision
- Correction and appeal rate
- Returning visitors during weekly updates
- Share of profile visits that originate from country or sector tables

## Visual direction

Black is the field, white is the information, and restrained metallic greys signal the trophy. Typography is large, condensed in rhythm, and editorial. Tables are treated as the hero. Decorative geometry is abstract and structural; the product should avoid startup gradients, pastel cards, and generic dashboard chrome.

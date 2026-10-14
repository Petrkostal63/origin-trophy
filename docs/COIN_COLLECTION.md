# Coin collection: approved direction (post-launch)

**Founder decision, 2026-10-14.** Origin Trophy gets a long-term collectible
layer of digital coins. It is approved as a direction and sequenced **after
the public launch**. It must never delay launch-critical P0 work. This file
summarises the founder's full specification ("Origin Trophy — Coin Collection
System", issue #6) and the decisions taken on it.

## The rule above all others

There are two separate rankings, and nothing may cross between them.

- **Sponsored Rank** is the existing board (MASTER_PLAN §2.3). Coins never add
  to it. Rarity, coin count, random drops, purchases, gifts and trades cannot
  change it. Every change to it still comes only from confirmed eligible
  support under the existing rules.
- **Collector Rank** is a separate prestige layer, with its own score, levels,
  titles and badges. It rewards long-term collecting and completed
  collections, not the ownership of a few rare coins. It has its own
  leaderboard, clearly separated from the board, with its formula published.

## Decisions taken with the founder

1. **Sequencing.**
   - **Slice 1, right after launch:** the coin catalogue and ownership
     records, and a collection in the profile. It holds only the own
     **Origin Collection**, made of coins that can be earned with what exists
     today:
     - Founding Ten (first 10 confirmed companies; it reuses the existing
       Founding Ten state);
     - Early Founders (companies 11–100);
     - waitlist confirmed;
     - account anniversary.
   - **Later:** world and historical collections, the Collector leaderboard,
     and event and challenge coins.
   - **With Origin Games (P3):** game rewards.
2. **No random reward tied to a payment.** A random coin triggered by paying
   reads as a loot box, and §14.5 forbids gambling framing. Random drops may
   come only from activity (games, challenges, milestones). They are drawn
   on the server, configured on the server and audited.
3. **Own artwork.** Images of real coins carry rights (national banks, euro
   designs, photographs). The Origin Collection uses our own art. World and
   historical coins need cleared or original illustrations before they ship.
4. **No blockchain or token.** Coins are collectibles inside Origin Trophy.
   They have no monetary value, cannot be cashed out and cannot be traded for
   money.

## Requirements carried forward from the specification

- **Data.** The catalogue is kept separate from owned copies. A catalogue
  coin has:
  - an id, a name per locale, a country and a year or period, a category;
  - a description per locale and its art;
  - a rarity (configurable: common, uncommon, rare, epic, legendary,
    special/limited) and an edition;
  - an issue date, a maximum supply and acquisition rules;
  - collector points and a status (active, archived, unavailable).
- **Owned copies** record:
  - the owner, the coin and the time it was acquired;
  - the source and the related event;
  - an idempotency key;
  - a serial number for limited editions.
- **Integrity.**
  - Everything is server-side and idempotent per source event, with
    transactional limits on edition supply.
  - The client never chooses a coin, a rarity or a score.
  - Every admin grant or revoke needs a role, a reason and an audit event.
  - Archiving keeps history, and a revocation recomputes the Collector Score
    consistently.
- **UI.** My Collection (with filters, owned and missing coins, duplicates), a
  coin detail page, collections with progress, a collector profile and a
  reward reveal. The reveal shows only after the server confirms the grant,
  and only once per grant. It follows the existing design system and
  navigation. **No trophy object anywhere.**
- **Admin.** Catalogue, art, rarities, editions, collections, reward sources,
  drop probabilities, events, distribution and grant history, corrections,
  all audited.
- **Languages.** All copy goes through the existing catalogues in all 20
  locales, and coin content is translatable.
- **Future Origin Coin.** Limited and anniversary editions, serial numbers,
  and a link to physical items checked by QR or NFC. The digital coin, the
  certificate and the physical item are separate entities. Nothing physical
  is implemented until real infrastructure exists.
- **Acceptance.** The 14 acceptance scenarios of the specification apply,
  above all:
  - a repeated request grants nothing twice;
  - a client cannot grant itself a coin;
  - drops and rare coins leave the Sponsored Rank untouched;
  - an edition cannot exceed its supply under concurrency;
  - admin changes are audited;
  - the existing ranking keeps working.

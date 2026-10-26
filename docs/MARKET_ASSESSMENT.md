# Origin Trophy: Market Assessment

Prepared 2026-10-26 for the founder. This assessment is based on `docs/MASTER_PLAN.md`, the "Current state" table in `TASKS.md`, `lib/preseason/rules.ts` and `tests/rules.test.ts`, the public copy in `lib/i18n/en.ts`, and web research. Figures marked **(estimate)** are my judgement and are not data. I did not change any code.

Pricing verified in code: the tiers in `launchPricing` are EUR 25 for company ordinals 1–10, EUR 50 for 11–100 and EUR 100 from 101 onward (`minimumMinor` 2500/5000/10000). The test named "launch tiers by company ordinal: 1-10 EUR 25, 11-100 EUR 50, 101 onward EUR 100" asserts this. Business top-ups start at EUR 10. These prices are minimums, not prices for a position.

---

## 1. Verdict

**Origin Trophy has a real but small chance of a short, viral revenue spike. It has a low chance of becoming a durable business in its current form.**

- **Chance of reaching 10 paying companies within 3 months of launch:** about 60–70% **(estimate)**, provided you sell directly to your own network and the Czech small-business and indie-maker scene. At EUR 25, buyers are mostly people who already know you.
- **Chance of reaching 100 paying companies in year 1:** about 25–35% **(estimate)**.
- **Chance of a viral spike in the scale of outbid.lol (tens of thousands of euros in days):** about 5–10% **(estimate)**. It depends on timing, a sharper hook and luck. You cannot plan for it.

**What year-1 success plausibly looks like (all estimates):**

| Scenario | Revenue |
|---|---|
| Realistic | EUR 2,000–8,000 |
| Good | EUR 10,000–40,000, driven by one or two bidding wars at the top of the board |
| Exceptional | above EUR 50,000 |

Most revenue on pay-to-rank boards comes from a handful of competitors fighting over the #1 spot, not from entry fees. One hundred entries at EUR 50 is only EUR 5,000.

**Why:** the core mechanic has been proven to make money quickly. It is also proven to decay quickly once the novelty fades (see section 4). Your product is broader and more careful than the viral examples: it has 20 languages, People, Games, legal policies and refund handling. That care protects you legally, but it dilutes the joke that makes these sites spread. Today you have no paying customer, no audience and no distribution.

## 2. What the product gets right

1. **Honest framing.** "Yes, you can buy a position here. Not talent." and the disclosure in `lib/i18n/en.ts` ("visibility, not a verdict on quality") turn the weakness of paid awards into the joke itself. This is the main thing separating you from vanity-award schemes.
2. **Legal hygiene ahead of launch.** The site has sponsored labels, refund and chargeback removal of rank credit, idempotent payments, and published policies. This matches the direction of EU ranking-transparency rules.
3. **Low entry price and real scarcity.** The Founding Ten badge goes to the first ten paid companies, and the count is real. EUR 25 is an impulse purchase.
4. **Shareable outputs.** Share cards and a self-updating website badge give buyers something to post, and every post brings traffic back.
5. **Much of the product is built.** Payments, the board, onboarding and email are done (`TASKS.md`). Execution risk now sits in marketing, not engineering.

## 3. Biggest risks and weaknesses, ranked

1. **Distribution.** You are a solo founder with no audience, and every comparable that worked had either a viral launch or an existing audience.
2. **Novelty decay.** These sites are bought as a joke or a stunt. After the first wave, there is little reason for anyone to keep paying. The Million Dollar Homepage pattern applies: one burst of money, then a slow death, with about 40% of its links dead by 2019 ([Wikipedia](https://en.wikipedia.org/wiki/The_Million_Dollar_Homepage)).
3. **The concept is too complex for a joke and too unserious for a serious business.** The pitch carries a Founding Board, a pre-season, People, Games, a Trophy and 20 languages. Viral pay-to-rank sites fit in one sentence. Buyers do not care about the Games you plan for later.
4. **Brand risk for buyers.** Established companies will not want to be seen "buying" a rank, because the paid-award genre already has a bad name. Watchdogs call these schemes "vanity award" scams ([CBS Boston](https://www.cbsnews.com/boston/news/cambridge-business-owner-warns-about-award-vanity-scam/?intcid=CNR-02-0623); [BBB via 13WHAM](https://13wham.com/news/local/bbb-warns-of-best-of-award-scams)). Any outbound wording like "you've been selected" will be read as that kind of scam.
5. **SEO value is weak.** Google requires paid links to carry `rel="sponsored"` or `rel="nofollow"` ([Google spam policies](https://developers.google.com/search/docs/essentials/spam-policies)), so a backlink from you passes little ranking value. Do not sell SEO.
6. **Low price ceiling and weak competitive tension.** With EUR 25–100 entries, revenue depends on a few companies outbidding each other. Nothing in the product actively provokes that.
7. **Legal and operations exposure.** Counsel review is still open (`TASKS.md` P0.11), and VAT and final payment terms are still founder decisions. The People board adds identity, impersonation and moderation risk. A Czech sole trader carries this liability personally.
8. **Scope creep.** People, Games, a PWA, 20 locales and advertising all compete for the founder's time with selling.

## 4. Comparables

| Comparable | What happened | Lesson |
|---|---|---|
| **The Million Dollar Homepage** (2005) | Sold a million pixels at $1 each and earned about $1.04M gross in months. Imitators largely failed, and by 2019 about 40% of its links were dead ([Wikipedia](https://en.wikipedia.org/wiki/The_Million_Dollar_Homepage); [Boing Boing on link rot](https://boingboing.net/2014/04/01/linkrot-on-the-million-dollar.html); [TechSpot](https://www.techspot.com/article/2549-million-dollar-homepage/)). | The first mover with a dead-simple hook wins once. Copies earn little. |
| **outbid.lol** (Aug 2026) | A solo developer in Germany built a pure pay-to-rank board with bids from $5. It reportedly reached about $120,000 and 1 million visitors in 48 hours. The source is a press-release outlet, so treat it as the founder's claim ([Macau Business PR](https://macaubusiness.com/120000-and-one-million-visitors-in-48-hours-for-solo-founders-side-project-outbid-lol/)). At least a dozen copycats followed ([alexcloudstar blog](https://alexcloudstar.com/blog/outbid-lol-leaderboard-trend-ownthe-day/)). | This is your closest comparable, and it happened two months ago. Demand is real, but the space is now crowded, and the founder already had an audience as the maker of supastarter. |
| **CreatorBid, Outbuilt, TryOut.Bid** (Aug 2026) | Copycats with $2–5 minimums. CreatorBid reported $533 in its first 8 hours ([TrustMRR](https://trustmrr.com/startup/creatorbid); [Peerlist Outbuilt](https://peerlist.io/prasen/project/outbuilt)). | Followers get a small fraction of the leader's revenue. |
| **Marc Köhlbrugge's paid name list** | A list ranking who paid most; reported $2,251 in one day ([Daily Dot](https://dailydot.com/?p=117484), date unconfirmed). | Revenue comes in a short burst, driven by the creator's audience. |
| **"I Am Rich" app** (2008) | A $999.99 status app sold 8 copies before Apple pulled it, and 2 buyers were refunded ([Boing Boing](https://boingboing.net/?p=1115056)). | Pure status purchases bring press, not repeat buyers. |
| **Paid business awards / vanity awards** | Watchdogs warn about them. A Singapore award's S$3.8K participation fee caused public outrage ([MustShareNews](https://mustsharenews.com/award-nomination-participation-fee/)). | Hiding the payment destroys trust. Your open disclosure is the right answer. |
| **Capterra, Clutch, G2 paid placement** | They run real businesses on sponsored placement. Capterra uses pay-per-click bids, Clutch sells sponsorships, and G2 sells badges, but critics call this "pay-to-play" ([Capterra Wikipedia](https://en.wikipedia.org/wiki/Capterra); [Apify on Clutch](https://blog.apify.com/clutch-co-data/); [SpotSaaS](https://www.spotsaas.com/blog/is-g2-legit)). | Paid ranking scales only when buyers get qualified traffic. You do not deliver traffic yet. |

## 5. Who will actually pay first, and why

1. **Indie hackers, solo SaaS makers and small agencies.** These are the people who bought outbid.lol spots. They pay EUR 25 for a story to post on X, LinkedIn or Indie Hackers ("we're Founding Ten #3"). Your share card is the product for them.
2. **Czech and Slovak micro-businesses in your own network.** They buy out of trust in you and local curiosity. A "first Czech company #1 on a world board" angle can work for them.
3. **Marketing and PR agencies.** They can turn a stunt into content for themselves or a client, and some may spend real money to take #1 on camera.
4. **Crypto, web3 and consumer-app startups with marketing budgets.** Visibility stunts are part of their culture.
5. **Not early buyers:** established SMEs, regulated firms and corporates. For them the brand risk of buying a rank outweighs a EUR 25 badge.

## 6. Go-to-market plan

**First 10 companies (weeks 0–4, budget about EUR 0–300)**

- Sell directly. Write 50 personal messages to founders you know or follow, with a pitch like: "Ten Founding spots, EUR 25, a permanent badge. It's openly a paid board, which is the joke. Want #1?"
- Join the leaderboard trend explicitly. The angle is: "outbid.lol, but for companies, with a permanent Founding Ten, and honest about it."
- Run a Build in Public thread on X and LinkedIn with a live counter ("7 of 10 Founding spots left"). The scarcity has to be real, as the plan already requires.
- Do not cold-email strangers saying "you've been selected". That is the vanity-scam pattern.

**10 to 100 companies (months 1–4, budget about EUR 300–1,500)**

- Launch on Product Hunt, Hacker News (Show HN), Indie Hackers and r/SideProject once 10 real companies are on the board. A board with entries is more convincing than an empty one.
- Create rivalry. Post a weekly "new #1" and "overtaken" update (the rank events already exist), tag the companies involved, and invite the displaced company to respond.
- Pitch Czech tech media (CzechCrunch, Lupa.cz) a local story: "Czech sole trader builds a world board where you can openly buy rank."
- Offer agencies a referral share or a small credit for bringing in clients. Check how this interacts with the ledger rules first.

## 7. Product changes that would raise the odds

| Rank | Change | Impact | Effort |
|---|---|---|---|
| 1 | Cut the homepage to one sentence and the board. Move People, Games and Trophy below the fold. | High | Low |
| 2 | Add live #1 drama: "EUR X to take #1" shown on the board, and an email to the current #1 when it is overtaken. | High | Low–Med |
| 3 | Make the share card and post the default after payment, with prefilled X and LinkedIn text. | High | Low |
| 4 | Launch Business only, in EN plus CS. Keep the other 18 locales live but do not market them. | Med | Low |
| 5 | Defer People. It adds identity and abuse risk for little early revenue. | Med (risk reduction) | Low |
| 6 | Give buyers real traffic: a click-out count on profiles and a "featured this week" slot. | Med | Med |
| 7 | Add seasons that reset, so there is a reason to pay again. | Med | Med |

## 8. Pricing assessment

The EUR 25/50/100 entry ladder works as a hook. It is not a revenue model. The money is in uncapped top-ups at the top of the board. Recommendations:

- Keep EUR 25 for the Founding Ten.
- Consider holding EUR 50 until #50, not #100, because a 90-company tier weakens urgency. This would reverse your 2026-10-05 decision, so treat it as a question to test, not a rule.
- Show the amount needed to take each top-10 position.
- Decide VAT before launch. B2C VAT in the EU (OSS) changes your net revenue.
- Do not discount. Cheapness is not the obstacle; awareness is.

## 9. Advertising and marketing recommendations

- **Do not spend significantly on paid ads before 10 organic sales.** At these prices, cost per acquisition from LinkedIn or Google ads will very likely exceed EUR 25–50 **(estimate)**. Meta and Google may also restrict "buy a ranking" ads.
- If you test paid ads, cap the test at about EUR 200, run it on X or Reddit against indie-maker audiences, and measure cost per paying company, not clicks.
- Put your money into content and stunts: a public revenue dashboard, weekly board recaps and short videos of #1 changing hands.
- Do not sell SEO or backlinks. Label badge links `rel="sponsored"` per Google policy.
- In every channel, use the honest line "Yes, you can buy a position here." It is your trust moat against the vanity-award reputation.
- Before outreach, check EU unfair-commercial-practices and ranking-disclosure rules (Omnibus Directive 2019/2161, which amended the UCPD) with Czech counsel ([Addleshaw Goddard](https://www.addleshawgoddard.com/en/insights/insights-briefings/2020/competition/the-eu-omnibus-directive--time-to-prepare-for-strengthened-consumer-laws/)). Also confirm that "Trophy", "award" and "world ranking" wording cannot be read as an achievement.

## 10. Open questions for the founder

1. Is Origin Trophy meant to be a viral stunt (aim for a short burst of income) or a long-term platform (People, Games)? The marketing plan differs for each.
2. Who are the 20 companies you could personally ask this week?
3. Do you have, or can you borrow, an audience on X, LinkedIn or in Czech tech?
4. What is your launch date, and how will you position against outbid.lol and its copycats?
5. What is the minimum revenue that justifies continuing after 3 months?
6. Has Czech counsel reviewed the "world ranking" and "Trophy" wording, and have you settled VAT?
7. What will you do if one company takes #1 with a large payment and no one challenges it?

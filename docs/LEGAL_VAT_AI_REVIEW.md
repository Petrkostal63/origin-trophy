# Origin Trophy: pre-launch legal and VAT AI review

## 1. Disclaimer

**This is an AI review, not legal or tax advice.** It was produced by an AI agent on **2026-10-26** to find problems and propose fixes before a Czech lawyer and an accountant do a short final pass. Nothing here is legal or tax approval, and it must never be described as such (AGENTS.md invariant). Statements marked **[uncertain]** could not be confirmed from a primary source during this review. Several official sites could not be fetched from the review environment, so some citations point to the official text without a quoted extract.

Reviewed: `lib/legal/policies.ts` (POLICIES_VERSION 2026-10-25), `lib/legal/privacy.ts` (2026-10-14), `lib/business/payment-terms.ts` on `main` and on `pr176` (v `2026-10-25-v4`, the version under review), `lib/business/participation-terms.ts`, `docs/VAT_AND_INVOICING.md`, MASTER_PLAN §14, and the TASKS.md entry "Pre-launch legal and VAT check". Line numbers refer to those files. For pr176, they refer to `git show pr176:lib/business/payment-terms.ts`.

**VAT status:** `docs/VAT_AND_INVOICING.md:4` says the operator is a **neplátce DPH** (not a VAT payer). None of the published policies, the privacy policy or the payment terms say so, and none give a DIČ.

The Czech and English texts in `policies.ts` were spot-checked against each other (commercial, preseason, refunds, prohibited). They say the same thing, including the defects listed below.

---

## 2. Launch blockers (fix before taking live payments)

### B1. Published rules say every application is reviewed by a person, but approval can be automatic
- **Where:** `policies.ts:240` (EN) and `:57` (CS): "A person reviews and approves every application before payment. Without approval, no payment is possible." These contradict `policies.ts:320` and `:137`: "When all of them clearly pass, the company is approved automatically." The participation terms say the same as the rules: `participation-terms.ts:160`, "A reviewer may approve…", and `:161`, "Once a reviewer has approved it…".
- **Why it matters:** This is a false statement about how the product works, in a document the company relies on when it pays. Under Czech law it is misleading commercial practice (zák. 634/1992 Sb. §4–5) and it is also contrary to good faith (OZ §6). Third parties also rely on the "Verified company" label. Note too that the privacy policy (`privacy.ts:179`) denies solely automated decisions with significant effects. An automatic approval that lets a company publish and pay is close to GDPR Art. 22, where the applicant is a natural person such as a sole trader.
- **Fix:** Replace `:240` (and its CS twin `:57`) with: "Every application is checked before payment. It is approved automatically when all automatic checks clearly pass; otherwise a person decides. Without approval, no payment is possible." In `participation-terms.ts`, change "A reviewer may approve" to "The application may be approved automatically or by a reviewer, who may also ask for changes or reject it", mint a new version, and add to privacy §5.4: "Applications may be approved automatically; a rejection is always decided by a person, and you can ask for any automatic decision to be reviewed by a person at office@origintrophy.com."

### B2. VAT registration as an identified person (identifikovaná osoba) is probably already required
- **Where:** `docs/VAT_AND_INVOICING.md:28–33, 54–58`. The founder's own plan flags this, but it is unresolved.
- **Why it matters:** A non-payer that receives services with place of supply in CZ from a supplier not established in CZ becomes an identified person from the date it receives the service or pays for it, and must register **within 15 days** (ZDPH 235/2004 Sb. §6h; [portal.gov.cz, Registering for VAT](https://portal.gov.cz/en/informace/registering-for-vat-INF-204)). Examples are Google Workspace (Ireland) and Cloudflare (US). Supplying a §9(1) service to an EU business also makes him an identified person (§6i), with a recapitulative statement (souhrnné hlášení, §102) due for each month with such a supply. If he launches without the DIČ, his EU B2B invoices cannot show the supplier's VAT number (Directive 2006/112/EC Art. 226). The penalties are a late-registration fine and late-payment interest on self-assessed VAT due on purchases (Daňový řád 280/2009 Sb. §247a, §251–252) **[uncertain: amounts]**.
- **Fix:** Before live mode, the accountant confirms the identified-person date, files the registration (and any back returns), and puts the DIČ in Stripe's tax settings. Add `VAT_ID` to the operator block (`privacy.ts:19–24`) and the commercial disclosure (`policies.ts:230`).

### B3. B2B-only status rests on one sentence, with no gate and no consumer fallback
- **Where:** pr176 line 29 ("you confirm that you act for the company in the course of its business, not as a consumer"), line 33 ("as a business purchase there is no 14-day consumer withdrawal period"), and `policies.ts:282`.
- **Why it matters:** Whether someone is a consumer depends on the facts, not on a checkbox (OZ §419). A Czech sole trader buying "for his brand" is normally a business, but an individual can still reach checkout. Nothing collects a registration number or VAT ID at payment (`VAT_AND_INVOICING.md:101–106`: "Stripe Checkout neumí DIČ vynutit"). If a consumer pays, they get a 14-day withdrawal right for a distance service contract (OZ §1829). The right is lost only if, before performance starts, the consumer **expressly requests** immediate performance and **acknowledges** that the right is lost on full performance, and receives confirmation on a durable medium (Directive 2011/83/EU Art. 16(a) as amended by 2019/2161, and Art. 8(7); OZ §1837(a) and §1820). The draft has neither. The price shown would also have to include all taxes (OZ §1811(2)(b), Directive 2011/83 Art. 6(1)(e)).
- **Fix (pick one, A recommended):**
  - **A. Business only, enforced:** at checkout, require the legal name and a registration number, plus a VIES-valid VAT ID for EU companies outside CZ, collected server-side before the session is created. Block the checkout if they are missing. Keep the sentence in line 29.
  - **B. Allow consumers:** add an unticked checkbox: "I ask you to start the service immediately. I understand that once the company appears on the board the service is fully provided and I lose my right to withdraw within 14 days." Send that wording in the confirmation email, publish a model withdrawal form, and show gross prices.

### B4. Unclear price and VAT wording, and "whole amount counts as support"
- **Where:** pr176 line 32: "Prices are in euro and are the final amounts you pay. If VAT or a reverse charge applies, it is stated on the invoice." Line 31: "The whole amount paid counts as support."
- **Why it matters:** The invoice must not be the first place the buyer learns whether VAT is added. The price must be clear before the contract is made (OZ §1811, §1820; UCPD Art. 7(4)(c)). If he later becomes a VAT payer, a "final" gross price would mean ranking credit includes Czech VAT for Czech buyers but not for reverse-charge buyers. That breaks the "same euro, same rank" logic of the invariant "rank based on confirmed eligible promotional support".
- **Fix:** Replace line 32 with: "Prices are in euro. We are not registered as a VAT payer in the Czech Republic, so no Czech VAT is added. For a company in another EU country the service is subject to the reverse charge: the company accounts for VAT in its own country. For a company outside the EU, no Czech VAT applies. Each confirmed payment receives an electronic invoice." In lines 31 and 25, define support as "the amount paid excluding any VAT".

### B5. Payment terms and policies give conflicting language and incorporation rules
- **Where:** pr176 line 42: "The English text of these terms is binding … Each published policy is binding in the language it names." But `policies.ts:206` and others say "The Czech version prevails; this is a translation", and pr176 line 42 makes those policies part of "the whole agreement". The participation terms (`participation-terms.ts:20–26`) exist only in English with no prevailing language.
- **Why it matters:** One contract would have two prevailing languages. Unclear standard terms are read against the party that wrote them (OZ §557). This undermines the refund and chargeback clauses, which are the ones most likely to be disputed.
- **Fix:** Pick one rule for the whole B2B contract. Recommended: "For a company outside the Czech Republic the English text of all documents forming this agreement prevails; for a Czech company the Czech text prevails." Publish a Czech version of the payment terms (they are currently English only, see `main:12`) before Czech companies pay.

### B6. Prohibited policy: no refund rule when the company *did* breach the rules
- **Where:** `policies.ts:376`: "Where the company did not breach these rules, we refund according to the refund policy." This implies, without saying so, that a company that breached the rules keeps no service and gets no money back.
- **Why it matters:** Keeping the whole payment after removal is effectively a contractual penalty. In standard terms, it must be stated expressly and must not be grossly unfair (OZ §2048, §1753 on surprising clauses). The current wording also does not describe the restriction as the DSA requires (Art. 14(1)) **[uncertain: whether a court would treat silence as a waiver]**.
- **Fix:** "If we remove a company because it breached these rules, the service ends and payments for it are not refunded, except the part of the service not yet provided where the law requires it. If we remove a company that did not breach these rules, we refund its payments in full." The lawyer should confirm the proportionality.

---

## 3. Should-fix before launch

1. **Ranking-movement mail is described wrongly in the privacy policy.** `privacy.ts:136` lists "Marketing e-mails (for example ranking changes…)" under **separate consent**, but the code sends them as `delivery:"transactional"`, category `ranking`, with opt-out (`lib/email/template-catalog.ts:82–85`, `ranking-mail.ts`). Fix: move them to "Service e-mails" with the legal basis "performance of contract (information about the paid service); you can switch them off in settings", and remove "ranking changes" from the marketing row. If they ever contain promotion, Czech zák. 480/2004 Sb. §7 applies.
2. **The privacy policy does not mention the info@ listing notice or the daily operations alert.** The notice (`lib/email/listing-notice.ts`) sends a company name to `info@<domain>`. Add a row: "Notice to the company's own domain after automatic approval: company name, domain, date; legitimate interest (preventing impersonation); kept with the application." The ops alert contains only counts, so no change is needed unless it includes names.
3. **Indefinite retention.** "While the board exists and 3 years after" (`privacy.ts:132`) has no fixed end (GDPR Art. 5(1)(e), 13(2)(a)). Fix: "for 10 years after the payment the record relates to" (in line with accounting records), or a fixed period of your choice.
4. **Transfers and processors.** Confirm and name the actual safeguard for each provider (GDPR Art. 13(1)(f)): Resend, Cloudflare and Google are DPF-certified **[uncertain: Resend]**. Add Workers AI's region, and say whether AI output only *assists*, given that automatic approval exists (see B1). Stripe Payments Europe, Limited (Ireland) is the correct entity name.
5. **DSA (Regulation (EU) 2022/2065).** Publishing company-submitted profiles and logos to the public makes the site an online platform. As a micro enterprise it is exempt from Section 3 (Art. 19), but Articles 11–12, 14, 16, 17 and 18 still apply ([Art. 19 text](https://www.springlex.eu/en/packages/dsa/dsa-regulation/article-19/)). It needs:
   - a single point of contact for authorities and users (Arts 11–12), for example "DSA contact: office@origintrophy.com, languages: Czech, English";
   - a notice form that collects the reasons, the URL, the notifier's name and email, and a good-faith statement (Art. 16(2)), with acknowledgement of receipt;
   - a statement of reasons to the company whenever a profile is hidden or removed, or support is restricted (Art. 17), with the right to complain;
   - content-moderation rules in the terms, including any use of automated tools (Art. 14).

   Today `policies.ts:381` offers only "write to office@".
6. **"Trophy", "Founding", "world ranking".** The commercial disclosure (`policies.ts:210–216`) is good. However, under UCPD Annex I point 11a (inserted by Directive 2019/2161) and Art. 7(4a), paid placement must be disclosed **at the ranking itself**, and the main ranking parameters must be shown there too. Show "Sponsored ranking: order = confirmed paid support" on the board header, on each company page and on every **share card and badge**, which leave the site without the footer. Never use "award", "winner" or "world's best" for the sponsored board. "Founding Ten" is acceptable if the card says "Founding Ten – first 10 sponsors". Verify that the site and the 20 translations do not render "Trophy" next to a sponsored position without "Sponsored".
7. **Chargeback rule.** "support keeps counting until the dispute is decided" (`policies.ts:300`) is lawful and disclosed, but there is a risk of abuse during the dispute window. Consider freezing (not removing) the support while a dispute is open.
8. **Operator identification.** OZ §435 requires the website to show the trade-register entry. Add "registered in the Trade Register (živnostenský rejstřík)" and, once issued, the DIČ, to `policies.ts:230/304` and the CS equivalents.
9. **Participation terms say nothing about who the operator is** (`participation-terms.ts:20, 217`), even though accepting them creates a contractual relationship. Link the operator block.
10. **Liability cap** (pr176 line 37) uses "limited to the amount of the payment the claim relates to". This is acceptable in B2B within OZ §2898. Add "and harm to a natural person's life, health or other natural rights" to the carve-out to mirror §2898 exactly.

## 4. Nice-to-have

- Add a version and date to the payment terms page, and email the accepted version with the invoice (proves what was accepted; OZ §1824 analogy).
- Tie-break "internal identifier" (`policies.ts:221`): fine, but say it is "random and not influenced by payment".
- Give one place for complaints and refunds requests, with a 30-day answer (already in pr176 line 41). Mirror it in the refund policy.
- Add an "Accessibility" note and use an "office@" alias for DSA/privacy (`legal@` is planned in MASTER_PLAN).
- Before paid People support: full consumer stack (B3 option B), age verification, Czech Consumer Protection Act §14 (ADR via ČOI), and OSS.

---

## 5. VAT decision sheet

**Facts:** sole trader, non-payer, EUR sales of an electronically supplied service (Implementing Reg. 282/2011 Art. 7 and Annex I: "website supply… advertising space") to businesses worldwide, with Stripe invoices.

| Option | What it means | Consequences | Risk if launching now |
|---|---|---|---|
| **1. Stay a non-payer + register as an identified person** (recommended) | CZ B2B: no VAT. EU B2B: reverse charge (Art. 44, 196 VAT Directive; ZDPH §9(1)), VIES check, monthly recapitulative statement (§102). Non-EU B2B: outside Czech VAT. Self-assess Czech VAT on foreign purchases (Google, Cloudflare…) in monthly returns. | Low admin; prices stay net for everyone; ranking credit is equal. | Low, once registered. Without registration: fines and interest, and invoices with no DIČ. |
| **2. Voluntary VAT payer registration** | 21% Czech VAT on CZ B2B; EU and non-EU B2B as in option 1; VAT deduction on costs. | Monthly returns and control statements (kontrolní hlášení); higher Czech prices or lower margin. | Overkill at this turnover. |
| **3. Also sell to consumers** | B2C in the EU: CZ VAT only once a payer; above **EUR 10,000/yr** of EU cross-border B2C sales, VAT of the customer's country, via OSS (§10i, §110a+). | Requires payer status for OSS, gross pricing, and the consumer rules in B3. | High. Do not open B2C before the accountant decides. |

**Thresholds (2025 amendment):** payer from 1 January of the next year above **CZK 2,000,000** turnover in a calendar year; **immediately (from the next day) above CZK 2,536,500** ([portal.gov.cz](https://portal.gov.cz/en/informace/registering-for-vat-INF-204); [vatcalc, Czech 2025 changes](https://www.vatcalc.com/czech/czech-vat-2025-changes/); [Avalara](https://www.avalara.com/vatlive/en/country-guides/europe/czech-republic/czech-vat-registration.html)). Whether supplies with place of supply abroad (EU reverse charge, non-EU) now count towards turnover is **[uncertain]**. The VAT plan assumes they do not; the accountant must confirm.

**Invoices:** a Stripe *receipt* is not enough. A Stripe *invoice* can be, if it contains:
- the supplier's name, address, IČO and DIČ;
- the customer's name, address and VAT ID;
- a sequential number;
- the date of issue and the date of supply;
- a description and the net price;
- "reverse charge" (Art. 226 VAT Directive; ZDPH §29).

Refunds need a credit note linked to the original invoice. As an identified person, issuing for an EU reverse-charge service is subject to ZDPH §28 time limits (15 days after the month end) **[uncertain]**.

**Recommended path:** option 1. Register as an identified person **before** the first live payment. Enforce a VIES-valid VAT ID for EU buyers outside CZ, and a registration number for others (B3-A). Put the DIČ and per-country invoice footers in Stripe. Keep consumers and People payments closed until the accountant decides.

## 6. Questions for the Czech lawyer

1. Is the B2B-only gate (B3-A) enough to exclude consumer law, given that a sole trader can buy "for himself"?
2. Is "Trophy" in the brand plus a sponsored board compliant with UCPD Annex I point 11a, given the disclosures in §3.6? Is a trademark search needed?
3. Is keeping the payment after a removal for breach (B6) enforceable in standard B2B terms (§1753, §2048)?
4. Should the contract use one prevailing language (B5), and is a Czech translation of the payment terms mandatory for Czech companies?
5. Is the liability cap valid under §2898 as amended?
6. Is the site an online platform under the DSA, and is the proposed Art. 16 and Art. 17 flow sufficient for a micro enterprise?
7. Does automatic approval with an option of human review satisfy GDPR Art. 22 where applicants are sole traders?
8. Is the info@ listing notice lawful under legitimate interest without prior contact with that company?

## 7. Questions for the accountant

1. From which date am I an identified person (Google, Cloudflare, Stripe fees), and what must I file retroactively?
2. Do you confirm that the sponsored position is an electronically supplied service, with §9(1) reverse charge for EU B2B and no Czech VAT for non-EU B2B?
3. Since 2025, do EU and non-EU B2B sales count towards the CZK 2,000,000 threshold?
4. May I sell to an EU company without a valid VAT ID? If not, should checkout block it?
5. Is a Stripe invoice with my footer enough for income tax and for the recapitulative statement? Do I need my own number series? What is the issue deadline?
6. How do I record refunds and chargebacks (credit notes, the CNB exchange-rate date)?
7. Is a flat-rate tax (paušální daň) or tax records (daňová evidence) better with mostly foreign income?
8. When paid People support opens, what is the OSS and gross-pricing plan?

---

Sources: Act 89/2012 Sb. (zakonyprolidi.cz/cs/2012-89); Act 634/1992 Sb.; Act 235/2004 Sb. (zakonyprolidi.cz/cs/2004-235); Directive 2011/83/EU and 2019/2161 (eur-lex.europa.eu/eli/dir/2019/2161/oj); Directive 2005/29/EC; Regulation (EU) 2022/2065 (eur-lex.europa.eu/eli/reg/2022/2065/oj); GDPR (eur-lex.europa.eu/eli/reg/2016/679/oj); Directive 2006/112/EC; Implementing Reg. 282/2011; plus the links above. Section numbers come from the official texts named. Items not opened during this review are marked [uncertain].

/**
 * The published privacy policy, Czech (prevailing) and English.
 *
 * Built from the draft in docs/legal/ochrana-osobnich-udaju.md (PR #110) with
 * the operator's identity and the retention periods filled in by the founder's
 * decision of 2026-10-14. The founder chose to publish without a lawyer's
 * review; the page therefore states its effective date and nothing about legal
 * approval. Processors match the deployment: Cloudflare (Workers, D1 in the EU
 * jurisdiction), Resend, Stripe and Google Workspace. Cookies match the code:
 * ot_session, ot_csrf, ot-language and ot-world (plus the sound preference in
 * localStorage); no analytics or
 * advertising cookies exist, so no consent banner is needed.
 *
 * Rendered by components/legal-document.tsx, which understands the small
 * Markdown subset used here: headings, paragraphs, bold, lists and tables.
 */
export const PRIVACY_VERSION="2026-10-20";

export const OPERATOR={
  name:"Petr Košťál",
  id:"09724184",
  address:"Kněžská 28, 580 01 Šlapanov",
  email:"office@origintrophy.com",
} as const;

export const PRIVACY_CS=String.raw`
# Zásady ochrany osobních údajů

Účinné od 20. 10. 2026. Rozhodující je tato česká verze.

## 1. Správce osobních údajů

1.1. Správcem je **Petr Košťál**, fyzická osoba podnikající podle živnostenského zákona, IČO **09724184**, místo podnikání **Kněžská 28, 580 01 Šlapanov** (dále „my“). Kontakt pro záležitosti osobních údajů: **office@origintrophy.com**.

1.2. Pověřence pro ochranu osobních údajů jsme nejmenovali, protože nám tato povinnost nevzniká.

1.3. Tyto zásady vysvětlují, jaké údaje o vás zpracováváme, proč, na jakém právním základě, komu je předáváme a jaká máte práva. Řídíme se nařízením (EU) 2016/679 (GDPR) a zákonem č. 110/2019 Sb., o zpracování osobních údajů.

## 2. Jaké údaje zpracováváme a proč

| Účel | Údaje | Právní základ | Doba uchování |
|---|---|---|---|
| Účet a přihlášení, ověření e-mailu, zabezpečení | e-mail, otisk (hash) hesla, údaje o ověření, bezpečnostní záznamy (např. neúspěšná přihlášení) | plnění smlouvy; oprávněný zájem (zabezpečení) | po dobu trvání účtu a 14 dnů po jeho zrušení; účet s neověřeným e-mailem smažeme po 7 dnech; bezpečnostní záznamy nejvýše 90 dnů |
| Žádost firmy o zařazení a její posouzení | název a údaje o firmě, země, obor, oficiální web, jméno a funkce zástupce, ověření domény nebo pracovního e-mailu, schválené logo, verze přijatých podmínek | plnění smlouvy (kroky před jejím uzavřením); oprávněný zájem (ověření pravosti a ochrana před zneužitím) | schválená: po dobu zařazení a 1 rok po jeho skončení; zamítnutá nebo stažená: 6 měsíců od rozhodnutí, poté jen doména, IČO, datum a důvod zamítnutí nejvýše 1 rok (ochrana před opakovaným zneužitím); text webu firmy neukládáme, jen výsledky kontrol spolu s přihláškou; doklad o přijetí podmínek, prohlášení zástupce, výsledek ověření a rozhodnutí o odebrání firmy 3 roky od poslední platby nebo od rozhodnutí (obrana právních nároků) |
| Platby | částka, datum, stav platby, identifikátory od Stripe, cenová úroveň, vrácení a spory, fakturační údaje; **číslo karty neukládáme, zpracovává je Stripe** | plnění smlouvy; právní povinnost (účetnictví, daně) | faktury, záznamy o platbách, vráceních a sporech 10 let od konce kalendářního roku, v němž byla platba přijata (vyžaduje zákon o DPH); ostatní platební údaje 1 rok od poslední platby |
| Pořadí a auditní stopa | podpora, přepočty pořadí, rozhodnutí operátorů | oprávněný zájem (transparentnost, ochrana před podvodem); právní povinnost | záznamy týkající se plateb stejně jako platby (10 let); ostatní záznamy 1 rok od chvíle, kdy firma žebříček opustí nebo žebříček skončí |
| Zákaznická podpora a vrácení peněz | obsah zpráv, e-mail, údaje k žádosti | plnění smlouvy; oprávněný zájem | 1 rok po vyřízení; pokud se zpráva týká uplatněného nároku, do jeho vyřešení nebo promlčení |
| Servisní e-maily (ověření, platby, bezpečnost, stav žádosti) | e-mail, obsah zprávy, stav doručení | plnění smlouvy; oprávněný zájem | spolu s účtem; záznamy o doručení nejvýše 90 dnů |
| Čekací listina | e-mail, zda jste firma, nebo jednotlivec, nepovinný název firmy, jazyk, čas a znění souhlasu | **souhlas** | do odvolání souhlasu, nejdéle 1 rok od jeho udělení; záznam o odhlášení po dobu nutnou k jeho prokázání |
| Marketingové e-maily (např. upozornění na změnu pořadí, novinky) | e-mail, nastavení, čas a znění souhlasu, stav doručení | **samostatný souhlas** | do odvolání souhlasu |
| Země návštěvníka pro zobrazení na úvodní straně | zemi odvodí Cloudflare z IP adresy a použije se jen k sestavení odpovědi; **neukládáme ji** | oprávněný zájem | neuchovává se |
| Provoz a bezpečnost webu | IP adresa, údaje o zařízení a prohlížeči, technické záznamy | oprávněný zájem | nejvýše 30 dnů |

2.2. Marketingový souhlas je **oddělený** od účtu i od servisních zpráv a není podmínkou využívání služby. Servisní, bezpečnostní a platební zprávy jsou nutné pro provoz a odhlášením z marketingu se nevypínají.

2.3. Veřejně se zobrazují údaje o firmě nebo veřejné jméno jednotlivce podle pravidel žebříčku (název, schválené logo, země, obor, sponzorované pořadí a podpora). Přihlašovací ani platební údaje veřejně nezobrazujeme. U jednotlivců se nikdy nezobrazuje skutečná totožnost, jen zvolené veřejné jméno.

2.4. Do formulářů prosím nevkládejte zvláštní kategorie údajů (např. o zdraví) ani údaje, které nejsou potřeba.

## 3. Komu údaje předáváme

Údaje svěřujeme jen poskytovatelům, které potřebujeme k provozu, na základě smluv o zpracování.

| Příjemce | Role | K čemu |
|---|---|---|
| **Cloudflare, Inc.** | zpracovatel | hosting aplikace a databáze (databáze v jurisdikci EU), ochrana a doručování webu, DNS, odvození země z IP adresy, posouzení přihlášek firem umělou inteligencí (Workers AI: údaje o firmě a text jejího webu, ne e-mail žadatele) |
| **Resend, Inc.** | zpracovatel | odesílání servisních e-mailů a e-mailů čekací listiny |
| **Stripe** (Stripe Payments Europe, Ltd.) | zpracovatel a pro vlastní povinnosti (prevence podvodů, regulace) samostatný správce | zpracování plateb, vrácení peněz, spory |
| **Google Ireland Ltd.** (Google Workspace) | zpracovatel | provozní e-mailová schránka a korespondence s podporou |
| Účetní a daňový poradce | zpracovatel nebo samostatný správce | účetnictví a daně |
| Orgány veřejné moci | příjemce | pokud to vyžaduje zákon |

Osobní údaje neprodáváme.

3.2. **Předání mimo EU/EHP:** někteří poskytovatelé (Cloudflare, Resend, Stripe, Google) mohou údaje zpracovávat i ve Spojených státech. Spoléháme na rozhodnutí Evropské komise o odpovídající ochraně (EU–US Data Privacy Framework) u certifikovaných poskytovatelů, jinak na standardní smluvní doložky.

3.3. **Zdroje a veřejné služby při kontrole přihlášky:** porovnáváme údaje s registrem ARES (Ministerstvo financí ČR) podle IČO, stáří domény ověřujeme přes službu RDAP (rdap.org), starší kopii webu přes Internet Archive (archive.org) a čteme veřejný web firmy. Těmto službám předáváme jen IČO nebo doménu, ne údaje žadatele. Formuláře chrání Cloudflare Turnstile (zpracovává IP adresu a údaje o prohlížeči). Pokud se přihlásíte přes Google nebo Apple, dostaneme od nich e-mail a identifikátor účtu; Google a Apple jsou při tom samostatnými správci.

## 4. Doba uchování

4.1. Údaje uchováváme jen po dobu uvedenou v tabulce výše. Poté je vymažeme nebo anonymizujeme.

4.2. **Zrušení účtu nevymaže záznamy, které musíme uchovat ze zákona nebo k obraně právních nároků**, například účetní a daňové doklady, záznamy o platbách, vrácení a sporech nebo auditní stopu pořadí. Takové údaje uchováváme omezeně, jen k tomuto účelu.

4.3. Souhlasy a jejich odvolání uchováváme tak dlouho, jak je potřeba k prokázání, že jste souhlas udělili nebo odvolali.

## 5. Vaše práva

Máte právo na **přístup** k údajům, na **opravu**, na **výmaz** (s výjimkou údajů, které musíme uchovat), na **omezení** zpracování, na **přenositelnost** údajů poskytnutých na základě smlouvy nebo souhlasu, **vznést námitku** proti zpracování z oprávněného zájmu a proti přímému marketingu a **odvolat souhlas** kdykoli (odvolání nemá vliv na zákonnost zpracování před ním). Žádosti posílejte na **office@origintrophy.com**. Odpovíme zpravidla do jednoho měsíce a můžeme vás požádat o ověření totožnosti.

5.2. Z marketingových e-mailů i z čekací listiny se odhlásíte odkazem v každé zprávě. Odhlášení je zdarma a nemá vliv na servisní zprávy.

5.3. Máte právo podat **stížnost u dozorového úřadu**: Úřad pro ochranu osobních údajů, Pplk. Sochora 27, 170 00 Praha 7, www.uoou.gov.cz.

5.4. Přihlášku firmy mohou automatické kontroly (včetně posouzení webu umělou inteligencí) samy jen schválit. Zamítnutí nebo vrácení k opravě vždy rozhoduje člověk. Proti každému výsledku se můžete ozvat na office@origintrophy.com a požádat o posouzení člověkem. Rozhodování výhradně automatizované s právními nebo obdobně významnými účinky nepoužíváme. Pořadí se počítá podle zveřejněného pravidla z potvrzených plateb, ne z hodnocení vaší osoby.

## 6. Zabezpečení

Údaje chráníme technickými a organizačními opatřeními: šifrovaný přenos, otisky hesel místo hesel, omezený přístup operátorů, ověřené zprávy od poskytovatelů plateb a e-mailu, auditní záznamy a tajné klíče oddělené od kódu. O porušení zabezpečení, které by vás ohrožovalo, vás budeme informovat podle zákona.

## 7. Cookies

Používáme jen nezbytné cookies: přihlášení (ot_session), ochranu formulářů (ot_csrf) a zapamatování zvoleného jazyka (ot-language) a toho, zda jste firma, nebo jednotlivec (ot-world). Prohlížeč si v místním úložišti pamatuje také to, zda jste zapnuli zvuky rozhraní. Analytické ani reklamní cookies nepoužíváme. Pokud bychom je někdy zavedli, požádáme předem o váš souhlas.

## 8. Věk

Služba je určena firmám a dospělým. Účet jednotlivce si může založit jen osoba starší 18 let a údaje mladších osob vědomě nezpracováváme.

## 9. Změny zásad

O podstatné změně vás předem informujeme na webu nebo e-mailem. Aktuální znění je vždy zveřejněno zde s datem účinnosti.
`;

export const PRIVACY_EN=String.raw`
# Privacy Policy

Effective 20 October 2026. This is a translation; the Czech version prevails.

## 1. Controller

1.1. The controller is **Petr Košťál**, a sole trader registered under the Czech Trade Licensing Act, company ID (IČO) **09724184**, place of business **Kněžská 28, 580 01 Šlapanov, Czech Republic** ("we"). Contact for personal data matters: **office@origintrophy.com**.

1.2. We have not appointed a data protection officer, as we are not required to.

1.3. This policy explains what data we process about you, why, on what legal basis, to whom we disclose it and what rights you have. We follow Regulation (EU) 2016/679 (GDPR) and Czech Act No. 110/2019 Coll. on personal data processing.

## 2. What data we process and why

| Purpose | Data | Legal basis | Retention |
|---|---|---|---|
| Account and sign-in, e-mail verification, security | e-mail, password hash, verification data, security logs (for example failed sign-ins) | performance of contract; legitimate interest (security) | for the life of the account and 14 days after it is closed; an account with an unverified e-mail is deleted after 7 days; security logs at most 90 days |
| Company application and review | company name and details, country, sector, official website, representative's name and role, domain or work-email verification, approved logo, version of accepted terms | performance of contract (pre-contractual steps); legitimate interest (verifying authenticity, preventing abuse) | approved: during the listing and 1 year after it ends; rejected or withdrawn: 6 months from the decision, then only the domain, company ID, date and reason for rejection for at most 1 year (preventing repeated abuse); we do not store the company's website text, only the check results with the application; the record of accepted terms, the representative's statement, the verification result and any removal decision 3 years from the last payment or the decision (defence of legal claims) |
| Payments | amount, date, payment status, Stripe identifiers, price tier, refunds and disputes, billing details; **we do not store card numbers, Stripe processes them** | performance of contract; legal obligation (accounting, tax) | invoices and records of payments, refunds and disputes 10 years from the end of the calendar year in which the payment was received (required by Czech VAT law); other payment data 1 year from the last payment |
| Ranking and audit trail | support, ranking recalculations, operator decisions | legitimate interest (transparency, fraud prevention); legal obligation | records relating to payments as long as payments (10 years); other records 1 year from when the company leaves the board or the board ends |
| Support and refunds | message content, e-mail, request details | performance of contract; legitimate interest | 1 year after resolution; where a message concerns a raised claim, until it is settled or time-barred |
| Service e-mails (verification, payments, security, application status) | e-mail, message content, delivery status | performance of contract; legitimate interest | with the account; delivery records at most 90 days |
| Waitlist | e-mail, whether you are a company or an individual, optional company name, language, time and wording of consent | **consent** | until consent is withdrawn, at most 1 year from when it was given; a record of unsubscribing as long as needed to evidence it |
| Marketing e-mails (for example ranking changes, news) | e-mail, preferences, time and wording of consent, delivery status | **separate consent** | until consent is withdrawn |
| Visitor country shown on the home page | Cloudflare derives the country from the IP address and it is used only to build the response; **we do not store it** | legitimate interest | not retained |
| Site operation and security | IP address, device and browser data, technical logs | legitimate interest | at most 30 days |

2.2. Marketing consent is **separate** from the account and from service messages and is not a condition of using the service. Service, security and payment messages are needed to operate and are not switched off by unsubscribing from marketing.

2.3. Company details, or an individual's public name, are shown publicly under the board rules (name, approved logo, country, sector, sponsored position and support). Sign-in and payment details are never shown publicly. For individuals, the real identity is never shown, only the chosen public name.

2.4. Please do not enter special categories of data (for example about health) or data that is not needed into forms.

## 3. Who receives data

We share data only with providers we need to operate, under data processing agreements.

| Recipient | Role | Purpose |
|---|---|---|
| **Cloudflare, Inc.** | processor | hosting the application and database (database in the EU jurisdiction), website protection and delivery, DNS, deriving the country from the IP address, AI-assisted assessment of company applications (Workers AI: company details and website text, not the applicant's e-mail) |
| **Resend, Inc.** | processor | sending service and waitlist e-mails |
| **Stripe** (Stripe Payments Europe, Ltd.) | processor, and independent controller for its own obligations (fraud prevention, regulation) | payment processing, refunds, disputes |
| **Google Ireland Ltd.** (Google Workspace) | processor | operational mailbox and support correspondence |
| Accountant and tax adviser | processor or independent controller | accounting and tax |
| Public authorities | recipient | where required by law |

We do not sell personal data.

3.2. **Transfers outside the EU/EEA:** some providers (Cloudflare, Resend, Stripe, Google) may process data in the United States. We rely on the European Commission's adequacy decision (EU–US Data Privacy Framework) for certified providers, and otherwise on standard contractual clauses.

3.3. **Sources and public services used in application checks:** we compare details with the Czech ARES register (Ministry of Finance) by company ID, check domain age through RDAP (rdap.org), an older copy of the website through the Internet Archive (archive.org), and read the company's public website. These services receive only the company ID or domain, not the applicant's details. Forms are protected by Cloudflare Turnstile (processes IP address and browser data). If you sign in with Google or Apple, we receive your e-mail and account identifier from them; Google and Apple act as independent controllers.

## 4. Retention

4.1. We keep data only for the periods in the table above. Then we delete or anonymise it.

4.2. **Closing an account does not delete records we must keep by law or to defend legal claims**, for example accounting and tax records, records of payments, refunds and disputes, or the ranking audit trail. Such data is kept in restricted form, for that purpose only.

4.3. We keep consents and their withdrawal as long as needed to show that you gave or withdrew consent.

## 5. Your rights

You have the right to **access** your data, to **rectification**, to **erasure** (except data we must keep), to **restriction** of processing, to **portability** of data provided under a contract or consent, to **object** to processing based on legitimate interest and to direct marketing, and to **withdraw consent** at any time (withdrawal does not affect processing before it). Send requests to **office@origintrophy.com**. We normally reply within one month and may ask you to verify your identity.

5.2. You can unsubscribe from marketing e-mails and from the waitlist through the link in each message. Unsubscribing is free and does not affect service messages.

5.3. You have the right to **lodge a complaint with a supervisory authority**: in the Czech Republic, the Office for Personal Data Protection (Úřad pro ochranu osobních údajů), Pplk. Sochora 27, 170 00 Prague 7, www.uoou.gov.cz, or the authority where you live.

5.4. Automatic checks (including an AI assessment of the website) can on their own only approve a company application. A rejection or a request for changes is always decided by a person. You can contest any outcome at office@origintrophy.com and ask for a human review. We make no decisions based solely on automated processing with legal or similarly significant effects. The ranking is calculated by the published rule from confirmed payments, not from an assessment of you.

## 6. Security

We protect data with technical and organisational measures: encrypted transport, password hashes instead of passwords, restricted operator access, verified messages from payment and e-mail providers, audit records and secret keys kept apart from the code. We will inform you of a security breach that puts you at risk as the law requires.

## 7. Cookies

We use only essential cookies: sign-in (ot_session), form protection (ot_csrf) and remembering your chosen language (ot-language) and whether you are a company or an individual (ot-world). Your browser also keeps, in local storage, whether you turned interface sounds on. We use no analytics or advertising cookies. If we ever introduce them, we will ask for your consent first.

## 8. Age

The service is for companies and adults. Only a person over 18 may create an individual account, and we do not knowingly process data of younger people.

## 9. Changes

We will tell you about a material change in advance on the website or by e-mail. The current version is always published here with its effective date.
`;

# Zásady ochrany osobních údajů Origin Trophy / Privacy Policy

> **NÁVRH – neprošlo právní kontrolou. Nepoužívat jako závazný text bez revize.**
>
> **DRAFT – not legally reviewed. Do not use as a binding text without review.**

Verze návrhu / draft version: 0.1 (2026-10-05). Stav / status: interní podklad pro zakladatele, nezveřejňovat / internal founder material, do not publish.

Rozhodující je česká verze (část A); anglická (část B) je pomocný překlad. / The Czech version (part A) is intended to prevail; the English version (part B) is a convenience translation.

Hranaté závorky `[...]` jsou zástupné údaje k doplnění provozovatelem. Seznam zpracovatelů a lhůt odráží záměr v době psaní návrhu a musí být před zveřejněním porovnán se skutečným nasazením. / Square brackets `[...]` are placeholders for the operator. The lists of processors and periods reflect intent at the time of drafting and must be checked against the actual deployment before publication.

---

# ČÁST A – ČESKY

## 1. Správce osobních údajů

1.1. Správcem je **[OBCHODNÍ FIRMA / JMÉNO PODNIKATELE]**, IČO **[IČO]**, se sídlem **[ADRESA]** (dále „my“). Kontakt pro záležitosti osobních údajů: **[E-MAIL PRO OCHRANU OSOBNÍCH ÚDAJŮ]**.

1.2. **[Pověřenec pro ochranu osobních údajů: NEJMENOVÁN / JMÉNO A KONTAKT – K OVĚŘENÍ, zda je povinný.]**

1.3. Tyto zásady vysvětlují, jaké údaje o vás zpracováváme, proč, na jakém právním základě, komu je předáváme a jaká máte práva. Řídíme se nařízením (EU) 2016/679 (GDPR) a českým zákonem o zpracování osobních údajů.

## 2. Jaké údaje zpracováváme a proč

| Účel | Údaje | Právní základ | Doba uchování (návrh) |
|---|---|---|---|
| Účet a přihlášení, ověření e-mailu, zabezpečení | e-mail, hash hesla, údaje o ověření, bezpečnostní záznamy (např. neúspěšná přihlášení) | plnění smlouvy; oprávněný zájem (zabezpečení) | po dobu trvání účtu, poté **[X]**; bezpečnostní záznamy **[X]** |
| Žádost firmy o zařazení a její posouzení | název a údaje o firmě, země, obor, oficiální web, jméno a funkce zástupce, ověření domény nebo pracovního e-mailu, schválené logo, verze přijatých podmínek | plnění smlouvy (kroky před uzavřením smlouvy); oprávněný zájem (ověření pravosti a ochrana před zneužitím) | po dobu zařazení a **[X]** po jeho ukončení |
| Platby | částka, datum, stav platby, identifikátory od Stripe, cenová úroveň, vrácení a spory, fakturační údaje; **číslo karty neukládáme, zpracovává je Stripe** | plnění smlouvy; právní povinnost (účetnictví, daně) | doklady po dobu stanovenou zákonem **[K OVĚŘENÍ, typicky 5–10 let]** |
| Pořadí a auditní stopa | podpora, přepočty pořadí, rozhodnutí operátorů | oprávněný zájem (transparentnost, ochrana před podvodem); právní povinnost | po dobu nutnou k doložení **[X]** |
| Zákaznická podpora a vrácení peněz | obsah zpráv, e-mail, údaje k žádosti | plnění smlouvy; oprávněný zájem | **[X]** po vyřízení |
| Servisní e-maily (ověření, platby, bezpečnost, změny stavu žádosti) | e-mail, obsah zprávy, stav doručení | plnění smlouvy; oprávněný zájem | spolu s účtem a **[X]** |
| Čekací listina / předregistrace | e-mail, čas a verze souhlasu | **souhlas** | do odvolání souhlasu, nejdéle **[X]** |
| Marketingové e-maily, např. upozornění „předstihli vás v pořadí“, novinky | e-mail, nastavení preferencí, čas a verze souhlasu, stav doručení | **samostatný souhlas** (u zákazníků případně oprávněný zájem při dodržení pravidel pro obchodní sdělení – **K OVĚŘENÍ**) | do odvolání souhlasu |
| Země návštěvníka pro zobrazení na úvodní straně | zemi odvodí Cloudflare z IP adresy a použije se pouze k odpovědi; **neukládáme ji** | oprávněný zájem | neuchovává se **[K OVĚŘENÍ s aktuálním nasazením]** |
| Provoz a bezpečnost webu | IP adresa, údaje o zařízení a prohlížeči, technické záznamy | oprávněný zájem | **[X]** dnů |
| Analytika a cookies | **[DOPLNIT, pokud se použijí; neesenciální cookies vyžadují souhlas]** | souhlas | podle nastavení |

2.2. Marketingový souhlas je **oddělený** od účtu a od servisních zpráv. Souhlas není podmínkou využívání Služby. Servisní, bezpečnostní a platební zprávy jsou nutné pro provoz a odhlášením z marketingu se nevypínají.

2.3. Veřejně se zobrazují údaje o firmě (název, schválené logo, země, obor, sponzorované pořadí a podpora podle pravidel Tabule). Veřejně nezobrazujeme vaše přihlašovací údaje ani platební údaje. Pokud název firmy tvoří jméno fyzické osoby, jde o osobní údaj.

2.4. Neuvádějte do formulářů zvláštní kategorie údajů ani údaje, které nejsou potřeba.

## 3. Komu údaje předáváme (zpracovatelé a příjemci)

Údaje svěřujeme jen poskytovatelům, které potřebujeme k provozu, na základě smluv o zpracování. Seznam je návrhem a musí být před zveřejněním ověřen. **[K OVĚŘENÍ]**

| Příjemce | Role | K čemu |
|---|---|---|
| **Stripe** (Stripe Payments Europe, Ltd. / Stripe, Inc.) | zpracovatel a také samostatný správce pro vlastní povinnosti (prevence podvodů, regulace) | zpracování plateb, vrácení, spory |
| **Cloudflare, Inc.** | zpracovatel | ochrana a doručování webu, DNS, odvození země z IP adresy |
| **Poskytovatel e-mailu: [RESEND / JINÝ – K OVĚŘENÍ]** | zpracovatel | odesílání servisních a (se souhlasem) marketingových e-mailů |
| **Google Workspace** (provozní schránky) | zpracovatel | příjem a odesílání korespondence s podporou |
| **Poskytovatel hostingu a databáze: [DOPLNIT]** | zpracovatel | provoz aplikace a ukládání dat |
| **Účetní, daňový a právní poradce: [DOPLNIT]** | zpracovatel nebo samostatný správce | účetnictví, daně, právní ochrana |
| Orgány veřejné moci | příjemce | pokud to vyžaduje zákon |

Neprodáváme osobní údaje.

3.2. **Předání mimo EU/EHP:** někteří poskytovatelé (např. Stripe, Cloudflare, Google) mohou údaje zpracovávat i ve Spojených státech nebo jinde. Spoléháme na rozhodnutí o odpovídající ochraně (např. EU–US Data Privacy Framework, jsou-li poskytovatelé certifikováni) nebo na standardní smluvní doložky. **[K OVĚŘENÍ pro každého poskytovatele.]**

## 4. Doba uchování

4.1. Údaje uchováváme jen po dobu nutnou pro uvedený účel (viz tabulka výše). Poté je vymažeme nebo anonymizujeme.

4.2. **Mazání účtu nevymaže záznamy, které musíme uchovat ze zákona nebo pro obranu právních nároků**, například účetní a daňové doklady, záznamy o platbách, vracení a sporech nebo auditní stopu pořadí. Takové údaje uchováváme omezeně, jen k tomuto účelu.

4.3. Souhlasy (a jejich odvolání) uchováváme tak dlouho, jak je třeba k prokázání, že jste souhlas dali nebo odvolali.

## 5. Vaše práva

Máte právo: na **přístup** k údajům; na **opravu**; na **výmaz** (s výjimkou údajů, které musíme uchovat); na **omezení** zpracování; na **přenositelnost** údajů poskytnutých na základě smlouvy nebo souhlasu; **vznést námitku** proti zpracování z oprávněného zájmu a proti přímému marketingu; **odvolat souhlas** kdykoli (odvolání nemá vliv na zákonnost zpracování před odvoláním). Uplatnění práv pošlete na **[E-MAIL PRO OCHRANU OSOBNÍCH ÚDAJŮ]**; odpovíme zpravidla do jednoho měsíce. Můžeme požádat o ověření totožnosti.

5.2. Marketingových e-mailů se odhlásíte odkazem v každé zprávě nebo v nastavení účtu. Odhlášení je zdarma a nemá vliv na servisní zprávy.

5.3. Máte právo podat **stížnost u dozorového úřadu**. V České republice jde o Úřad pro ochranu osobních údajů, Pplk. Sochora 27, 170 00 Praha 7, www.uoou.gov.cz. **[K OVĚŘENÍ aktuální kontakt.]**

5.4. Nepoužíváme rozhodování založené výhradně na automatizovaném zpracování s právními nebo obdobně významnými účinky. Pořadí se počítá podle uvedeného pravidla z potvrzených plateb, a nikoli z hodnocení vaší osoby. **[K OVĚŘENÍ s aktuálním nasazením, včetně případných automatických kontrol proti podvodům.]**

## 6. Zabezpečení

Chráníme údaje technickými a organizačními opatřeními (šifrovaný přenos, omezený přístup operátorů, ověřené webhooky poskytovatelů, auditní záznamy, oddělení tajných klíčů od kódu). Žádný systém není dokonale bezpečný; o porušení zabezpečení, které by vás ohrozilo, budeme informovat podle zákona.

## 7. Cookies a analytika

Používáme **[pouze nezbytné cookies a úložiště pro přihlášení a zabezpečení / DOPLNIT]**. Pokud nasadíme analytiku nebo marketingové cookies, požádáme o váš předchozí souhlas a seznam uvedeme zde. **[K OVĚŘENÍ podle skutečného nasazení.]**

## 8. Děti

Služba je určena firmám a dospělým zástupcům. Vědomě nezpracováváme údaje osob mladších **[16 / věkový limit – K OVĚŘENÍ]** let.

## 9. Změny zásad

Při podstatné změně vás předem informujeme na webu nebo e-mailem. Aktuální verze je vždy zveřejněna s datem účinnosti **[DATUM]**.

## Body k ověření

1. **Správce a zpracovatelé:** přesná identita správce, zda je potřeba pověřenec, uzavřené smlouvy o zpracování se všemi zpracovateli a jejich skutečný seznam.
2. **Právní základy:** zejména u marketingu (souhlas vs. oprávněný zájem u zákazníků, pravidla pro obchodní sdělení v ČR) a u čekací listiny; doložitelnost a evidence souhlasů.
3. **Předávání mimo EU/EHP:** Stripe, Cloudflare, Google a poskytovatel e-mailu; DPF nebo standardní smluvní doložky.
4. **Doby uchování:** účetní a daňové lhůty v ČR (účetnictví, DPH), lhůty pro bezpečnostní a e-mailové záznamy, promlčecí lhůty pro obranu nároků.
5. **DPH / OSS a fakturace:** jaké údaje o plátci musí fakturace obsahovat a jak dlouho se uchovávají.
6. **Právo odstoupit a spotřebitelé:** jaké údaje se evidují o výslovném souhlasu spotřebitele s okamžitým plněním a ztrátě práva na odstoupení.
7. **Firma vs. fyzická osoba:** zda jde o údaje fyzických osob (podnikatelé, zástupci) a v jaké míře; jména zástupců.
8. **Jurisdikce a stížnosti:** příslušný dozorový úřad, zástupce v EU, pokud je Provozovatel mimo EU.
9. **Limity odpovědnosti a incidenty:** postup hlášení porušení zabezpečení (72 hodin dozorovému úřadu) a odpovědnost vůči zpracovatelům.
10. **Cookies a analytika:** přesný seznam, souhlasový banner, požadavky zákona o elektronických komunikacích.
11. **Odvození země z IP (Cloudflare):** zda se skutečně nikde neukládá a zda to platí i v logu.
12. **Levná kontrola:** certifikovaná šablona **APEK** jako vodítko pro strukturu a povinné informace, než bude k dispozici právník nebo pověřenec.

---

# PART B – ENGLISH

## 1. Controller

1.1. The controller is **[COMPANY NAME / SOLE TRADER NAME]**, company ID (IČO) **[IČO]**, registered office **[ADDRESS]** ("we"). Contact for personal data matters: **[DATA PROTECTION E-MAIL]**.

1.2. **[Data protection officer: NOT APPOINTED / NAME AND CONTACT – TO VERIFY whether mandatory.]**

1.3. This policy explains what data we process about you, why, on what legal basis, to whom we disclose it and what rights you have. We follow Regulation (EU) 2016/679 (GDPR) and the Czech personal data processing act.

## 2. What data we process and why

| Purpose | Data | Legal basis | Retention (proposal) |
|---|---|---|---|
| Account and sign-in, e-mail verification, security | e-mail, password hash, verification data, security logs (for example failed sign-ins) | performance of contract; legitimate interest (security) | for the life of the account, then **[X]**; security logs **[X]** |
| Company application and review | company name and details, country, sector, official website, representative name and role, domain or work-email verification, approved logo, version of accepted terms | performance of contract (pre-contractual steps); legitimate interest (verifying authenticity, preventing abuse) | during the listing and **[X]** after it ends |
| Payments | amount, date, payment status, Stripe identifiers, price tier, refunds and disputes, billing details; **we do not store card numbers, Stripe processes them** | performance of contract; legal obligation (accounting, tax) | documents for the statutory period **[TO VERIFY, typically 5–10 years]** |
| Ranking and audit trail | support, ranking recalculations, operator decisions | legitimate interest (transparency, fraud prevention); legal obligation | as long as needed to evidence **[X]** |
| Support and refunds | message content, e-mail, request details | performance of contract; legitimate interest | **[X]** after resolution |
| Service e-mails (verification, payments, security, application status) | e-mail, message content, delivery status | performance of contract; legitimate interest | with the account plus **[X]** |
| Waitlist / pre-registration | e-mail, time and version of consent | **consent** | until consent is withdrawn, at most **[X]** |
| Marketing e-mails, for example the "you were outbid" notice, news | e-mail, preference settings, time and version of consent, delivery status | **separate consent** (for customers possibly legitimate interest subject to the rules on commercial communications – **TO VERIFY**) | until consent is withdrawn |
| Visitor country shown on the home page | the country is derived by Cloudflare from the IP address and used only to build the response; **we do not store it** | legitimate interest | not retained **[TO VERIFY against current deployment]** |
| Site operation and security | IP address, device and browser data, technical logs | legitimate interest | **[X]** days |
| Analytics and cookies | **[COMPLETE if used; non-essential cookies require consent]** | consent | per settings |

2.2. Marketing consent is **separate** from the account and from service messages. Consent is not a condition for using the Service. Service, security and payment messages are necessary for operation and are not switched off by unsubscribing from marketing.

2.3. Company details (name, approved logo, country, sector, sponsored position and support under the Board rules) are shown publicly. We do not publicly show your sign-in or payment details. If a company name consists of an individual's name, it is personal data.

2.4. Do not enter special categories of data or data that is not needed into forms.

## 3. Who receives data (processors and recipients)

We share data only with providers we need to operate, under data processing agreements. The list is a proposal and must be verified before publication. **[TO VERIFY]**

| Recipient | Role | Purpose |
|---|---|---|
| **Stripe** (Stripe Payments Europe, Ltd. / Stripe, Inc.) | processor, and independent controller for its own obligations (fraud prevention, regulation) | payment processing, refunds, disputes |
| **Cloudflare, Inc.** | processor | website protection and delivery, DNS, deriving country from the IP address |
| **E-mail provider: [RESEND / OTHER – TO VERIFY]** | processor | sending service and (with consent) marketing e-mails |
| **Google Workspace** (operational mailboxes) | processor | receiving and sending support correspondence |
| **Hosting and database provider: [TO BE ADDED]** | processor | running the application and storing data |
| **Accountant, tax and legal adviser: [TO BE ADDED]** | processor or independent controller | accounting, tax, legal protection |
| Public authorities | recipient | where required by law |

We do not sell personal data.

3.2. **Transfers outside the EU/EEA:** some providers (for example Stripe, Cloudflare, Google) may process data in the United States or elsewhere. We rely on adequacy decisions (for example the EU–US Data Privacy Framework where providers are certified) or on standard contractual clauses. **[TO VERIFY for each provider.]**

## 4. Retention

4.1. We keep data only as long as needed for the stated purpose (see table above). Then we delete or anonymise it.

4.2. **Deleting an account does not delete records we must keep by law or to defend legal claims**, for example accounting and tax documents, records of payments, refunds and disputes, or the ranking audit trail. Such data is kept in restricted form, for that purpose only.

4.3. We keep consents (and their withdrawal) as long as needed to show that you gave or withdrew consent.

## 5. Your rights

You have the right to: **access** your data; **rectification**; **erasure** (except data we must keep); **restriction** of processing; **portability** of data provided under a contract or consent; **object** to processing based on legitimate interest and to direct marketing; **withdraw consent** at any time (withdrawal does not affect the lawfulness of processing before withdrawal). Send requests to **[DATA PROTECTION E-MAIL]**; we normally reply within one month. We may ask you to verify your identity.

5.2. You can unsubscribe from marketing e-mails via the link in each message or in your account settings. Unsubscribing is free and does not affect service messages.

5.3. You have the right to **lodge a complaint with a supervisory authority**. In the Czech Republic this is the Office for Personal Data Protection (Úřad pro ochranu osobních údajů), Pplk. Sochora 27, 170 00 Praha 7, www.uoou.gov.cz. **[TO VERIFY current contact.]**

5.4. We do not use decisions based solely on automated processing with legal or similarly significant effects. Ranking is computed under the stated rule from confirmed payments and not from an assessment of you as a person. **[TO VERIFY against the current deployment, including any automated fraud checks.]**

## 6. Security

We protect data through technical and organisational measures (encrypted transmission, restricted operator access, verified provider webhooks, audit logs, keeping secret keys out of code). No system is perfectly secure; we will notify you of a breach that puts you at risk as required by law.

## 7. Cookies and analytics

We use **[only essential cookies and storage for sign-in and security / TO BE COMPLETED]**. If we deploy analytics or marketing cookies we will ask for your prior consent and list them here. **[TO VERIFY against the actual deployment.]**

## 8. Children

The Service is meant for businesses and adult representatives. We do not knowingly process data of persons under **[16 / age limit – TO VERIFY]**.

## 9. Changes to this policy

On a material change we inform you in advance on the website or by e-mail. The current version is always published with its effective date **[DATE]**.

## Points to verify

1. **Controller and processors:** exact identity of the controller, whether a DPO is needed, data processing agreements with all processors and the real list of them.
2. **Legal bases:** especially for marketing (consent vs. legitimate interest for customers, Czech rules on commercial communications) and the waitlist; provability and records of consent.
3. **Transfers outside the EU/EEA:** Stripe, Cloudflare, Google and the e-mail provider; DPF or standard contractual clauses.
4. **Retention periods:** Czech accounting and tax periods (accounting, VAT), periods for security and e-mail logs, limitation periods for defending claims.
5. **VAT / OSS and invoicing:** what payer data invoicing must contain and how long it is kept.
6. **Withdrawal right and consumers:** what is recorded about a consumer's express consent to immediate performance and loss of the withdrawal right.
7. **Company vs. individual:** whether data of individuals (sole traders, representatives) is involved and to what extent; representatives' names.
8. **Jurisdiction and complaints:** competent supervisory authority, EU representative if the Operator is outside the EU.
9. **Liability and incidents:** breach notification procedure (72 hours to the supervisory authority) and liability towards processors.
10. **Cookies and analytics:** exact list, consent banner, requirements of the electronic communications act.
11. **Country derivation from IP (Cloudflare):** that it is really stored nowhere, including in logs.
12. **Low-cost check:** the **APEK** certified template as a benchmark for structure and mandatory information until a lawyer or DPO is available.

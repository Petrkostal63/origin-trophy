# DPH, daně a fakturace — Origin Trophy

Stav: podklad pro účetní, **nepotvrzeno účetní**. Platí k 25. 10. 2026 a pro
provozovatele Petr Košťál, OSVČ, IČO 09724184, neplátce DPH v ČR. Úkol P0.14
„Confirm VAT/tax/invoicing/refund handling" zůstává otevřený, dokud to účetní
nepotvrdí.

Zdroje (oficiální znění):
- zákon č. 235/2004 Sb., o DPH — https://www.zakonyprolidi.cz/cs/2004-235
  (§6 registrace plátce, §6g–§6l identifikovaná osoba, §9 a §10i místo plnění,
  §26–§35 daňové doklady, §92a přenesení daňové povinnosti, §102 souhrnné hlášení,
  §110a a násl. zvláštní režim jednoho správního místa — OSS)
- směrnice Rady 2006/112/ES, čl. 44, 58, 196, 226 — https://eur-lex.europa.eu/eli/dir/2006/112/oj
- prováděcí nařízení Rady (EU) 282/2011, čl. 7 a příloha I (elektronicky
  poskytované služby, mj. reklamní prostor na webu) — https://eur-lex.europa.eu/eli/reg_impl/2011/282/oj
- Finanční správa: identifikovaná osoba, souhrnné hlášení, OSS — https://financnisprava.gov.cz
- zákon č. 586/1992 Sb., o daních z příjmů (§7, evidence OSVČ) a zákon č. 563/1991 Sb., o účetnictví

## 1. Shrnutí v pěti větách

1. Prodáváme placenou viditelnost na webu (sponzorovanou pozici). Jde o
   **elektronicky poskytovanou službu** (reklamní prostor na webu, nař. 282/2011
   čl. 7 a příl. I) — u firem na tom ale skoro nezáleží, rozhodující je, že
   zákazník je podnikatel.
2. U firmy je **místo plnění tam, kde sídlí zákazník** (§9 odst. 1). Firma z ČR
   tedy platí cenu bez DPH (jsme neplátce), firma z jiného státu EU si DPH
   **odvede sama** (reverse charge), firma mimo EU české DPH neřeší vůbec.
3. Jakmile prodáme službu firmě z jiného státu EU, stáváme se **identifikovanou
   osobou** (§6i) — registrace do 15 dnů, DIČ CZ…, a každý měsíc s takovým prodejem
   **souhrnné hlášení** (§102). Identifikovanou osobou se ale s velkou
   pravděpodobností stáváme **už teď**, protože kupujeme služby od firem z EU
   (Stripe – Irsko, případně Google Ireland) — §6h. Pak se navíc u přijatých
   služeb z EU i ze zahraničí podává přiznání k DPH a odvádí 21 % z nich.
4. Neplátce nevystavuje daňový doklad s DPH; vystavuje **obyčejnou fakturu**
   (doklad pro daň z příjmů) — ta ale u prodeje firmě z EU musí nést DIČ obou stran
   a text „daň odvede zákazník" (§29 odst. 2 písm. c, čl. 226 směrnice).
5. Plátcem DPH se musíme stát po překročení obratu **2 000 000 Kč za kalendářní
   rok** (§6; při překročení 2 536 500 Kč se plátcem stává ihned). Prodeje firmám
   z EU s místem plnění v zahraničí se do obratu nezapočítávají — účetní potvrdí.

## 2. Tabulka podle zákazníka

| Zákazník | Místo plnění | DPH na faktuře | Co musí být na dokladu | Hlášení |
|---|---|---|---|---|
| Firma z ČR (s IČO) | ČR | žádná, „Neplátce DPH" | běžná faktura: dodavatel, odběratel, IČO, datum, cena | jen daň z příjmů |
| Firma z EU **s platným DIČ (VIES)** | stát zákazníka | žádná, reverse charge | DIČ CZ dodavatele (jako ident. osoby), DIČ zákazníka, text „daň odvede zákazník / reverse charge, čl. 196 směrnice 2006/112/ES" | souhrnné hlášení za měsíc, do 25. dne následujícího měsíce, elektronicky |
| Firma z EU **bez DIČ** | nejisté | nejisté | **neprodávat**, dokud účetní nerozhodne (bez DIČ se nedá doložit, že jde o podnikatele → hrozí, že jde o B2C a české DPH/OSS) | — |
| Firma mimo EU | stát zákazníka | žádná | text „plnění nepodléhá DPH v ČR (místo plnění mimo ČR)"; doložit, že je to firma (název, registrační číslo) | jen daň z příjmů; DPH v zemi zákazníka řeší zákazník |
| Spotřebitel z ČR (později) | ČR | žádná, dokud jsme neplátce | běžná faktura / účtenka | — |
| Spotřebitel z jiného státu EU (později) | do 10 000 EUR ročně za celou EU ČR, nad limit stát spotřebitele (§10i) | nad limit DPH státu zákazníka | nad limit nutná registrace k DPH a OSS | **neplánovat bez účetní** |

## 3. Co je třeba vyřídit a kdy

1. **Hned (před první platbou kartou přes Stripe):** zjistit s účetní, zda už
   nejsme identifikovaná osoba kvůli poplatkům Stripe (Stripe Payments Europe,
   Irsko), Cloudflare, Google apod. Pokud ano, podat registraci (formulář
   „Přihláška k registraci pro identifikovanou osobu") a od té doby měsíčně
   podávat přiznání k DPH za měsíce, kdy jsme takovou službu přijali.
2. **Do 15 dnů od prvního prodeje firmě z EU:** registrace identifikované osoby
   (pokud ještě není). DIČ CZ… zapsat do Stripe (Settings → Business → Tax details),
   aby se tisklo na faktury.
3. **Každý měsíc s prodejem firmě z EU:** souhrnné hlášení do 25. dne (elektronicky,
   datovou schránkou / EPO). Data: DIČ zákazníka, součet plnění v Kč, kód plnění 3.
4. **Průběžně:** hlídat obrat (součet za kalendářní rok). Při blížícím se
   2 000 000 Kč řešit registraci plátce — pak se mění texty faktur i ceny pro ČR.
5. **Daň z příjmů:** evidence příjmů a výdajů (nebo paušál/paušální výdaje), každá
   platba = doklad. Příjem v EUR přepočíst kurzem ČNB (den platby nebo jednotný
   kurz — účetní zvolí). Poplatky Stripe jsou výdaj. Refundace snižují příjem.

## 4. Co musí obsahovat faktura (neplátce)

- „Faktura" a pořadové číslo (Stripe číslo přiděluje sám, řada musí být souvislá),
- dodavatel: Petr Košťál, adresa, IČO 09724184, zápis „Fyzická osoba zapsaná
  v živnostenském rejstříku", od registrace i DIČ CZ…,
- odběratel: název, adresa, registrační číslo, u EU firmy DIČ,
- datum vystavení a datum uskutečnění plnění (= datum zaplacení / aktivace),
- popis: „Sponzorovaná pozice Origin Trophy — vstup / navýšení podpory",
- cena v EUR (měna je v pořádku), bez DPH,
- text: „Neplátce DPH v ČR" a u EU firmy „Daň odvede zákazník (reverse charge,
  čl. 196 směrnice 2006/112/ES)",
- u refundace opravný doklad (Stripe credit note).

**Stripe účtenka (receipt) nestačí** — je to potvrzení o platbě, ne faktura
s údaji odběratele. Proto checkout vytváří **Stripe fakturu** (viz níže).

## 5. Stav kódu

Už je hotové (`lib/preseason/stripe-test.ts`, `createTestCheckout`):
- `billing_address_collection: "required"` — povinná fakturační adresa,
- `customer_creation: "always"` + `tax_id_collection` — zákazník zadá DIČ, Stripe
  ho u EU DIČ ověří ve VIES a uloží k zákazníkovi,
- `invoice_creation` — po zaplacení vznikne a odejde Stripe faktura s textem
  `INVOICE_FOOTER` („Neplátce DPH v ČR… reverse charge…"),
- přihláška firmy (`lib/business/onboarding.ts`) sbírá právní název,
  registrační číslo a zemi.

Tato změna proto **nemění kód**; zbývající kroky jsou podmíněné odpovědí účetní:

1. Do Stripe účtu doplnit údaje dodavatele (adresa, IČO, po registraci DIČ CZ)
   — ruční nastavení, ne kód.
2. Pokud účetní řekne, že bez DIČ EU firmám neprodáváme: v `createTestCheckout`
   po `checkout.session.completed` kontrolovat `customer_details.tax_ids` a
   zemi; objednávky z EU bez ověřeného DIČ poslat do ruční kontroly (nebo
   předem v přihlášce přidat pole „DIČ/VAT ID" povinné pro EU mimo CZ).
   Stripe Checkout neumí DIČ vynutit, jen nabídnout — proto by kontrola musela
   být na naší straně před vytvořením session.
3. Měsíční export pro souhrnné hlášení: dotaz na zaplacené objednávky za měsíc
   se zemí ≠ CZ v EU, DIČ zákazníka a částkou v Kč (kurz ČNB).
4. Footer faktury rozlišit podle země (ČR / EU / mimo EU), pokud to účetní
   bude chtít; dnes je jeden dvojjazyčný text pro všechny.
5. B2C (lidé): do rozhodnutí účetní neotevírat placení pro spotřebitele mimo ČR.

## 6. Otázky pro účetní

1. Jsem už identifikovanou osobou kvůli přijatým službám od Stripe (Irsko),
   Cloudflare (USA), Google apod.? Od kdy a co mám zpětně podat?
2. Souhlasíte, že sponzorovaná pozice na webu je elektronicky poskytovaná služba
   a u firem z EU platí §9 odst. 1 + reverse charge?
3. Smím prodat firmě z EU, která nezadá DIČ? Pokud ano, jak ji doložit jako
   podnikatele a jak fakturovat?
4. Jak doložit, že zákazník mimo EU je firma (stačí registrační číslo a název)?
5. Započítávají se prodeje firmám z EU a mimo EU do obratu 2 000 000 Kč?
6. Kurz ČNB k jakému dni pro EUR příjmy a pro souhrnné hlášení?
7. Stačí Stripe faktura (s naším textem) jako doklad pro daň z příjmů i pro
   souhrnné hlášení? Potřebuji vlastní číselnou řadu?
8. Jak účtovat refundace a chargebacky (Stripe credit note = opravný doklad?)
9. Paušální daň, nebo daňová evidence — co se vyplatí při tomto příjmu z ciziny?
10. Pokud později prodávám lidem v EU: kdy se registrovat k OSS a co to udělá
    s cenami?

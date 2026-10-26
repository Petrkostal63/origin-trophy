/**
 * The footer policies that were still drafts (founder request,
 * 2026-10-15): the commercial disclosure, the pre-season rules, refunds and
 * verification. Czech (prevailing) and English, rendered by
 * components/legal-document.tsx.
 *
 * Every rule here restates what the code enforces: the board order and tie
 * break (lib/preseason/rules.ts), the entry tiers (launchPricing), the founding
 * place removed on a full refund or a lost dispute (lib/preseason/reconcile.ts),
 * the daily top-up cap (lib/business/topup-cap.ts), human review before
 * payment (lib/preseason/company-workflow.ts) and logo approval
 * (lib/business/brand-assets.ts). The refund commitment for mistaken and
 * duplicate payments is the founder's decision of 2026-10-15; no lawyer
 * reviewed these texts and the pages say nothing about legal approval.
 */
export const POLICIES_VERSION="2026-10-26";
export type PolicySlug="commercial"|"preseason"|"refunds"|"verification"|"prohibited";

const CS:Record<PolicySlug,string>={
commercial:String.raw`
# Obchodní sdělení

Účinné od 15. 10. 2026. Rozhodující je tato česká verze.

## Co je sponzorovaný žebříček

Žebříček firem na Origin Trophy je **placená komerční viditelnost**. Pořadí určuje celková potvrzená způsobilá propagační podpora, kterou firma zaplatila. Vyšší podpora znamená vyšší sponzorovanou pozici.

## Co pozice neznamená

- Pozice není hodnocení kvality, solventnosti, spolehlivosti ani úspěchu firmy.
- Nejde o nezávislé doporučení ani o soutěžní výsledek.
- Výsledky budoucích Origin Games a výroční trofej se koupit nedají. Rozhoduje o nich jen výkon.

## Jak se pořadí počítá

- Započítává se jen potvrzená podpora. Platba, která čeká na potvrzení, se nepočítá.
- Při shodě zůstává výš firma, která aktuální částky dosáhla dřív. Pokud ani to nerozhodne, rozhodne interní identifikátor firmy.
- Vrácené a reklamované platby se z podpory odečtou.

## Reklama

Reklama je od podpory žebříčku oddělená. Nákup reklamy firmou na žebříčku nepohne. Podpora žebříčku, reklama a budoucí Games se vedou v oddělených záznamech.

## Provozovatel

Origin Trophy provozuje Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov. Kontakt: office@origintrophy.com. Zapsán v živnostenském rejstříku.
`,
preseason:String.raw`
# Pravidla předsezóny

Účinné od 15. 10. 2026. Rozhodující je tato česká verze.

## Kdo se může zúčastnit

- Firma s ověřeným pracovním e-mailem, ověřenými údaji a osobou oprávněnou ji zastupovat.
- Každou přihlášku před platbou zkontrolujeme: schválí se automaticky, když všechny automatické kontroly jednoznačně projdou, jinak rozhodne člověk. Bez schválení zaplatit nelze.
- Přihlásit firmu může jen ten, kdo ji smí zastupovat. Za pravdivost údajů odpovídá ten, kdo je odeslal.

## Vstup a minimální částky

| Pořadí vstupu | Minimální vstup | Navíc |
|---|---|---|
| 1. až 10. firma | 25 € | odznak Founding Ten |
| 11. až 100. firma | 50 € | |
| od 101. firmy | 100 € | |

- Minimum zajistí vstup na žebříček, ne pozici. Pozici určuje jen celková potvrzená podpora.
- Pořadí vstupu se počítá podle okamžiku potvrzení platby.
- Přesnou částku a podmínky uvidíš před platbou. Platí ceník zobrazený v okamžiku platby.

## Navýšení podpory

Podporu jde kdykoli navýšit. Z bezpečnostních důvodů lze zahájit nejvýš 3 navýšení za 24 hodin.

## Founding Ten

Odznak Founding Ten získá prvních deset firem v pořadí potvrzených vstupů. Oceňuje pořadí vstupu, nikdy výši částky, a není to pozice na žebříčku. Pokud se vstupní platba vrátí celá nebo firma prohraje reklamaci, místo zanikne, jako by firma nevstoupila: firmy za ní se posunou a firma může vstoupit znovu.

## Co se zobrazuje

Na žebříčku je název firmy, země, obor a potvrzená podpora. Logo se ukáže až po schválení. Firma má vlastní stránku a kartu ke sdílení.

## Změny

Pravidla můžeme změnit pro budoucí platby. Změnu oznámíme na webu předem. Na již potvrzené platby se nová pravidla zpětně neuplatní.
`,
refunds:String.raw`
# Vrácení peněz a zrušení

Účinné od 15. 10. 2026. Rozhodující je tato česká verze.

## Kdy se platby otevřou

Platby zatím nejsou otevřené. Tyto podmínky platí od okamžiku, kdy je otevřeme. Před každou platbou uvidíš částku i podmínky.

## Povaha platby

Vstup a podpora jsou platbou za službu zviditelnění. Služba začíná okamžikem, kdy se firma objeví na žebříčku, tedy hned po potvrzení platby. Firmy nakupují v rámci svého podnikání, proto se na ně nevztahuje 14denní lhůta pro odstoupení, kterou zákon dává spotřebitelům.

## Kdy peníze vrátíme

- **Platba omylem nebo dvakrát:** napiš do 14 dnů na office@origintrophy.com a vrátíme ji celou.
- **Chyba na naší straně** (například se firma po zaplacení na žebříčku neobjevila): vrátíme celou platbu.
- V ostatních případech posoudíme každou žádost jednotlivě.

Peníze vracíme stejnou cestou, jakou přišly, přes platební službu Stripe.

## Co vrácení udělá se žebříčkem

- Vrácená nebo reklamovaná částka se odečte z podpory a firma se může v pořadí posunout.
- Když se vrátí celý vstup, firma ze žebříčku zmizí a přijde o místo mezi prvními (včetně Founding Ten). Může vstoupit znovu.
- Historie plateb i vrácení zůstává v našich záznamech, jak to vyžaduje účetnictví. Veřejně se nezobrazuje.

## Reklamace u banky

Pokud firma platbu reklamuje u své banky, podpora z ní se do rozhodnutí dál počítá. Když reklamaci vyhraje, podpora se odečte. Prosíme, napiš nám nejdřív, většinu věcí vyřešíme rychleji.

## Kontakt

Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, office@origintrophy.com. Zapsán v živnostenském rejstříku.
`,
verification:String.raw`
# Ověřování firem

Účinné od 19. 10. 2026. Rozhodující je tato česká verze.

## Co ověřujeme

- **E-mail účtu:** potvrdíš ho odkazem, který ti pošleme.
- **Pracovní e-mail:** adresa na doméně firmy, potvrzená odkazem.
- **Údaje o firmě:** název, země, obor a další údaje z přihlášky.
- **Oprávnění zastupovat firmu:** to potvrzuje ten, kdo přihlášku odesílá.

## Jak přihlášky schvalujeme

Každou přihlášku nejdřív projdou automatické kontroly. Když všechny jednoznačně projdou, firma je schválena automaticky. Když si jisté nejsou, rozhodne člověk: přihlášku schválí, vrátí k opravě, nebo zamítne. Výsledek přijde e-mailem.

Automaticky kontrolujeme hlavně to, že žadatel ovládá schránku na doméně firmy, že doména není nová a web funguje, že název firmy sedí a nikdo jiný ho tu ještě nemá. U českých firem porovnáváme údaje s registrem ARES. U firem odjinud musí být na webu firmy její název a k tomu buď registrační číslo, nebo starší než půlroční kopie té stránky v internetovém archivu. Web navíc posoudí umělá inteligence. Ta může přihlášku jen pustit dál, nebo poslat člověku; ostatní kontroly nikdy nenahradí. K tomu jí předáváme údaje o firmě z přihlášky a text jejího webu, ne e-mail žadatele. Umělou inteligenci provozuje Cloudflare (Workers AI); pokud bychom přešli na jiného poskytovatele, uvedeme to v zásadách ochrany osobních údajů. Počet automatických schválení za den je omezený.

## Co uvidí návštěvníci

Na stránce každé firmy je uvedeno, na čem její ověření stojí:

- **Ověřená firma:** přihlášku schválil člověk.
- **Ověřeno automaticky v registru ARES:** údaje české firmy potvrdil registr ARES; oprávnění zastupovat firmu potvrdil žadatel a jeho schránku na doméně firmy jsme ověřili automaticky.
- **Ověřená doména:** firma byla schválena automaticky podle své domény a dlouhodobého webu, bez potvrzení v národním registru.

## Co ověření znamená a co ne

- Ověřená firma znamená, že platforma dokončila svou kontrolu v rozsahu uvedeném výše.
- Neznamená to nezávislé hodnocení kvality, solventnosti ani výkonu.
- Ověřená schránka sama neprokazuje oprávnění jednat za firmu. To proto vždy výslovně potvrzuje žadatel a při ručním schválení ho posoudí i člověk.

## Loga

Logo se veřejně ukáže až poté, co firma potvrdí, že ho smíme zobrazit, a kontrolor ho schválí. Do té doby ho vidí jen firma.

## Když něco nesedí

Pokud zjistíme, že údaje nejsou pravdivé nebo firmu přihlásil někdo bez oprávnění, můžeme přihlášku zamítnout nebo firmu ze žebříčku odebrat. Pokud se tvoje firma objevila bez tvého vědomí, napiš na office@origintrophy.com.
`,
prohibited:String.raw`
# Zakázané obory a obsah

Účinné od 25. 10. 2026. Rozhodující je tato česká verze.

## Firmy, které se nemohou přidat na žebříček

- Nezákonné zboží nebo služby.
- Prodej zbraní nebo výbušnin.
- Drogy.
- Erotické nebo sexuální služby.
- Hazard bez licence.
- Pyramidové a letadlové hry, multi-level marketing a schémata rychlého zbohatnutí.
- Neregistrované finanční služby a prodej kryptoměnových tokenů.
- Nenávist nebo extremismus.
- Padělané zboží.
- Cokoli, co porušuje sankce.

## Obsah, který se nesmí objevit v názvech, logech, textech a odkazech

- Vydávání se za jinou osobu nebo firmu.
- Cizí ochranná známka nebo logo bez práva je použít.
- Nenávistný obsah.
- Explicitní obsah.
- Klamavá tvrzení.
- Odkazy na škodlivý software nebo phishing.

## Co děláme

- Přihlášku odmítneme, profil firmy skryjeme nebo firmu z žebříčku odstraníme.
- Pokud firma tato pravidla neporušila, peníze vrátíme podle pravidel vrácení plateb.
- Pokud firmu odstraníme, protože tato pravidla porušila, služba končí a platby se nevracejí, kromě části služby, která ještě nebyla poskytnuta, pokud vrácení vyžaduje zákon.
- Pokud firma platbu zpochybní u banky, platí dál pravidlo z vrácení plateb: podpora se počítá do rozhodnutí sporu a při výhře firmy se odečte.

## Jak to nahlásit

Pokud vidíš firmu nebo obsah, který tato pravidla porušuje, napiš na office@origintrophy.com, naše jediné kontaktní místo podle evropského nařízení o digitálních službách (česky nebo anglicky). Uveď odkaz na stránku, co je špatně a proč, a své jméno a e-mail. Přijetí potvrdíme a rozhodneme; pokud něco skryjeme nebo odstraníme, sdělíme firmě důvod a ona může požádat o přezkoumání.
`,
};

const EN:Record<PolicySlug,string>={
commercial:String.raw`
# Commercial disclosure

Effective 26 October 2026. The Czech version prevails; this is a translation.

## What the sponsored board is

The company board on Origin Trophy is **paid commercial visibility**. The order is set by the total confirmed eligible promotional support a company has paid. More support means a higher sponsored position.

## What a position does not mean

- It is not a rating of a company's quality, solvency, reliability or success.
- It is not an independent recommendation or a competitive result.
- Future Origin Games results and the annual trophy cannot be bought. Only performance decides them.

## How the order is calculated

- Only confirmed support counts. A payment still awaiting confirmation does not.
- On a tie, the company that reached its current amount first stays ahead. If that does not decide it, the company's internal identifier does.
- Refunded and charged-back payments are removed from support.

## Advertising

Advertising is separate from board support. Buying advertising never moves a company on the board. Board support, advertising and future Games are kept in separate records.

## Operator

Origin Trophy is operated by Petr Košťál, company ID 09724184, Kněžská 28, 580 01 Šlapanov, Czech Republic. Contact: office@origintrophy.com. Registered in the Czech Trade Register.
`,
preseason:String.raw`
# Pre-season rules

Effective 26 October 2026. The Czech version prevails; this is a translation.

## Who can take part

- A company with a verified work email, verified details and a person entitled to represent it.
- Every application is checked before payment: it is approved automatically when all automatic checks clearly pass; otherwise a person decides. Without approval, no payment is possible.
- Only someone entitled to represent a company may apply for it, and they are responsible for the details they submit.

## Entry and minimum amounts

| Order of entry | Minimum entry | Also |
|---|---|---|
| 1st to 10th company | €25 | Founding Ten badge |
| 11th to 100th company | €50 | |
| from the 101st company | €100 | |

- The minimum secures entry to the board, not a position. The position is decided only by total confirmed support.
- The order of entry follows the moment each payment is confirmed.
- You see the exact amount and conditions before paying. The price list shown at the time of payment applies.

## Adding support

Support can be added at any time. For security, at most 3 top-ups can be started in 24 hours.

## Founding Ten

The first ten companies in order of confirmed entry receive the Founding Ten badge. It rewards the order of entry, never the amount, and it is not a position on the board. If the entry payment is refunded in full or a dispute is lost, the place ends as if the company had never entered: the companies after it move up, and the company may enter again.

## What is shown

The board shows the company's name, country, sector and confirmed support. A logo appears only once approved. Each company has its own page and a card to share.

## Changes

We may change these rules for future payments and will announce a change on the site in advance. New rules never apply retroactively to confirmed payments.
`,
refunds:String.raw`
# Refunds and cancellation

Effective 26 October 2026. The Czech version prevails; this is a translation.

## When payments open

Payments are not open yet. These terms apply from the moment we open them. Before every payment you see the amount and the terms.

## What a payment is for

Entry and support pay for a visibility service. The service starts when the company appears on the board, immediately after the payment is confirmed. Companies buy as part of their business, so the 14-day withdrawal period the law gives consumers does not apply.

## When we refund

- **A payment made by mistake or twice:** write to office@origintrophy.com within 14 days and we refund it in full.
- **An error on our side** (for example, the company did not appear on the board after paying): we refund the payment in full.
- Any other request is considered individually.

Refunds go back the way the money came, through the payment provider Stripe.

## What a refund does to the board

- A refunded or charged-back amount is removed from support, and the company may move down.
- If the whole entry is refunded, the company leaves the board and loses its place among the first entries (including the Founding Ten). It may enter again.
- The history of payments and refunds stays in our records, as accounting requires. It is never shown publicly.

## Bank disputes

If a company disputes a payment with its bank, the support keeps counting until the dispute is decided. If the company wins, the support is removed. Please write to us first; most things are solved faster that way.

## Contact

Petr Košťál, company ID 09724184, Kněžská 28, 580 01 Šlapanov, Czech Republic, office@origintrophy.com. Registered in the Czech Trade Register.
`,
verification:String.raw`
# Company verification

Effective 19 October 2026. The Czech version prevails; this is a translation.

## What we verify

- **The account email:** confirmed by a link we send.
- **A work email:** an address on the company's domain, confirmed by a link.
- **Company details:** the name, country, sector and other details in the application.
- **The right to represent the company:** confirmed by the person who submits the application.

## How applications are approved

Every application first goes through automatic checks. When all of them clearly pass, the company is approved automatically. When they are not sure, a person decides: they approve the application, return it for changes, or reject it. The result is sent by email.

The automatic checks mainly confirm that the applicant controls a mailbox on the company's domain, that the domain is not new and the website works, and that the company name matches and nobody else holds it here. For Czech companies we compare the details with the ARES register. For companies elsewhere, the company's website must show its name, plus either its registration number or a copy of that page in the internet archive older than six months. An AI also assesses the website. It can only let an application through or send it to a person; it never replaces the other checks. For this we pass the company details from the application and the text of its website, not the applicant's e-mail. The AI runs on Cloudflare (Workers AI); if we move to another provider, we will say so in the privacy policy. The number of automatic approvals per day is limited.

## What visitors see

Each company's page says what its verification rests on:

- **Verified company:** a person approved the application.
- **Checked in the Czech register (ARES):** the ARES register confirmed the Czech company's details; the applicant confirmed their right to represent it, and we checked their mailbox on the company's domain automatically.
- **Domain verified:** the company was approved automatically on its domain and long-standing website, without confirmation in a national register.

## What verification means and does not mean

- A verified company means the platform has completed its checks to the extent described above.
- It is not an independent rating of quality, solvency or performance.
- A verified mailbox alone does not prove the right to act for a company. The applicant therefore always confirms it expressly, and in a manual approval a person assesses it too.

## Logos

A logo appears publicly only after the company confirms it may be shown and a reviewer approves it. Until then, only the company sees it.

## When something is wrong

If we find that details are untrue or that someone applied without the right to, we may reject the application or remove the company from the board. If your company appeared without your knowledge, write to office@origintrophy.com.
`,
prohibited:String.raw`
# Prohibited businesses and content

Effective 26 October 2026. The Czech version prevails; this is a translation.

## Businesses that may not join the board

- Illegal goods or services.
- The sale of weapons or explosives.
- Drugs.
- Adult or sexual services.
- Gambling without a licence.
- Pyramid and multi-level marketing schemes and get-rich-quick schemes.
- Unregistered financial services and the sale of crypto tokens.
- Hate or extremism.
- Counterfeit goods.
- Anything that violates sanctions.

## Content that may not appear in names, logos, texts and links

- Impersonating another person or company.
- Another party's trademark or logo used without the right to.
- Hateful content.
- Explicit content.
- Misleading claims.
- Links to malware or phishing.

## What we do

- We reject the application, hide the company's profile or remove the company from the board.
- Where the company did not breach these rules, we refund according to the refund policy.
- If we remove a company because it breached these rules, the service ends and its payments are not refunded, except for any part of the service not yet provided where the law requires a refund.
- If a company disputes a payment with its bank, the rule in the refund policy still applies: the support counts until the dispute is decided and is removed if the company wins.

## How to report

If you see a company or content that breaks these rules, write to office@origintrophy.com, our single point of contact under the EU Digital Services Act (in Czech or English). Include the page link, what is wrong and why, and your name and e-mail. We confirm receipt and decide; if we hide or remove anything, we tell the company why and it can ask us to reconsider.
`,
};

export const POLICY_SLUGS:readonly PolicySlug[]=["commercial","preseason","refunds","verification","prohibited"];
export function isPolicySlug(slug:string):slug is PolicySlug {
  return (POLICY_SLUGS as readonly string[]).includes(slug);
}
/** The document in Czech for Czech visitors, in English for everyone else. */
export function policySource(slug:PolicySlug,locale:string):{source:string;lang:"cs"|"en"} {
  return locale==="cs"?{source:CS[slug],lang:"cs"}:{source:EN[slug],lang:"en"};
}

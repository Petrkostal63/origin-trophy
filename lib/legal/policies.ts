/**
 * The four footer policies that were still drafts (founder request,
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
export const POLICIES_VERSION="2026-10-20";
export type PolicySlug="commercial"|"preseason"|"refunds"|"verification";

const CS:Record<PolicySlug,string>={
commercial:String.raw`
# Obchodní sdělení

Účinné od 20. 10. 2026. Rozhodující je tato česká verze.

## Co je sponzorovaný žebříček

Žebříček firem na Origin Trophy je **placená komerční viditelnost**. Pořadí určuje celková potvrzená způsobilá propagační podpora, kterou firma zaplatila. Vyšší podpora znamená vyšší sponzorovanou pozici.

## Co pozice neznamená

- Pozice není hodnocení kvality, solventnosti, spolehlivosti ani úspěchu firmy.
- Nejde o nezávislé doporučení ani o soutěžní výsledek.
- Výsledky budoucích Origin Games a výroční trofej se koupit nedají. Rozhoduje o nich jen výkon.

## Jak se pořadí počítá

- Započítává se jen potvrzená podpora. Platba, která čeká na potvrzení, se nepočítá.
- Při shodě zůstává výš firma, která aktuální částky dosáhla dřív. Pokud ani to nerozhodne, rozhodne interní identifikátor firmy.
- Vrácené platby a platby sporné u banky (chargeback) se z podpory odečtou.

## Reklama

Reklama je od podpory žebříčku oddělená. Nákup reklamy firmou na žebříčku nepohne. Podpora žebříčku, reklama a budoucí Games se vedou v oddělených záznamech.

## Smluvní podmínky

- **Co smlouvu tvoří:** platební podmínky přijaté před platbou, pravidla předsezóny, toto obchodní sdělení a pravidla vracení plateb, ve znění účinném v okamžiku platby. Při rozporu mají přednost platební podmínky, potom pravidla vracení plateb, potom ostatní. U dokumentů, které existují česky i anglicky, rozhoduje česká verze.
- **Doba trvání:** zobrazení firmy na sponzorovaném žebříčku trvá, dokud provozovatel žebříček provozuje. Pokud by provozovatel žebříček ukončil dříve než 12 měsíců od platby z jiného důvodu, než je porušení podmínek firmou, vrátí jí poměrnou část této platby. Ukončení oznámí e-mailem nejméně 30 dnů předem.
- **Odebrání firmy:** pokud firmu odebereme, protože uvedla nepravdivé údaje nebo ji přihlásil někdo bez oprávnění, platba se nevrací. Pokud ji odebereme z jiného důvodu, vrátíme poměrnou část.
- **Vady služby:** chybu v zobrazení nebo započtení podpory nám oznamte bez zbytečného odkladu na office@origintrophy.com. Opravíme ji, a když to nejde, vrátíme poměrnou část platby.
- **Odpovědnost:** naše odpovědnost za škodu vůči firmě je omezena na částku, kterou nám firma zaplatila za posledních 12 měsíců před vznikem škody. Neodpovídáme za ušlý zisk ani za obchodní výsledky firmy a nezaručujeme určitou návštěvnost, počet zobrazení ani nepřetržitou dostupnost webu. Omezení neplatí pro škodu způsobenou úmyslně nebo z hrubé nedbalosti a pro újmu na přirozených právech člověka.
- **Rozhodné právo a soud:** smlouva se řídí právem České republiky. Spory rozhodují soudy České republiky; místně příslušný je soud podle místa podnikání provozovatele. Je-li zákazník spotřebitelem, nepřichází tím o ochranu, kterou mu dává právo jeho bydliště.
- **Změny:** podmínky můžeme změnit pro budoucí platby; změnu oznámíme na webu nejméně 14 dnů předem. Na zaplacené platby se zpětně neuplatní.
- **Komunikace a faktury:** komunikujeme česky nebo anglicky e-mailem. Zaplacením souhlasíte se zasíláním faktur v elektronické podobě.

## Provozovatel

Origin Trophy provozuje Petr Košťál, fyzická osoba podnikající, zapsaná v živnostenském rejstříku (Městský úřad Havlíčkův Brod), IČO 09724184, Kněžská 28, 580 01 Šlapanov. Kontakt: office@origintrophy.com.
`,
preseason:String.raw`
# Pravidla předsezóny

Účinné od 20. 10. 2026. Rozhodující je tato česká verze.

## Kdo se může zúčastnit

- Firma s ověřeným pracovním e-mailem, ověřenými údaji a osobou oprávněnou ji zastupovat.
- Každou přihlášku před platbou zkontrolujeme. Jednoznačné případy schválí automatické kontroly, ostatní posoudí člověk (viz Ověřování firem). Bez schválení zaplatit nelze.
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

Podporu jde kdykoli navýšit, nejméně o 10 €. Z bezpečnostních důvodů lze zahájit nejvýš 3 navýšení za 24 hodin.

## Founding Ten

Prvních deset firem s potvrzenou vstupní platbou získá odznak Founding Ten. Zůstává po dobu, kdy Origin Trophy žebříček provozuje, ledaže se vstupní platba vrátí celá nebo firma prohraje spor o platbu u banky; místo pak zanikne, jako by firma nevstoupila: firmy za ní se posunou a firma může vstoupit znovu. Odznak označuje pořadí vstupu, nikdy výši částky, a nedává žádnou podporu v pořadí.

## Co se zobrazuje

Na žebříčku je název firmy, země, obor a potvrzená podpora. Logo se ukáže až po schválení. Firma má vlastní stránku a kartu ke sdílení.

## Změny

Pravidla můžeme změnit pro budoucí platby. Změnu oznámíme na webu předem. Na již potvrzené platby se nová pravidla zpětně neuplatní.
`,
refunds:String.raw`
# Vrácení peněz a zrušení

Účinné od 20. 10. 2026. Rozhodující je tato česká verze.

## Kdy platí

Tyto podmínky platí pro každou platbu na Origin Trophy. Před každou platbou uvidíš částku i platební podmínky a potvrdíš je.

## Povaha platby

Vstup a podpora jsou platbou za službu zviditelnění. Služba začíná okamžikem, kdy se firma objeví na žebříčku, tedy hned po potvrzení platby. Firmy nakupují v rámci svého podnikání, proto se na ně nevztahuje 14denní lhůta pro odstoupení, kterou zákon dává spotřebitelům.

Platit mohou jen firmy a podnikatelé v rámci svého podnikání. Pokud by přesto zaplatil spotřebitel, může od smlouvy odstoupit do 14 dnů od platby a vrátíme mu celou částku.

## Kdy peníze vrátíme

- **Platba omylem nebo dvakrát:** napiš do 14 dnů na office@origintrophy.com a vrátíme ji celou.
- **Chyba na naší straně** (například se firma po zaplacení na žebříčku neobjevila): vrátíme celou platbu.
- V ostatních případech posoudíme každou žádost jednotlivě.

Peníze vracíme stejnou cestou, jakou přišly, přes platební službu Stripe.

## Co vrácení udělá se žebříčkem

- Vrácená částka nebo částka sporná u banky se odečte z podpory a firma se může v pořadí posunout.
- Když se vrátí celý vstup, firma ze žebříčku zmizí a přijde o místo mezi prvními (včetně Founding Ten). Může vstoupit znovu.
- Historie plateb i vrácení zůstává v našich záznamech, jak to vyžaduje účetnictví. Veřejně se nezobrazuje.

## Spor o platbu u banky (chargeback)

Pokud firma platbu u své banky rozporuje, podpora z ní se po dobu sporu nepočítá. Místo mezi prvními (včetně Founding Ten) firmě do rozhodnutí zůstává.

- **Spor skončí v náš prospěch:** podpora se znovu započítá.
- **Spor vyhraje firma:** podpora se odečte natrvalo. Další platbu může firma udělat až poté, co ji schválíme.

Prosíme, napiš nám nejdřív, většinu věcí vyřešíme rychleji.

## Kontakt

Petr Košťál, IČO 09724184, Kněžská 28, 580 01 Šlapanov, office@origintrophy.com.
`,
verification:String.raw`
# Ověřování firem

Účinné od 20. 10. 2026. Rozhodující je tato česká verze.

## Co ověřujeme

- **E-mail účtu:** potvrdíš ho odkazem, který ti pošleme.
- **Pracovní e-mail:** adresa na doméně firmy, potvrzená odkazem.
- **Údaje o firmě:** název, země, obor a další údaje z přihlášky.
- **Oprávnění zastupovat firmu:** to potvrzuje ten, kdo přihlášku odesílá.

## Jak přihlášky schvalujeme

Každou přihlášku nejdřív projdou automatické kontroly. Když všechny jednoznačně projdou, firma je schválena automaticky. Když si jisté nejsou, rozhodne člověk: přihlášku schválí, vrátí k opravě, nebo zamítne. Výsledek přijde e-mailem.

Automaticky kontrolujeme hlavně to, že žadatel ovládá schránku na doméně firmy, že doména není nová a web funguje, že název firmy sedí a nikdo jiný ho tu ještě nemá. U českých firem porovnáváme údaje s registrem ARES. U firem odjinud musí být na webu firmy její název a v internetovém archivu musí existovat více než půl roku stará kopie některé z jejích stránek, která firmu jmenuje. Registrační číslo uvedené na webu samo nic neprokazuje, protože ho tam může napsat kdokoli. Web navíc posoudí umělá inteligence. Ta může přihlášku jen pustit dál, nebo poslat člověku; ostatní kontroly nikdy nenahradí. K tomu jí předáváme údaje o firmě z přihlášky a text jejího webu, ne e-mail žadatele. Umělou inteligenci provozuje Cloudflare (Workers AI); pokud bychom přešli na jiného poskytovatele, uvedeme to v zásadách ochrany osobních údajů. Počet automatických schválení za den je omezený.

## Co uvidí návštěvníci

Na stránce každé firmy je uvedeno, na čem její ověření stojí:

- **Ověřená firma:** přihlášku schválil člověk.
- **Ověřeno automaticky v registru ARES:** údaje české firmy potvrdil registr ARES; oprávnění zastupovat firmu potvrdil žadatel a jeho schránku na doméně firmy jsme ověřili automaticky.
- **Ověřená doména:** firma byla schválena automaticky podle své domény a dlouhodobého webu, bez potvrzení v národním registru.

Ověření potvrzuje totožnost firmy a její domény, ne kvalitu ani spolehlivost.

## Co ověření znamená a co ne

- Ověřená firma znamená, že platforma dokončila svou kontrolu v rozsahu uvedeném výše.
- Neznamená to nezávislé hodnocení kvality, solventnosti ani výkonu.
- Ověřená schránka sama neprokazuje oprávnění jednat za firmu. To proto vždy výslovně potvrzuje žadatel a při ručním schválení ho posoudí i člověk.

## Loga

Logo se veřejně ukáže až poté, co firma potvrdí, že ho smíme zobrazit, a kontrolor ho schválí. Do té doby ho vidí jen firma.

## Když něco nesedí

Pokud zjistíme, že údaje nejsou pravdivé nebo firmu přihlásil někdo bez oprávnění, můžeme přihlášku zamítnout nebo firmu ze žebříčku odebrat. Pokud se tvoje firma objevila bez tvého vědomí, napiš na office@origintrophy.com.

## Nahlášení obsahu

Pokud je na stránce některé firmy nezákonný nebo nepravdivý obsah, napiš na office@origintrophy.com s odkazem a vysvětlením. Každé hlášení posoudíme a výsledek ti sdělíme. Když firmě obsah nebo profil omezíme, sdělíme jí důvod a jak se může ohradit. Kontaktní místo pro uživatele i úřady podle nařízení (EU) 2022/2065: office@origintrophy.com, česky nebo anglicky.
`,
};

const EN:Record<PolicySlug,string>={
commercial:String.raw`
# Commercial disclosure

Effective 20 October 2026. The Czech version prevails; this is a translation.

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

## Contract terms

- **What the contract consists of:** the payment terms accepted before payment, the pre-season rules, this commercial disclosure and the refund policy, as in force at the time of payment. If they conflict, the payment terms prevail, then the refund policy, then the others. Where a document exists in Czech and English, the Czech version prevails.
- **Duration:** the company is shown on the sponsored board for as long as the operator runs the board. If the operator ends the board within 12 months of a payment for a reason other than the company's breach of these terms, it refunds a proportionate part of that payment. It will announce the end by e-mail at least 30 days in advance.
- **Removal:** if we remove a company because it gave untrue details or was entered by someone without authority, the payment is not refunded. If we remove it for another reason, we refund a proportionate part.
- **Defects:** tell us about an error in display or in counted support without undue delay at office@origintrophy.com. We will correct it, and if we cannot, we refund a proportionate part of the payment.
- **Liability:** our liability to a company for damage is limited to the amount the company paid us in the 12 months before the damage arose. We are not liable for lost profit or for the company's business results, and we do not guarantee any traffic, number of views or uninterrupted availability of the site. This limit does not apply to damage caused intentionally or by gross negligence, or to harm to a person's natural rights.
- **Governing law and courts:** the contract is governed by Czech law. Disputes are decided by the courts of the Czech Republic; the court for the operator's place of business has local jurisdiction. A consumer keeps the protection given by the law of their residence.
- **Changes:** we may change these terms for future payments and will announce a change on the site at least 14 days in advance. Changes never apply to payments already made.
- **Communication and invoices:** we communicate in Czech or English by e-mail. By paying, you agree to receive invoices electronically.

## Operator

Origin Trophy is operated by Petr Košťál, a sole trader registered in the Czech Trade Register (Živnostenský rejstřík; Municipal Office of Havlíčkův Brod), company ID 09724184, Kněžská 28, 580 01 Šlapanov, Czech Republic. Contact: office@origintrophy.com.
`,
preseason:String.raw`
# Pre-season rules

Effective 20 October 2026. The Czech version prevails; this is a translation.

## Who can take part

- A company with a verified work email, verified details and a person entitled to represent it.
- We check every application before payment. Clear cases are approved by automatic checks; the others are decided by a person (see Company verification). Without approval, no payment is possible.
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

Support can be added at any time, at least €10 at a time. For security, at most 3 top-ups can be started in 24 hours.

## Founding Ten

The first ten companies whose entry payments are confirmed receive a Founding Ten badge. It stays for as long as Origin Trophy runs the board, unless the entry payment is refunded in full or a bank dispute about it is lost; the place then ends as if the company had never entered: the companies after it move up, and the company may enter again. The badge marks the order of entry, never the amount, and gives no ranking credit.

## What is shown

The board shows the company's name, country, sector and confirmed support. A logo appears only once approved. Each company has its own page and a card to share.

## Changes

We may change these rules for future payments and will announce a change on the site in advance. New rules never apply retroactively to confirmed payments.
`,
refunds:String.raw`
# Refunds and cancellation

Effective 20 October 2026. The Czech version prevails; this is a translation.

## When this applies

These terms apply to every payment on Origin Trophy. Before every payment you see the amount and the payment terms, and you confirm them.

## What a payment is for

Entry and support pay for a visibility service. The service starts when the company appears on the board, immediately after the payment is confirmed. Companies buy as part of their business, so the 14-day withdrawal period the law gives consumers does not apply.

Only companies and traders acting for their business may pay. If a consumer pays nevertheless, they may withdraw within 14 days of payment and we refund the full amount.

## When we refund

- **A payment made by mistake or twice:** write to office@origintrophy.com within 14 days and we refund it in full.
- **An error on our side** (for example, the company did not appear on the board after paying): we refund the payment in full.
- Any other request is considered individually.

Refunds go back the way the money came, through the payment provider Stripe.

## What a refund does to the board

- A refunded or charged-back amount is removed from support, and the company may move down.
- If the whole entry is refunded, the company leaves the board and loses its place among the first entries (including the Founding Ten). It may enter again.
- The history of payments and refunds stays in our records, as accounting requires. It is never shown publicly.

## Bank disputes (chargebacks)

If a company disputes a payment with its bank, the support from it does not count while the dispute is open. The company keeps its place among the first entries (including the Founding Ten) until the dispute is decided.

- **The dispute is decided in our favour:** the support counts again.
- **The company wins the dispute:** the support is removed for good. The company can pay again only after we approve it.

Please write to us first; most things are solved faster that way.

## Contact

Petr Košťál, company ID 09724184, Kněžská 28, 580 01 Šlapanov, Czech Republic, office@origintrophy.com.
`,
verification:String.raw`
# Company verification

Effective 20 October 2026. The Czech version prevails; this is a translation.

## What we verify

- **The account email:** confirmed by a link we send.
- **A work email:** an address on the company's domain, confirmed by a link.
- **Company details:** the name, country, sector and other details in the application.
- **The right to represent the company:** confirmed by the person who submits the application.

## How applications are approved

Every application first goes through automatic checks. When all of them clearly pass, the company is approved automatically. When they are not sure, a person decides: they approve the application, return it for changes, or reject it. The result is sent by email.

The automatic checks mainly confirm that the applicant controls a mailbox on the company's domain, that the domain is not new and the website works, and that the company name matches and nobody else holds it here. For Czech companies we compare the details with the ARES register. For companies elsewhere, the company's website must show its name, and the internet archive must hold a copy of one of its pages, more than six months old, that names the company. A registration number on the website proves nothing by itself, because anyone can write it there. An AI also assesses the website. It can only let an application through or send it to a person; it never replaces the other checks. For this we pass the company details from the application and the text of its website, not the applicant's e-mail. The AI runs on Cloudflare (Workers AI); if we move to another provider, we will say so in the privacy policy. The number of automatic approvals per day is limited.

## What visitors see

Each company's page says what its verification rests on:

- **Verified company:** a person approved the application.
- **Verified automatically in the ARES register:** the ARES register confirmed the Czech company's details; the applicant confirmed their right to represent it, and we checked their mailbox on the company's domain automatically.
- **Verified domain:** the company was approved automatically on its domain and long-standing website, without confirmation in a national register.

Verification confirms the company's identity and domain, not its quality or reliability.

## What verification means and does not mean

- A verified company means the platform has completed its checks to the extent described above.
- It is not an independent rating of quality, solvency or performance.
- A verified mailbox alone does not prove the right to act for a company. The applicant therefore always confirms it expressly, and in a manual approval a person assesses it too.

## Logos

A logo appears publicly only after the company confirms it may be shown and a reviewer approves it. Until then, only the company sees it.

## When something is wrong

If we find that details are untrue or that someone applied without the right to, we may reject the application or remove the company from the board. If your company appeared without your knowledge, write to office@origintrophy.com.

## Reporting content

If a company page contains illegal or untrue content, write to office@origintrophy.com with a link and an explanation. We assess every report and tell you the outcome. If we restrict a company's content or profile, we tell the company why and how it can contest it. Point of contact for users and authorities under Regulation (EU) 2022/2065: office@origintrophy.com, in Czech or English.
`,
};

export const POLICY_SLUGS:readonly PolicySlug[]=["commercial","preseason","refunds","verification"];
export function isPolicySlug(slug:string):slug is PolicySlug {
  return (POLICY_SLUGS as readonly string[]).includes(slug);
}
/** The document in Czech for Czech visitors, in English for everyone else. */
export function policySource(slug:PolicySlug,locale:string):{source:string;lang:"cs"|"en"} {
  return locale==="cs"?{source:CS[slug],lang:"cs"}:{source:EN[slug],lang:"en"};
}

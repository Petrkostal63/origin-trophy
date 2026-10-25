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
export const POLICIES_VERSION="2026-10-25";
export type PolicySlug="commercial"|"preseason"|"refunds"|"verification"|"prohibited";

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
- **Doba trvání a zaručené období:** každá potvrzená platba (vstup i navýšení) zajišťuje zobrazení firmy na sponzorovaném žebříčku po dobu 183 dnů od svého potvrzení (zaručené období). Po jeho uplynutí zůstává firma na žebříčku se svou podporou, dokud provozovatel žebříček provozuje, ale bez nároku na vrácení peněz.
- **Ukončení žebříčku provozovatelem:** provozovatel může žebříček nebo celou službu ukončit. Oznámí to e-mailem nejméně 30 dnů předem. U každé platby, jejíž zaručené období ke dni ukončení ještě běží, vrátí poměrnou část: částku platby vynásobenou počtem zbývajících dnů zaručeného období a vydělenou 183, zaokrouhleno dolů na celé centy. Vrací se do 30 dnů od ukončení stejnou cestou, jakou platba přišla. Jiné nároky z ukončení firmě nevznikají.
- **Odebrání firmy:** pokud firma uvedla nepravdivé údaje nebo podstatně porušila tyto podmínky a nenapravila to do 7 dnů od naší výzvy, můžeme ji odebrat a peníze se nevracejí. Pokud firmu přihlásil někdo bez oprávnění, vrátíme nespotřebovanou část plátci, jen požádá-li o to do 30 dnů. Pokud firmu odebereme z jiného důvodu, vrátíme poměrnou část podle předchozího odstavce.
- **Převod provozu:** provozovatel může smlouvu postoupit nástupci, který bude žebříček provozovat za stejných podmínek; firma s tím souhlasí předem. Převod oznámíme e-mailem. Firma, která s ním nesouhlasí, může do 30 dnů od oznámení požádat o vrácení poměrné části podle odstavce o ukončení.
- **Odznak Founding Ten** zůstává, dokud provozovatel žebříček provozuje. Ukončením žebříčku zaniká bez náhrady.
- **Dostupnost a výpadky:** web provozujeme s péčí, ale bez záruky nepřetržité dostupnosti. Výpadky kratší než 72 hodin v kuse a ohlášená údržba se nepovažují za vadu. Pokud žebříček nebo stránka firmy nejsou dostupné déle než 72 hodin v kuse, ať už z naší strany, nebo kvůli našim poskytovatelům (například hostingu nebo platební služby), prodloužíme zaručené období dotčených plateb o celou dobu výpadku. To je jediný nárok z výpadku. Trvalé ukončení služby řeší odstavec o ukončení.
- **Záznamy a chyby v datech:** pro výši podpory a pořadí rozhodují naše záznamy o platbách potvrzených platební službou. Pokud se pořadí nebo podpora zobrazí chybně, opravíme je podle těchto záznamů a žebříček přepočítáme. Dočasně chybné pořadí nezakládá nárok na náhradu, jen na opravu a případné prodloužení podle odstavce o vadách.
- **Vady služby:** chybu v zobrazení nebo započtení podpory nám oznamte na office@origintrophy.com do 30 dnů od doby, kdy jste ji zjistili nebo mohli zjistit. Opravíme ji, a pokud trvala déle než 72 hodin, prodloužíme zaručené období o dobu jejího trvání. Pokud ji opravit nejde, vrátíme poměrnou část podle odstavce o ukončení. K později oznámené vadě nemusíme přihlédnout, ledaže jsme o ní věděli.
- **Vyšší moc:** neodpovídáme za nesplnění způsobené mimořádnou, nepředvídatelnou a nepřekonatelnou překážkou mimo naši kontrolu, například rozsáhlým výpadkem internetu nebo poskytovatelů infrastruktury, kybernetickým útokem, který nešlo rozumně odvrátit, rozhodnutím úřadu, válkou, živelní pohromou nebo vážnou nemocí provozovatele. Po dobu překážky se naše povinnosti odkládají a zaručené období se o ni prodlužuje. Trvá-li překážka déle než 60 dnů, může kterákoli strana smlouvu ukončit e-mailem; vrátíme poměrnou část podle odstavce o ukončení.
- **Odpovědnost:** naše celková odpovědnost za škodu vůči firmě je omezena na částku, kterou nám firma zaplatila za 6 měsíců před událostí, z níž škoda vznikla, nejméně však na 100 €. Neodpovídáme za ušlý zisk, nepřímou škodu, újmu na pověsti ani za obchodní výsledky firmy. Nezaručujeme určitou pozici, návštěvnost, počet zobrazení ani nepřetržitou dostupnost webu. Omezení se nevztahuje na škodu způsobenou úmyslně nebo z hrubé nedbalosti, na újmu na přirozených právech člověka ani na vrácení peněz podle těchto podmínek.
- **Lhůty:** práva ze smlouvy se pro obě strany promlčují za 1 rok ode dne, kdy se oprávněná strana dozvěděla nebo mohla dozvědět o okolnostech rozhodných pro počátek běhu lhůty, nejpozději však za 2 roky ode dne události, z níž právo vzniklo. To neplatí pro práva ze škody způsobené úmyslně nebo z hrubé nedbalosti a pro újmu na přirozených právech člověka; ta se řídí zákonem.
- **Rozhodné právo a soud:** smlouva se řídí právem České republiky. Spory rozhodují soudy České republiky; místně příslušný je soud podle místa podnikání provozovatele. Je-li zákazník spotřebitelem, nepřichází tím o ochranu, kterou mu dává právo jeho bydliště.
- **Vracení peněz:** při vrácení peněz vracíme částku v eurech; poplatky za převod měny ani poplatky bank nevracíme.
- **Neoprávněný spor u banky:** pokud firma u banky rozporuje platbu a spor skončí v náš prospěch, uhradí nám poplatek, který nám za spor účtovala platební služba.
- **Obsah od firmy:** firma odpovídá za údaje, texty a logo, které poskytla, a nahradí nám škodu z nároků třetích osob, které z nich vzniknou.
- **Výjimky z omezení:** omezení v těchto smluvních podmínkách neplatí pro škodu způsobenou úmyslně nebo z hrubé nedbalosti, pro újmu na přirozených právech člověka ani pro vrácení peněz podle těchto podmínek.
- **Změny:** podmínky můžeme změnit pro budoucí platby; změnu oznámíme na webu nejméně 14 dnů předem. Na zaplacené platby se zpětně neuplatní.
- **Komunikace a faktury:** komunikujeme česky nebo anglicky e-mailem. Zpráva odeslaná na e-mail účtu firmy se považuje za doručenou následující pracovní den. Zaplacením souhlasíte se zasíláním faktur v elektronické podobě.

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

Prvních deset firem s potvrzenou vstupní platbou získá odznak Founding Ten. Zůstává po dobu, kdy Origin Trophy žebříček provozuje (ukončením žebříčku zaniká bez náhrady), ledaže se vstupní platba vrátí celá nebo firma prohraje spor o platbu u banky; místo pak zanikne, jako by firma nevstoupila: firmy za ní se posunou a firma může vstoupit znovu. Odznak označuje pořadí vstupu, nikdy výši částky, a nedává žádnou podporu v pořadí.

## Co se zobrazuje

Na žebříčku je název firmy, země, obor a potvrzená podpora. Logo se ukáže až po schválení. Firma má vlastní stránku a kartu ke sdílení.

## Změny

Pravidla můžeme změnit pro budoucí platby. Změnu oznámíme na webu nejméně 14 dnů předem. Na již potvrzené platby se nová pravidla zpětně neuplatní.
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
- **Chyba na naší straně:** pokud se firma po potvrzené platbě na žebříčku vůbec neobjeví a nedokážeme to napravit, vrátíme celou platbu. Ostatní chyby řešíme opravou nebo prodloužením podle smluvních podmínek.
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
- Pokud firma platbu zpochybní u banky, platí dál pravidlo z vrácení plateb: podpora se počítá do rozhodnutí sporu a při výhře firmy se odečte.

## Jak to nahlásit

Pokud vidíš firmu nebo obsah, který tato pravidla porušuje, napiš na office@origintrophy.com.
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
- **Duration and guaranteed period:** each confirmed payment (entry or top-up) secures the company's display on the sponsored board for 183 days from its confirmation (the guaranteed period). After that, the company stays on the board with its support for as long as the operator runs the board, without a right to a refund.
- **Operator ending the board:** the operator may end the board or the whole service, and will announce it by e-mail at least 30 days in advance. For every payment whose guaranteed period is still running on the end date, it refunds a proportionate part: the payment amount multiplied by the remaining days of the guaranteed period and divided by 183, rounded down to whole cents. The refund is made within 30 days of the end, the way the payment came. The company has no other claims arising from the end.
- **Removal:** if a company gave untrue details or materially breached these terms and did not remedy it within 7 days of our notice, we may remove it and no money is refunded. If someone entered the company without authority, we refund the unused part to the payer only if they ask within 30 days. If we remove a company for another reason, we refund a proportionate part as in the previous paragraph.
- **Transfer:** the operator may assign the contract to a successor who will run the board on the same terms; the company consents to this in advance. We will announce a transfer by e-mail. A company that does not agree may, within 30 days of the announcement, ask for a proportionate refund as in the paragraph on ending the board.
- **The Founding Ten badge** stays for as long as the operator runs the board. It ends without compensation when the board ends.
- **Availability and outages:** we run the site with care but without a guarantee of uninterrupted availability. Outages shorter than 72 consecutive hours and announced maintenance are not a defect. If the board or a company's page is unavailable for more than 72 consecutive hours, whether on our side or because of our providers (for example hosting or the payment service), we extend the guaranteed period of the affected payments by the whole outage. That is the only remedy for an outage. A permanent end of the service is covered by the paragraph on ending the board.
- **Records and data errors:** support and position are decided by our records of payments confirmed by the payment service. If a position or support is shown wrongly, we correct it from those records and recalculate the board. A temporarily wrong position gives a right only to correction and, where it applies, an extension under the paragraph on defects, not to compensation.
- **Defects:** tell us about an error in display or in counted support at office@origintrophy.com within 30 days of when you found it or could have found it. We will correct it, and if it lasted more than 72 hours, we extend the guaranteed period by its duration. If it cannot be corrected, we refund a proportionate part as in the paragraph on ending the board. We need not consider a defect reported later, unless we knew of it.
- **Force majeure:** we are not liable for failure caused by an extraordinary, unforeseeable and insurmountable obstacle beyond our control, such as a wide internet or infrastructure-provider outage, a cyber attack that could not reasonably be prevented, an official decision, war, natural disaster or serious illness of the operator. While the obstacle lasts, our obligations are suspended and the guaranteed period is extended by it. If it lasts more than 60 days, either party may end the contract by e-mail; we refund a proportionate part as in the paragraph on ending the board.
- **Liability:** our total liability to a company for damage is limited to the amount the company paid us in the 6 months before the event that caused the damage, but at least €100. We are not liable for lost profit, indirect damage, harm to reputation or the company's business results. We guarantee no particular position, traffic, number of views or uninterrupted availability of the site. This limit does not apply to damage caused intentionally or by gross negligence, to harm to a person's natural rights, or to refunds under these terms.
- **Time limits:** rights under this contract become time-barred for both parties 1 year from the day the entitled party learned or could have learned of the circumstances that start the period, and no later than 2 years from the day of the event that gave rise to the right. This does not apply to rights arising from damage caused intentionally or by gross negligence, or from harm to a person's natural rights; those follow the law.
- **Governing law and courts:** the contract is governed by Czech law. Disputes are decided by the courts of the Czech Republic; the court for the operator's place of business has local jurisdiction. A consumer keeps the protection given by the law of their residence.
- **Refunds:** refunds are made in euro; currency conversion and bank fees are not refunded.
- **Unjustified bank disputes:** if a company disputes a payment with its bank and the dispute is decided in our favour, it reimburses the fee the payment service charged us for the dispute.
- **Content from the company:** the company is responsible for the details, texts and logo it provides and compensates us for third-party claims arising from them.
- **Exceptions to the limits:** the limits in these contract terms do not apply to damage caused intentionally or by gross negligence, to harm to a person's natural rights, or to refunds under these terms.
- **Changes:** we may change these terms for future payments and will announce a change on the site at least 14 days in advance. Changes never apply to payments already made.
- **Communication and invoices:** we communicate in Czech or English by e-mail. A message sent to the company's account e-mail is deemed delivered on the next business day. By paying, you agree to receive invoices electronically.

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

The first ten companies whose entry payments are confirmed receive a Founding Ten badge. It stays for as long as Origin Trophy runs the board (it ends without compensation when the board ends), unless the entry payment is refunded in full or a bank dispute about it is lost; the place then ends as if the company had never entered: the companies after it move up, and the company may enter again. The badge marks the order of entry, never the amount, and gives no ranking credit.

## What is shown

The board shows the company's name, country, sector and confirmed support. A logo appears only once approved. Each company has its own page and a card to share.

## Changes

We may change these rules for future payments and will announce a change on the site at least 14 days in advance. New rules never apply retroactively to confirmed payments.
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
- **An error on our side:** if the company does not appear on the board at all after a confirmed payment and we cannot fix it, we refund the payment in full. Other errors are handled by correction or extension under the contract terms.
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
prohibited:String.raw`
# Prohibited businesses and content

Effective 25 October 2026. The Czech version prevails; this is a translation.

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
- If a company disputes a payment with its bank, the rule in the refund policy still applies: the support counts until the dispute is decided and is removed if the company wins.

## How to report

If you see a company or content that breaks these rules, write to office@origintrophy.com.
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

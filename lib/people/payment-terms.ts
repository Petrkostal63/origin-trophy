/**
 * The payment terms an individual accepts before paying for a place on the
 * People board. Individuals are consumers, so unlike the business terms these
 * keep the statutory 14-day withdrawal in full: a refund within 14 days is
 * given on request without a reason, and it removes the support from the
 * board (lib/preseason/reconcile.ts). Written to match the code: minimum
 * EUR 10 (pricing `people-eur-v1`, migration 0047), daily attempt limit
 * (lib/people/checkout.ts), board rules (lib/people/board.ts).
 *
 * `PERSON_PAYMENT_TERMS_FINAL` stays false until the founder approves the
 * text; until then only Stripe's test environment opens a checkout. A text
 * change needs a new version: the accepted version is recorded per order.
 */
export const PERSON_PAYMENT_TERMS_VERSION="people-2026-10-27-v3";
export const PERSON_PAYMENT_TERMS_FINAL=false;

const EN={
  statement:"I have read the payment terms. I am 18 or over and I pay for my own entry.",
  summary:[
    "Parties. These terms are between Petr Košťál, sole trader, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Czech Republic, operator of Origin Trophy (\"we\"), and you, an adult paying for your own entry on the People board.",
    "Service. You pay for sponsored visibility of your approved public name on the People board: a higher confirmed support total gives a higher sponsored position. It is paid visibility, not a measure of your worth, talent or popularity, and no Games result or trophy can be bought.",
    "Price. At least €10 per payment; you may pay more, and pay again later. Prices are final: we are not registered as a VAT payer in the Czech Republic, so no VAT is added. Each confirmed payment receives an electronic receipt.",
    "Payment. Payment is processed by Stripe. Your position changes only after Stripe confirms the payment; coming back to this site after paying is not a confirmation. At most three unpaid checkout attempts a day.",
    "Your right to withdraw. You may withdraw within 14 days of a payment without giving a reason: write to office@origintrophy.com and we refund that payment in full through Stripe within 14 days. After 14 days, a payment made by mistake, twice, or because of an error on our side is still refunded in full.",
    "Refunds and the board. A refunded or charged-back amount is removed from your support and the board is recalculated.",
    "Your entry. Your name and photo appear only after a person approved them. We remove an entry that impersonates someone, is vulgar or offensive, or breaks the published rules. If we remove it because you deliberately pretended to be someone else or deliberately broke the rules, we tell you why and do not refund the payments for it, beyond what the law requires; you may object by writing to us. If we remove it or its name changes for any other reason, including at your own request, we refund those payments in full, to the original payment method or, if that fails, by bank transfer. Support never moves to another name: payments made under a name count only for that name. None of this affects your right to withdraw within 14 days.",
    "Liability. We provide the board as published and promise no result from visibility. Nothing in these terms limits your rights as a consumer under the law.",
    "Changes. A change of these terms applies only to later payments and is announced on the site in advance.",
    "Law and disputes. Czech law applies, without taking away the protection the law of your country of residence gives you as a consumer. Please write to us first; we answer within 30 days. You may also turn to the Czech Trade Inspection Authority (www.coi.cz) for out-of-court resolution of a consumer dispute.",
    "Contact. Questions, withdrawals and complaints: office@origintrophy.com.",
  ],
};
const CS:typeof EN={
  statement:"Přečetl(a) jsem platební podmínky. Je mi 18 let nebo víc a platím za svůj vlastní zápis.",
  summary:[
    "Strany. Tyto podmínky uzavírá Petr Košťál, podnikatel, IČO 09724184, Kněžská 28, 580 01 Šlapanov, provozovatel Origin Trophy („my“), a ty jako dospělý, který platí za svůj vlastní zápis v žebříčku jednotlivců.",
    "Služba. Platíš za sponzorovanou viditelnost svého schváleného veřejného jména v žebříčku jednotlivců: vyšší celková potvrzená podpora znamená vyšší sponzorovanou pozici. Jde o placenou viditelnost, ne o měřítko tvé hodnoty, talentu ani oblíbenosti; výsledek Games ani trofej koupit nelze.",
    "Cena. Nejméně 10 € za platbu; můžeš zaplatit víc a později znovu. Ceny jsou konečné: nejsme plátci DPH v České republice, DPH se proto nepřičítá. Ke každé potvrzené platbě dostaneš elektronický doklad.",
    "Platba. Platbu zpracovává Stripe. Pozice se změní až poté, co Stripe platbu potvrdí; návrat na web po zaplacení potvrzením není. Nejvýše tři nezaplacené pokusy o platbu za den.",
    "Odstoupení. Od každé platby můžeš do 14 dnů odstoupit bez udání důvodu: napiš na office@origintrophy.com a platbu ti do 14 dnů vrátíme v plné výši přes Stripe. I po 14 dnech vrátíme v plné výši platbu provedenou omylem, dvakrát nebo kvůli chybě na naší straně.",
    "Vrácení a žebříček. Vrácená nebo bankou stornovaná částka se z tvé podpory odečte a žebříček se přepočítá.",
    "Tvůj zápis. Jméno a fotka se zobrazí, až je schválí člověk. Zápis, který se vydává za někoho jiného, je vulgární, urážlivý nebo porušuje zveřejněná pravidla, odstraníme. Pokud ho odstraníme, protože ses vědomě vydával(a) za někoho jiného nebo vědomě porušil(a) pravidla, sdělíme ti důvod a platby za něj nad rámec zákona nevracíme; proti tomu se můžeš ohradit e-mailem. Pokud ho odstraníme nebo se jméno změní z jiného důvodu, i na tvou žádost, platby vrátíme v plné výši, na původní platební metodu, a pokud to nejde, převodem. Podpora nikdy nepřechází na jiné jméno: platby pod jedním jménem se počítají jen pro to jméno. Tvé právo odstoupit do 14 dnů tím není dotčeno.",
    "Odpovědnost. Žebříček poskytujeme tak, jak je zveřejněn, a neslibujeme z viditelnosti žádný výsledek. Nic v těchto podmínkách neomezuje tvá zákonná práva spotřebitele.",
    "Změny. Změna podmínek platí jen pro pozdější platby a oznámíme ji předem na webu.",
    "Právo a spory. Platí české právo, aniž by tě to připravilo o ochranu, kterou ti jako spotřebiteli dává právo země tvého bydliště. Nejdřív nám prosím napiš; odpovíme do 30 dnů. Mimosoudně můžeš spor řešit také u České obchodní inspekce (www.coi.cz).",
    "Kontakt. Dotazy, odstoupení a reklamace: office@origintrophy.com.",
  ],
};
export function personPaymentTermsFor(czech:boolean) { return czech?CS:EN; }

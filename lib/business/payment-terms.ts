/**
 * The payment terms a company accepts before a checkout.
 *
 * Final-candidate text (2026-10-25, v3: broader liability with a per-payment
 * cap, force majeure, content, dispute and final provisions at the founder's request), written to match what the code enforces:
 * entry tiers (lib/preseason/rules.ts launchPricing), the business top-up
 * minimum (BUSINESS_TOPUP_MINIMUM_MINOR), the daily top-up cap
 * (lib/business/topup-cap.ts), the refund policy (lib/legal/policies.ts) and
 * the founding place removed on a full refund or lost dispute
 * (lib/preseason/reconcile.ts). `BUSINESS_PAYMENT_TERMS_FINAL` stays false
 * until the founder approves this version; live mode must not be enabled
 * before it is true. Until then only an `sk_test_` key opens a checkout
 * (lib/business/checkout-runtime.ts, lib/preseason/stripe-test.ts), and the
 * payment step declares that the terms are not final.
 *
 * English only, like the rest of the Business onboarding flow: legal wording is
 * not machine-translated into nineteen languages without a native reviewer.
 * Any change to the text below needs a new version id: an accepted version is
 * recorded per order.
 */
export const BUSINESS_PAYMENT_TERMS_VERSION="2026-10-26-v5";
export const BUSINESS_PAYMENT_TERMS_FINAL=false;

export const BUSINESS_PAYMENT_TERMS_STATEMENT=
  "I have read the payment terms and I am authorised to pay on behalf of this company.";

export const BUSINESS_PAYMENT_TERMS={
  summary:[
    "Parties. These terms are between Petr Košťál, sole trader, IČO 09724184, Kněžská 28, 580 01 Šlapanov, Czech Republic, operator of Origin Trophy (\"we\"), and the company on whose behalf you pay (\"the company\"). Origin Trophy is a business-to-business service: you confirm that you act for the company in the course of its business, not as a consumer.",
    "Service. You pay for sponsored visibility on the Origin Trophy board: a higher confirmed support total gives a higher sponsored position. It is commercial visibility, not an award, a quality rating or a result in any future Games, and no Games result or trophy can be bought. Positions follow the published pre-season rules.",
    "Price. The entry price depends on the order of confirmed entry: €25 for the 1st to 10th company, €50 for the 11th to 100th, €100 from the 101st. You may pay more than the minimum shown, and later top up with at least €10, at most three top-ups in 24 hours. The whole amount paid, excluding any VAT, counts as support for the company's position.",
    "Taxes and invoice. Prices are in euro. We are not registered as a VAT payer in the Czech Republic, so no Czech VAT is added. For a company in another EU country the service is subject to the reverse charge: the company accounts for VAT in its own country. For a company outside the EU, no Czech VAT applies. Each confirmed payment receives an electronic invoice.",
    "Payment and start of service. Payment is processed by Stripe. Your place appears only after Stripe confirms the payment; coming back to this site after paying is not a confirmation. The service starts immediately after confirmation, and as a business purchase there is no 14-day consumer withdrawal period.",
    "Refunds. A payment made by mistake or twice is refunded in full if you write to office@origintrophy.com within 14 days, and an error on our side is refunded in full. Any other request is considered individually. Refunds go back through Stripe.",
    "Refunds, chargebacks and the board. A refunded or charged-back amount is removed from support and the board is recalculated. If the entry payment is refunded in full or a dispute is lost, the company leaves the board and loses its place among the first entries, including the Founding Ten badge; it may enter again.",
    "Founding Ten. The first ten companies whose entry is confirmed receive a Founding Ten badge. It marks the order of entry, gives no ranking credit and stays while the entry stands.",
    "Liability. We provide the board as published and promise no commercial result from visibility, such as customers, sales or reach. As far as the law allows: our liability for a claim is limited to the amount of the payment the claim relates to; we are not liable for lost profit, lost business or other indirect loss; and we are not liable for outages or errors of services we do not control, such as Stripe, the company's bank or the internet. This does not limit liability that the law does not allow to be limited, in particular for intent or gross negligence.",
    "Force majeure. Neither party is liable for a delay or failure caused by events outside its reasonable control, such as natural disasters, war, power or network failures, or acts of authorities. Our obligations resume when the event ends.",
    "The company's content. The company is responsible for the name, logo, texts and links it submits and confirms that it may use them. If a third party claims that this content infringes its rights, the company bears the costs of that claim, and we may hide the content until it is resolved.",
    "Changes. We may change these terms for future payments and announce a change on the site in advance. A change never applies retroactively: each confirmed payment is governed by the version accepted with it.",
    "Law and disputes. These terms and every payment under them are governed by Czech law, in particular the Civil Code (Act No. 89/2012 Coll.), excluding the UN Convention on Contracts for the International Sale of Goods and conflict-of-law rules. Please first write to office@origintrophy.com; we answer within 30 days. A dispute that is not settled is decided by the court of the Czech Republic competent for our place of business.",
    "Final provisions. If a provision is invalid, the rest remains valid and the invalid one is replaced by a valid one closest to its purpose. These terms, together with the published pre-season rules, refund policy and privacy policy, are the whole agreement on payments. For a company outside the Czech Republic the English text of all documents forming this agreement prevails. For a Czech company the Czech text of all of them prevails. Any other translation is for information only.",
    "Contact. Questions, refunds and complaints: office@origintrophy.com.",
  ],
} as const;

/** The same terms in Czech, shown to Czech visitors; for a Czech company this text prevails. Same version. */
export const BUSINESS_PAYMENT_TERMS_STATEMENT_CS=
  "Přečetl(a) jsem platební podmínky a jsem oprávněn(a) platit za tuto firmu.";
export const BUSINESS_PAYMENT_TERMS_CS={
  summary:[
    "Strany. Tyto podmínky uzavírá Petr Košťál, podnikatel, IČO 09724184, Kněžská 28, 580 01 Šlapanov, provozovatel Origin Trophy („my“), a firma, za kterou platíte („firma“). Origin Trophy je služba pro podnikatele: potvrzujete, že jednáte za firmu v rámci jejího podnikání, nikoli jako spotřebitel.",
    "Služba. Platíte za sponzorovanou viditelnost v žebříčku Origin Trophy: vyšší celková potvrzená podpora znamená vyšší sponzorovanou pozici. Jde o komerční viditelnost, ne o ocenění, hodnocení kvality ani výsledek budoucích Games; výsledek Games ani trofej nelze koupit. Pořadí se řídí zveřejněnými pravidly předsezóny.",
    "Cena. Vstupní cena závisí na pořadí potvrzeného vstupu: 25 € pro 1. až 10. firmu, 50 € pro 11. až 100., 100 € od 101. Můžete zaplatit víc než uvedené minimum a později dobít nejméně 10 €, nejvýše třikrát za 24 hodin. Do podpory pro pozici firmy se počítá celá zaplacená částka bez případné DPH.",
    "Daně a faktura. Ceny jsou v eurech. Nejsme plátci DPH v České republice, česká DPH se proto nepřičítá. Pro firmu z jiné země EU se uplatní přenesení daňové povinnosti: DPH odvede firma ve své zemi. Pro firmu mimo EU se česká DPH neuplatní. Ke každé potvrzené platbě vystavíme elektronickou fakturu.",
    "Platba a začátek služby. Platbu zpracovává Stripe. Místo se objeví až poté, co Stripe platbu potvrdí; návrat na tento web po zaplacení potvrzením není. Služba začíná hned po potvrzení a jako nákup podnikatele se na ni nevztahuje 14denní lhůta pro odstoupení spotřebitele.",
    "Vrácení peněz. Platbu provedenou omylem nebo dvakrát vrátíme v plné výši, pokud do 14 dnů napíšete na office@origintrophy.com; chybu na naší straně vrátíme v plné výši. Jiné žádosti posoudíme jednotlivě. Peníze se vracejí přes Stripe.",
    "Vrácení, sporné platby a žebříček. Vrácená nebo bankou stornovaná částka se z podpory odečte a žebříček se přepočítá. Pokud se vstupní platba vrátí celá nebo se spor prohraje, firma žebříček opouští a ztrácí své místo mezi prvními vstupy včetně odznaku Founding Ten; může vstoupit znovu.",
    "Founding Ten. Prvních deset firem s potvrzeným vstupem dostane odznak Founding Ten. Označuje pořadí vstupu, nedává žádnou podporu pro pořadí a platí, dokud vstup trvá.",
    "Odpovědnost. Žebříček poskytujeme tak, jak je zveřejněn, a neslibujeme z viditelnosti žádný obchodní výsledek, například zákazníky, prodeje nebo dosah. V rozsahu, který zákon dovoluje: naše odpovědnost za nárok je omezena částkou platby, které se nárok týká; neodpovídáme za ušlý zisk, ztrátu obchodu ani jinou nepřímou škodu; a neodpovídáme za výpadky ani chyby služeb, které neovládáme, například Stripe, banky firmy nebo internetu. Tím není omezena odpovědnost, kterou zákon omezit nedovoluje, zejména za úmysl nebo hrubou nedbalost.",
    "Vyšší moc. Žádná strana neodpovídá za zpoždění nebo selhání způsobené událostmi mimo její rozumnou kontrolu, jako jsou přírodní katastrofy, válka, výpadky elektřiny nebo sítě či zásahy úřadů. Naše povinnosti se obnoví, jakmile událost skončí.",
    "Obsah firmy. Firma odpovídá za název, logo, texty a odkazy, které zadá, a potvrzuje, že je smí používat. Pokud třetí strana tvrdí, že tento obsah porušuje její práva, nese náklady tohoto nároku firma a obsah můžeme do vyřešení skrýt.",
    "Změny. Tyto podmínky můžeme měnit pro budoucí platby a změnu předem oznámíme na webu. Změna nikdy neplatí zpětně: každá potvrzená platba se řídí verzí, která byla přijata s ní.",
    "Právo a spory. Tyto podmínky a každá platba podle nich se řídí českým právem, zejména občanským zákoníkem (zákon č. 89/2012 Sb.), s vyloučením Úmluvy OSN o smlouvách o mezinárodní koupi zboží a kolizních norem. Nejdřív prosím napište na office@origintrophy.com; odpovíme do 30 dnů. Spor, který se nevyřeší, rozhodne soud České republiky příslušný podle místa našeho podnikání.",
    "Závěrečná ustanovení. Je-li některé ustanovení neplatné, ostatní zůstávají v platnosti a neplatné nahradí platné, které se jeho účelu nejvíce blíží. Tyto podmínky spolu se zveřejněnými pravidly předsezóny, pravidly vrácení peněz a zásadami ochrany osobních údajů tvoří celou dohodu o platbách. Pro firmu mimo Českou republiku má přednost anglické znění všech těchto dokumentů. Pro českou firmu má přednost znění české. Jiné překlady jsou jen pro informaci.",
    "Kontakt. Dotazy, vrácení peněz a stížnosti: office@origintrophy.com.",
  ],
} as const;

/** The terms a visitor reads: Czech for Czech, English for everyone else. */
export function paymentTermsFor(czech:boolean):{summary:readonly string[];statement:string} {
  return czech?{summary:BUSINESS_PAYMENT_TERMS_CS.summary,statement:BUSINESS_PAYMENT_TERMS_STATEMENT_CS}
    :{summary:BUSINESS_PAYMENT_TERMS.summary,statement:BUSINESS_PAYMENT_TERMS_STATEMENT};
}


import type { Locale } from "./locales.ts";
import { HOW_TRANSLATIONS } from "./how-it-works-translations.ts";

/**
 * "How it works" (app/how-it-works/page.tsx): the house rules in plain words,
 * kept where everyone can see them (founder request, 2026-10-15). Every line
 * restates a rule the product already enforces (docs/MASTER_PLAN.md and
 * lib/preseason/rules.ts); nothing here promises more than the code does.
 * Czech and English by hand; the other eighteen (how-it-works-translations.ts)
 * have no native reviewer yet and must follow every change to the English.
 */
export type HowCopy={
  kicker:string;title:string;lede:string;
  principlesTitle:string;principles:readonly {title:string;text:string}[];
  companiesTitle:string;companySteps:readonly {title:string;text:string}[];
  peopleTitle:string;peoplePoints:readonly string[];
  moreTitle:string;terms:string;privacy:string;support:string;commercial:string;
  contact:string;
};

const en:HowCopy={
  kicker:"How it works",
  title:"Short rules. The same for everyone.",
  lede:"Origin Trophy is a world board of companies and people. Here is exactly how a place on it is earned, what it means and what it never means.",
  principlesTitle:"The principles",
  principles:[
    {title:"The order is set by confirmed support",text:"Companies are ordered by their total confirmed promotional support. More support means a higher sponsored position. On a tie, whoever reached the amount first stays ahead."},
    {title:"A sponsored position, not a quality rating",text:"A place on the board is paid commercial visibility. It does not say a company is better, more solvent or more successful than another, and we never present it that way."},
    {title:"Results cannot be bought",text:"Future Origin Games results and the annual trophy are decided only by performance. No payment, support or advertising can buy them."},
    {title:"Every company is checked before it appears",text:"We verify the work email, the company details and the right to represent it. Clear-cut applications are approved automatically; anything uncertain goes to a person. Only then can a company pay and join the board."},
    {title:"Only approved logos are shown",text:"A company's logo appears publicly only after the company confirms it may be shown and a reviewer approves it."},
    {title:"A refund leaves the board too",text:"If a payment is refunded or charged back, the support it brought is removed from the order. The history is kept so every change can be traced."},
    {title:"Founding Ten",text:"The first ten paying companies keep the Founding Ten badge for good. It rewards the order of entry, never the amount, and it is not a position on the board."},
    {title:"The minimum buys entry, not a place",text:"Each entry has a published minimum. It gets a company onto the board; the position is decided only by total confirmed support. Support can be added later."},
    {title:"Advertising is separate",text:"Buying advertising never moves a company on the board. Board support, advertising and future Games are kept in separate records."},
    {title:"Nothing invented",text:"We never show test or demo data as real participation, and never fake activity, payments or partners. What you see on the board is real."},
  ],
  companiesTitle:"For companies, step by step",
  companySteps:[
    {title:"Create an account",text:"Sign up and confirm your email."},
    {title:"Apply for your company",text:"Fill in the company details and verify your work email."},
    {title:"Review",text:"Automatic checks, and a person when they are not sure. You get an email with the result."},
    {title:"Entry",text:"Once approved, pay your entry. Before paying you see the minimum and all conditions."},
    {title:"On the board",text:"Your company appears in its place, with its page, its logo once approved, and a card to share."},
  ],
  peopleTitle:"For people",
  peoplePoints:[
    "You can reserve your public name now, free of charge. Each name can be held by one person only.",
    "The first 100 people to reserve receive the Founding Member badge.",
    "Payments for people open later. We will announce it before it happens; nothing is charged until then.",
  ],
  moreTitle:"The full documents",
  terms:"Participation terms",privacy:"Privacy",support:"How support works",commercial:"Commercial disclosure",
  contact:"Questions? Write to office@origintrophy.com.",
};

const cs:HowCopy={
  kicker:"Jak to funguje",
  title:"Krátká pravidla. Stejná pro všechny.",
  lede:"Origin Trophy je světový žebříček firem a lidí. Tady je přesně popsané, jak se na něj dostat, co místo na něm znamená a co nikdy neznamená.",
  principlesTitle:"Zásady",
  principles:[
    {title:"Pořadí určuje potvrzená podpora",text:"Firmy jsou seřazené podle celkové potvrzené propagační podpory. Vyšší podpora znamená vyšší sponzorovanou pozici. Při shodě zůstává výš ten, kdo částky dosáhl dřív."},
    {title:"Sponzorovaná pozice, ne hodnocení kvality",text:"Místo na žebříčku je placená komerční viditelnost. Neříká, že je firma lepší, solventnější nebo úspěšnější než jiná, a nikdy ho tak nepředstavujeme."},
    {title:"Výsledky se koupit nedají",text:"Budoucí výsledky Origin Games a výroční trofej rozhoduje jen výkon. Žádná platba, podpora ani reklama je nemůže koupit."},
    {title:"Každou firmu před zveřejněním ověříme",text:"Ověříme pracovní e-mail, údaje o firmě a oprávnění ji zastupovat. Jasné přihlášky se schválí automaticky, nejisté posoudí člověk. Teprve potom může firma zaplatit a vstoupit na žebříček."},
    {title:"Zobrazujeme jen schválená loga",text:"Logo firmy se veřejně ukáže až poté, co firma potvrdí, že ho smíme zobrazit, a schválí ho kontrolor."},
    {title:"Vrácená platba odchází i ze žebříčku",text:"Když se platba vrátí nebo je reklamována, podpora z ní se z pořadí odečte. Historie zůstává, aby šla každá změna dohledat."},
    {title:"Founding Ten",text:"Prvních deset platících firem si navždy ponechá odznak Founding Ten. Oceňuje pořadí vstupu, nikdy výši částky, a není to pozice na žebříčku."},
    {title:"Minimum zajistí vstup, ne místo",text:"Každý vstup má zveřejněné minimum. Dostane firmu na žebříček; pozici určuje jen celková potvrzená podpora. Podporu jde kdykoli později navýšit."},
    {title:"Reklama je oddělená",text:"Nákup reklamy firmou na žebříčku nikdy nepohne. Podpora žebříčku, reklama a budoucí Games se vedou v oddělených záznamech."},
    {title:"Nic si nevymýšlíme",text:"Testovací ani ukázková data nikdy neukazujeme jako skutečnou účast a nepředstíráme aktivitu, platby ani partnery. Co vidíš na žebříčku, je skutečné."},
  ],
  companiesTitle:"Pro firmy, krok za krokem",
  companySteps:[
    {title:"Založ si účet",text:"Zaregistruj se a potvrď svůj e-mail."},
    {title:"Přihlas svou firmu",text:"Vyplň údaje o firmě a ověř pracovní e-mail."},
    {title:"Kontrola",text:"Automatické kontroly, a když si nejsou jisté, člověk. Výsledek ti přijde e-mailem."},
    {title:"Vstup",text:"Po schválení zaplatíš vstup. Před platbou uvidíš minimum i všechny podmínky."},
    {title:"Na žebříčku",text:"Tvoje firma se objeví na svém místě, s vlastní stránkou, po schválení s logem a s kartou ke sdílení."},
  ],
  peopleTitle:"Pro jednotlivce",
  peoplePoints:[
    "Své veřejné jméno si můžeš rezervovat už teď, zdarma. Každé jméno může mít jen jeden člověk.",
    "Prvních 100 lidí, kteří si jméno rezervují, získá odznak Founding Member.",
    "Platby pro jednotlivce otevřeme později. Předem to oznámíme; do té doby se nic neplatí.",
  ],
  moreTitle:"Celé dokumenty",
  terms:"Podmínky účasti",privacy:"Ochrana osobních údajů",support:"Jak funguje podpora",commercial:"Obchodní sdělení",
  contact:"Máš otázku? Napiš na office@origintrophy.com.",
};

/** The navigation label, in every language. */
export const HOW_NAV:Record<Locale,string>={en:"How it works",cs:"Jak to funguje",de:"So funktioniert's",fr:"Comment ça marche",
  es:"Cómo funciona",pt:"Como funciona",it:"Come funziona",pl:"Jak to działa",nl:"Hoe het werkt",uk:"Як це працює",
  ru:"Как это работает",tr:"Nasıl çalışır",ar:"كيف يعمل",hi:"यह कैसे काम करता है",bn:"কীভাবে কাজ করে",zh:"运作方式",
  ja:"仕組み",ko:"이용 방법",id:"Cara kerjanya",vi:"Cách hoạt động"};

const COPY:Record<Locale,HowCopy>={en,cs,...HOW_TRANSLATIONS};
/** The page's copy and the language it is written in. */
export function howCopy(locale:Locale):{copy:HowCopy;lang:Locale} {
  return COPY[locale]?{copy:COPY[locale],lang:locale}:{copy:en,lang:"en"};
}

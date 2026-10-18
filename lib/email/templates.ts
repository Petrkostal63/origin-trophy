import { MAIL_TEMPLATE_CATALOG, type MailCategory, type MailTemplateId } from "./template-catalog.ts";
import { mailDirection, resolveMailLocale, SERVICE_MAIL_FOOTER, type MailLocale } from "./mail-locales.ts";
import { localizedLaunchCriticalParts, type MailParts } from "./launch-critical-locales.ts";
import { localizedRemainingParts, remainingMarketingFooter } from "./remaining-locales.ts";
import { renderLetter, safeHref } from "./layout.ts";
export type { MailTemplateId } from "./template-catalog.ts";
export { escapeHtml } from "./layout.ts";

/**
 * Transactional mail templates: versioned, rendered to HTML and plain text.
 *
 * - Every template carries a version, returned with the rendered message, so a
 *   sent message can be traced to the exact wording that produced it.
 * - Every interpolated value is escaped for HTML. Links are built by the caller
 *   from `mailAppUrl` (a trusted origin) and are escaped as attributes too.
 * - Only the bundled inline mark; no remote images, tracking pixels, stylesheets or scripts.
 * - A rendered mail depends only on its data, never on the clock. A retry of a
 *   send must repeat the request byte for byte, because the provider honours a
 *   reused idempotency key only for the same body. So a link's expiry is a
 *   fixed moment ("expires on September 24, 2026 at 9:00 AM UTC"), not a
 *   countdown ("expires in 58 minutes") that would change between attempts.
 * - Account and security mail stays plain and calm: someone reading a reset or
 *   a "password changed" notice may be worried, so there is no wit here. Czech
 *   speaks as "ty", like the rest of the site, and is written gender-neutral.
 * - English is the canonical fallback. Locale coverage is template-specific:
 *   a translation is rendered only after that exact template is marked reviewed
 *   in the canonical catalogue. All 23 templates cover all 20 product locales.
 *   Unknown locale tags still resolve to canonical English.
 */

export type { MailLocale } from "./mail-locales.ts";
export { resolveMailLocale } from "./mail-locales.ts";

/** Every rendered message records the version from the one canonical catalogue. */
export const MAIL_TEMPLATE_VERSIONS:Readonly<Record<MailTemplateId,string>>=Object.freeze(
  Object.fromEntries(Object.entries(MAIL_TEMPLATE_CATALOG).map(([id,spec])=>[id,spec.version]))
) as Readonly<Record<MailTemplateId,string>>;

/** A single-use link mail: where the link goes and when it stops working. */
type LinkMail={link:string;expiresAt:number};
type ApplicationMail={companyName:string;link:string};
type PaymentMail=ApplicationMail&{amount:string};
type RankingMail=ApplicationMail&{position:number};

export type MailTemplateData={
  email_verification:LinkMail;
  account_verified_welcome:{link:string};
  password_reset:LinkMail;
  security_password_changed:{changedAt:number;resetLink:string};
  work_email_verification:LinkMail;
  work_email_verified:ApplicationMail;
  application_received:ApplicationMail;
  application_changes_requested:ApplicationMail&{notes:string};
  application_approved:ApplicationMail;
  application_rejected:ApplicationMail;
  brand_asset_approved:ApplicationMail;
  brand_asset_rejected:ApplicationMail&{notes:string};
  payment_confirmed:PaymentMail;
  payment_failed:PaymentMail;
  payment_refunded:PaymentMail;
  support_topup_confirmed:PaymentMail;
  ranking_overtaken:RankingMail;
  ranking_entered_top_three:RankingMail;
  ranking_new_number_one:RankingMail;
  ranking_left_top_three:RankingMail;
  support_request_received:{reference:string;link:string};
  newsletter_confirmation:LinkMail;
  newsletter_welcome:{preferencesLink:string};
};

export type RenderedMail={
  templateId:MailTemplateId;templateVersion:string;locale:MailLocale;subject:string;text:string;html:string;
};

/**
 * Locale selection is template-specific. Requesting Czech for a template that
 * has not been reviewed in Czech renders canonical English and labels the
 * message as English rather than pretending a partial translation exists.
 */
export function resolveMailLocaleForTemplate(id:MailTemplateId,value:string|null|undefined):MailLocale {
  const requested=resolveMailLocale(value);
  return (MAIL_TEMPLATE_CATALOG[id].reviewedLocales as readonly string[]).includes(requested)
    ?requested:"en";
}

/** One mail, before rendering: a heading, paragraphs, an optional action, then what follows it. */
type Parts=MailParts;

const MARKETING_FOOTER={
  en:"You receive this because you asked for Origin Trophy updates. Use the link above to manage your email preferences or unsubscribe.",
  cs:"Tenhle e-mail dostáváš na základě svého přihlášení k novinkám Origin Trophy. Odkazem výše můžeš upravit nastavení e-mailů nebo odběr zrušit.",
};

function footerFor(id:MailTemplateId,locale:MailLocale):string {
  return MAIL_TEMPLATE_CATALOG[id].delivery==="marketing"?(remainingMarketingFooter(locale)??MARKETING_FOOTER[locale==="cs"?"cs":"en"]):SERVICE_MAIL_FOOTER[locale];
}

/** An absolute moment, in UTC and said so, since the reader's time zone is unknown. */
function moment(locale:MailLocale,at:number):string {
  return new Intl.DateTimeFormat(locale,{dateStyle:"long",timeStyle:"short",timeZone:"UTC"}).format(at)+" UTC";
}

/** Keeps a user-supplied name on one line and within reason for a subject. */
function oneLine(value:string,max=120):string {
  // \s covers CR and LF, so no line break can survive into a header.
  const flat=value.replace(/\s+/g," ").trim();
  return flat.length>max?flat.slice(0,max-1)+"…":flat;
}

/**
 * The kicker over each heading, by category, in the languages it has been
 * written in. Any other locale goes without one rather than borrow English.
 */
const KICKERS:Partial<Record<MailLocale,Readonly<Record<MailCategory,string>>>>={
  en:{account_security:"Your account",business_verification:"Company verification",business_review:"Your application",
    brand:"Your logo",payment:"Payment",support:"Support",ranking:"Sponsored ranking",contact:"Your message",newsletter:"Updates"},
  cs:{account_security:"Tvůj účet",business_verification:"Ověření firmy",business_review:"Přihláška firmy",
    brand:"Logo firmy",payment:"Platba",support:"Podpora",ranking:"Sponzorovaný žebříček",contact:"Tvoje zpráva",newsletter:"Novinky"},
};

/**
 * English and Czech wording. The voice is the site's: short, sure of itself,
 * never loud (no "!"), and Czech as "ty", gender-neutral. Account and security
 * mail stays calm and plain. Money and ranking mail keeps its exact meaning:
 * only confirmed eligible support counts, and a sponsored position is paid
 * visibility, never a verdict on quality.
 */
function parts(id:MailTemplateId,locale:MailLocale,data:MailTemplateData[MailTemplateId]):Parts {
  const localized=localizedLaunchCriticalParts(id,locale,data,oneLine)
    ??localizedRemainingParts(id,locale,data,oneLine);
  if(localized)return localized;
  const cs=locale==="cs";
  switch(id) {
    case "email_verification": {
      const d=data as LinkMail;
      return cs?{
        subject:"Jsi to ty? Potvrď svůj e-mail",heading:"Jsi to ty?",
        paragraphs:[`Potvrď jedním klikem, že tahle adresa patří tobě. Odkaz funguje jednou a vyprší ${moment(locale,d.expiresAt)}.`],
        action:{label:"Potvrdit e-mail",href:d.link},
        after:["Pokud účet v Origin Trophy není tvůj, e-mail klidně ignoruj. Bez kliknutí se nic nestane."],
      }:{
        subject:"Is this you? Confirm your email",heading:"Is this you?",
        paragraphs:[`Confirm with one click that this address belongs to you. The link works once and expires on ${moment(locale,d.expiresAt)}.`],
        action:{label:"Confirm email",href:d.link},
        after:["If this Origin Trophy account isn't yours, simply ignore this email. Nothing happens without the click."],
      };
    }
    case "account_verified_welcome": {
      const d=data as MailTemplateData["account_verified_welcome"];
      return cs?{
        subject:"Vítej v Origin Trophy",heading:"Tvoje místo je připravené.",
        paragraphs:["E-mail je potvrzený a účet je tvůj. Vítej v Origin Trophy.",
          "Všechno důležité najdeš na stránce účtu. Pokračuj, kdy se ti to hodí."],
        action:{label:"Otevřít účet",href:d.link},after:[],
      }:{
        subject:"Welcome to Origin Trophy",heading:"Your place is ready.",
        paragraphs:["Your email is confirmed and the account is yours. Welcome to Origin Trophy.",
          "Everything that matters is on your account page. Carry on whenever it suits you."],
        action:{label:"Open your account",href:d.link},after:[],
      };
    }
    case "work_email_verified": {
      const d=data as ApplicationMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Ověřeno: ${name}`,heading:"Ověřeno.",
        paragraphs:[`Pracovní e-mail pro ${name} je potvrzený. Přihláška může jít dál.`],
        action:{label:"Pokračovat v přihlášce",href:d.link},after:[],
      }:{
        subject:`Verified: ${name}`,heading:"Verified.",
        paragraphs:[`The work email for ${name} is confirmed. Your application can move on.`],
        action:{label:"Continue your application",href:d.link},after:[],
      };
    }
    case "brand_asset_approved": {
      const d=data as ApplicationMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Logo schváleno: ${name}`,heading:"Logo prošlo.",
        paragraphs:[`Logo firmy ${name} je schválené.`,
          "Podle stavu zveřejnění se teď může objevit na veřejných stránkách firmy v Origin Trophy."],
        action:{label:"Otevřít přihlášku",href:d.link},after:[],
      }:{
        subject:`Logo approved: ${name}`,heading:"Logo approved.",
        paragraphs:[`The logo for ${name} is approved.`,
          "Depending on the company's publication state, it may now appear on its public Origin Trophy pages."],
        action:{label:"Open your application",href:d.link},after:[],
      };
    }
    case "brand_asset_rejected": {
      const d=data as MailTemplateData["brand_asset_rejected"];const name=oneLine(d.companyName);
      return cs?{
        subject:`Logo potřebuje úpravu: ${name}`,heading:"Logo potřebuje úpravu.",
        paragraphs:[`Logo firmy ${name} tentokrát neprošlo. Kontrola k němu napsala:`],
        quote:d.notes,action:{label:"Nahrát nové logo",href:d.link},
        after:["Nové logo nahraješ přímo v přihlášce."],
      }:{
        subject:`Logo needs attention: ${name}`,heading:"Your logo needs a change.",
        paragraphs:[`The logo for ${name} wasn't approved this time. The reviewer wrote:`],
        quote:d.notes,action:{label:"Upload a new logo",href:d.link},
        after:["You can upload a new logo right in your application."],
      };
    }
    case "payment_confirmed": {
      const d=data as PaymentMail;const name=oneLine(d.companyName);const amount=oneLine(d.amount,40);
      return cs?{
        subject:`Platba potvrzena: ${name}`,heading:"Platba dorazila.",
        paragraphs:[`Potvrdili jsme platbu ${amount} pro ${name}. Děkujeme.`,
          "Do sponzorovaného pořadí se započítává pouze potvrzená způsobilá podpora."],
        action:{label:"Otevřít Business",href:d.link},after:[],
      }:{
        subject:`Payment confirmed: ${name}`,heading:"Payment received.",
        paragraphs:[`We've confirmed a payment of ${amount} for ${name}. Thank you.`,
          "Only confirmed eligible support counts towards the sponsored ranking."],
        action:{label:"Open Business",href:d.link},after:[],
      };
    }
    case "payment_failed": {
      const d=data as PaymentMail;const name=oneLine(d.companyName);const amount=oneLine(d.amount,40);
      return cs?{
        subject:`Platba nebyla potvrzena: ${name}`,heading:"Platba neprošla.",
        paragraphs:[`Platba ${amount} pro ${name} nebyla potvrzena.`,
          "Do sponzorovaného pořadí se za ni nic nepřipsalo."],
        action:{label:"Zkusit platbu znovu",href:d.link},
        after:["Chceš to zkusit znovu? Vrať se do Origin Trophy a spusť novou platbu."],
      }:{
        subject:`Payment not confirmed: ${name}`,heading:"The payment didn't go through.",
        paragraphs:[`A payment of ${amount} for ${name} was not confirmed.`,
          "Nothing was added to the sponsored ranking for it."],
        action:{label:"Try payment again",href:d.link},
        after:["Want to try again? Return to Origin Trophy and start a new payment."],
      };
    }
    case "payment_refunded": {
      const d=data as PaymentMail;const name=oneLine(d.companyName);const amount=oneLine(d.amount,40);
      return cs?{
        subject:`Vrácení platby zaznamenáno: ${name}`,heading:"Vrácení zaznamenáno.",
        paragraphs:[`Zaznamenali jsme vrácení ${amount} pro ${name}.`,
          "Způsobilá podpora spojená s vrácenou částkou se odebírá, takže se sponzorované pořadí může přepočítat."],
        action:{label:"Otevřít Business",href:d.link},after:[],
      }:{
        subject:`Refund recorded: ${name}`,heading:"Refund recorded.",
        paragraphs:[`We've recorded a refund of ${amount} for ${name}.`,
          "Eligible support tied to the refunded amount is removed, so the sponsored ranking may recalculate."],
        action:{label:"Open Business",href:d.link},after:[],
      };
    }
    case "support_topup_confirmed": {
      const d=data as PaymentMail;const name=oneLine(d.companyName);const amount=oneLine(d.amount,40);
      return cs?{
        subject:`Podpora připsána: ${name}`,heading:"Podpora je připsaná.",
        paragraphs:[`Pro ${name} jsme připsali potvrzenou podporu ${amount}.`,
          "Sponzorované pořadí počítá jen s potvrzenou způsobilou podporou."],
        action:{label:"Zobrazit žebříček",href:d.link},after:[],
      }:{
        subject:`Support added: ${name}`,heading:"Support added.",
        paragraphs:[`We've added confirmed support of ${amount} for ${name}.`,
          "The sponsored ranking counts confirmed eligible support only."],
        action:{label:"View the ranking",href:d.link},after:[],
      };
    }
    case "ranking_overtaken": {
      const d=data as RankingMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Změna pořadí: ${name} je na ${d.position}. místě`,heading:"Někdo se posunul před tebe.",
        paragraphs:[`${name} je teď na ${d.position}. místě ve svém sponzorovaném žebříčku.`,
          "Pořadí se mění, když potvrzená způsobilá podpora nebo vrácení platby změní žebříček."],
        action:{label:"Zobrazit žebříček",href:d.link},after:[],
      }:{
        subject:`Ranking update: ${name} is now #${d.position}`,heading:"Someone moved ahead.",
        paragraphs:[`${name} is now #${d.position} in its sponsored ranking.`,
          "Positions move whenever confirmed eligible support or a refund changes the board."],
        action:{label:"View the ranking",href:d.link},after:[],
      };
    }
    case "ranking_entered_top_three": {
      const d=data as RankingMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`${name} je v první trojici`,heading:"Mezi prvními třemi.",
        paragraphs:[`${name} je teď na ${d.position}. místě, v první trojici svého sponzorovaného žebříčku.`,
          "Sponzorované pořadí odráží potvrzenou způsobilou propagační podporu, nikoli hodnocení kvality."],
        action:{label:"Zobrazit žebříček",href:d.link},after:[],
      }:{
        subject:`${name} is in the top three`,heading:"Top three.",
        paragraphs:[`${name} is now #${d.position}, inside the top three of its sponsored ranking.`,
          "Sponsored positions reflect confirmed eligible promotional support, not a judgement of quality."],
        action:{label:"View the ranking",href:d.link},after:[],
      };
    }
    case "ranking_new_number_one": {
      const d=data as RankingMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`${name} je na prvním místě`,heading:"První místo.",
        paragraphs:[`${name} je teď na prvním místě ve svém sponzorovaném žebříčku.`,
          "Pořadí odráží potvrzenou způsobilou propagační podporu podle současných pravidel žebříčku."],
        action:{label:"Zobrazit žebříček",href:d.link},after:[],
      }:{
        subject:`${name} is #1`,heading:"Number one.",
        paragraphs:[`${name} is now #1 in its sponsored ranking.`,
          "The position reflects confirmed eligible promotional support under the current ranking rules."],
        action:{label:"View the ranking",href:d.link},after:[],
      };
    }
    case "ranking_left_top_three": {
      const d=data as RankingMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Změna pořadí: ${name}`,heading:"Mimo první trojici.",
        paragraphs:[`${name} je teď na ${d.position}. místě a už není v první trojici.`,
          "Sponzorované pořadí se mění, když potvrzená způsobilá podpora nebo vrácené platby změní žebříček."],
        action:{label:"Zobrazit žebříček",href:d.link},after:[],
      }:{
        subject:`Ranking update: ${name}`,heading:"Out of the top three.",
        paragraphs:[`${name} is now #${d.position} and no longer in the top three.`,
          "Sponsored positions move whenever confirmed eligible support or refunds change the board."],
        action:{label:"View the ranking",href:d.link},after:[],
      };
    }
    case "support_request_received": {
      const d=data as MailTemplateData["support_request_received"];
      return cs?{
        subject:`Zprávu máme: ${oneLine(d.reference,60)}`,heading:"Zpráva dorazila.",
        paragraphs:[`Díky za zprávu. Její číslo je ${oneLine(d.reference,60)}.`,
          "Někdo z naší podpory si ji přečte a odpoví ti."],
        action:{label:"Otevřít Origin Trophy",href:d.link},after:[],
      }:{
        subject:`We received your message: ${oneLine(d.reference,60)}`,heading:"Message received.",
        paragraphs:[`Thank you for writing. Your reference is ${oneLine(d.reference,60)}.`,
          "A person from our support team will reply once they've read it."],
        action:{label:"Open Origin Trophy",href:d.link},after:[],
      };
    }
    case "newsletter_confirmation": {
      const d=data as LinkMail;
      return cs?{
        subject:"Potvrď odběr novinek Origin Trophy",heading:"Ještě jeden klik.",
        paragraphs:["Přišla od tebe žádost o novinky Origin Trophy.",
          `Potvrď ji odkazem níže. Funguje jednou a vyprší ${moment(locale,d.expiresAt)}.`],
        action:{label:"Potvrdit odběr novinek",href:d.link},
        after:["Pokud žádost není od tebe, e-mail ignoruj. Bez potvrzení odběr novinek nezapneme."],
      }:{
        subject:"Confirm Origin Trophy updates",heading:"One more click.",
        paragraphs:["You asked for Origin Trophy updates.",
          `Confirm with the link below. It works once and expires on ${moment(locale,d.expiresAt)}.`],
        action:{label:"Confirm updates",href:d.link},
        after:["If you didn't ask for them, ignore this email and nothing will be subscribed."],
      };
    }
    case "newsletter_welcome": {
      const d=data as MailTemplateData["newsletter_welcome"];
      return cs?{
        subject:"Odběr novinek Origin Trophy je potvrzený",heading:"Jsi u toho.",
        paragraphs:["Tvůj odběr novinek Origin Trophy je potvrzený.",
          "Budeme ti posílat zprávy o produktu a spuštění, odděleně od servisních a bezpečnostních e-mailů."],
        action:{label:"Upravit nastavení e-mailů",href:d.preferencesLink},after:[],
      }:{
        subject:"You're subscribed to Origin Trophy updates",heading:"You're in.",
        paragraphs:["Your subscription to Origin Trophy updates is confirmed.",
          "We'll use it for product and launch news, kept apart from service and security emails."],
        action:{label:"Manage email preferences",href:d.preferencesLink},after:[],
      };
    }
    case "password_reset": {
      const d=data as LinkMail;
      return cs?{
        subject:"Obnova hesla",heading:"Nastav si nové heslo.",
        paragraphs:["K tvému účtu v Origin Trophy přišla žádost o obnovu hesla, nebo se někdo pokusil s tímto e-mailem znovu zaregistrovat. Účet už máš: přihlas se, nebo si tady nastav nové heslo.",
          `Odkaz funguje jednou a vyprší ${moment(locale,d.expiresAt)}.`],
        action:{label:"Nastavit nové heslo",href:d.link},
        after:["Pokud žádost není od tebe, e-mail ignoruj. Heslo zůstává beze změny."],
      }:{
        subject:"Reset your password",heading:"Choose a new password.",
        paragraphs:["We received a request to reset the password for your Origin Trophy account, or someone tried to sign up again with this email. You already have an account: sign in, or choose a new password here.",
          `The link works once and expires on ${moment(locale,d.expiresAt)}.`],
        action:{label:"Choose a new password",href:d.link},
        after:["If it wasn't you, ignore this email. Your password stays as it is."],
      };
    }
    case "work_email_verification": {
      const d=data as LinkMail;
      return cs?{
        subject:"Potvrď, že za firmou stojíš ty",heading:"Potvrď pracovní e-mail.",
        paragraphs:["Jedním klikem potvrdíš, že tahle pracovní schránka patří tobě. Tak víme, že za přihláškou firmy v Origin Trophy stojíš opravdu ty.",
          `Odkaz funguje jednou a vyprší ${moment(locale,d.expiresAt)}.`],
        action:{label:"Potvrdit pracovní e-mail",href:d.link},
        after:["Pokud přihláška firmy v Origin Trophy není tvoje, e-mail ignoruj."],
      }:{
        subject:"Confirm it's you behind the company",heading:"Confirm your work email.",
        paragraphs:["One click confirms that this work mailbox belongs to you, so we know it really is you behind your company's application on Origin Trophy.",
          `The link works once and expires on ${moment(locale,d.expiresAt)}.`],
        action:{label:"Confirm work email",href:d.link},
        after:["If you didn't start a company application on Origin Trophy, ignore this email."],
      };
    }
    case "security_password_changed": {
      const d=data as MailTemplateData["security_password_changed"];
      return cs?{
        subject:"Heslo bylo změněno",heading:"Heslo je změněné.",
        paragraphs:[`Heslo k tvému účtu v Origin Trophy se změnilo ${moment(locale,d.changedAt)}. Všechna ostatní přihlášení jsme ukončili.`,
          "Pokud to byla tvoje změna, nemusíš nic dělat."],
        action:{label:"Obnovit heslo",href:d.resetLink},
        after:["Pokud o změně nevíš, hned si heslo obnov a odpověz na tenhle e-mail. Pomůžeme ti."],
      }:{
        subject:"Your password was changed",heading:"Your password was changed.",
        paragraphs:[`The password for your Origin Trophy account was changed on ${moment(locale,d.changedAt)}. We signed out every other session.`,
          "If you made this change, there's nothing else to do."],
        action:{label:"Reset password",href:d.resetLink},
        after:["If it wasn't you, reset your password now and reply to this email. We'll help."],
      };
    }
    case "application_received": {
      const d=data as ApplicationMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Přihláška je u nás: ${name}`,heading:"Máme ji.",
        paragraphs:[`Přihláška firmy ${name} dorazila. Než se cokoli zveřejní, přečte ji člověk.`,
          "Ozveme se, jakmile bude rozhodnuto nebo budeme mít otázku."],
        action:{label:"Otevřít přihlášku",href:d.link},after:[],
      }:{
        subject:`We have your application: ${name}`,heading:"It's in.",
        paragraphs:[`The application for ${name} has arrived. A person reads it before anything is published.`,
          "We'll be in touch as soon as there's a decision or a question."],
        action:{label:"Open your application",href:d.link},after:[],
      };
    }
    case "application_changes_requested": {
      const d=data as MailTemplateData["application_changes_requested"];const name=oneLine(d.companyName);
      return cs?{
        subject:`Přihláška potřebuje úpravy: ${name}`,heading:"Ještě pár úprav.",
        paragraphs:[`U přihlášky firmy ${name} prosíme o pár úprav:`],quote:d.notes,
        action:{label:"Upravit přihlášku",href:d.link},after:["Uprav přihlášku, pošli ji znovu a my se na ni podíváme."],
      }:{
        subject:`Your application needs changes: ${name}`,heading:"A few changes, please.",
        paragraphs:[`We'd like a few changes to the application for ${name}:`],quote:d.notes,
        action:{label:"Edit your application",href:d.link},after:["Update the application, send it again, and we'll take another look."],
      };
    }
    case "application_approved": {
      const d=data as ApplicationMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Schváleno: ${name}`,heading:"Schváleno.",
        paragraphs:[`Přihláška firmy ${name} je schválená.`,"Další krok už na tebe čeká v přihlášce."],
        action:{label:"Pokračovat v přihlášce",href:d.link},after:[],
      }:{
        subject:`Approved: ${name}`,heading:"Approved.",
        paragraphs:[`The application for ${name} is approved.`,"Your next step is already waiting in your application."],
        action:{label:"Continue your application",href:d.link},after:[],
      };
    }
    case "application_rejected": {
      const d=data as ApplicationMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Rozhodnutí o přihlášce: ${name}`,heading:"Přihláška nebyla schválena.",
        paragraphs:[`Přihláška firmy ${name} tentokrát schválená nebyla.`,"Máš otázky? Stačí odpovědět na tenhle e-mail."],
        action:{label:"Otevřít přihlášku",href:d.link},after:[],
      }:{
        subject:`Decision on your application: ${name}`,heading:"Not approved this time.",
        paragraphs:[`The application for ${name} was not approved.`,"Questions? Just reply to this email."],
        action:{label:"Open your application",href:d.link},after:[],
      };
    }
  }
}

function renderText(id:MailTemplateId,p:Parts,locale:MailLocale):string {
  const blocks=[p.heading,...p.paragraphs];
  if(p.quote)blocks.push(p.quote.split(/\r?\n/).map(line=>`> ${line}`).join("\n"));
  if(p.action)blocks.push(`${p.action.label}:\n${safeHref(p.action.href)}`);
  blocks.push(...p.after,`--\nOrigin Trophy\n${footerFor(id,locale)}`);
  return blocks.join("\n\n")+"\n";
}

/** The words, set in the house letter (layout.ts). */
function renderHtml(id:MailTemplateId,p:Parts,locale:MailLocale):string {
  return renderLetter({lang:locale,dir:mailDirection(locale),subject:p.subject,
    kicker:KICKERS[locale]?.[MAIL_TEMPLATE_CATALOG[id].category],heading:p.heading,
    paragraphs:p.paragraphs,quote:p.quote,action:p.action,after:p.after,footer:footerFor(id,locale)});
}

export function renderMail<T extends MailTemplateId>(id:T,locale:string|null|undefined,data:MailTemplateData[T]):RenderedMail {
  const resolved=resolveMailLocaleForTemplate(id,locale);
  const p=parts(id,resolved,data);
  return {templateId:id,templateVersion:MAIL_TEMPLATE_VERSIONS[id],locale:resolved,
    subject:oneLine(p.subject,180),text:renderText(id,p,resolved),html:renderHtml(id,p,resolved)};
}

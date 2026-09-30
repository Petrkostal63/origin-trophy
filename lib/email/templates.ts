import { MAIL_TEMPLATE_CATALOG, type MailTemplateId } from "./template-catalog.ts";
import { mailDirection, resolveMailLocale, SERVICE_MAIL_FOOTER, type MailLocale } from "./mail-locales.ts";
import { localizedLaunchCriticalParts, type MailParts } from "./launch-critical-locales.ts";
export type { MailTemplateId } from "./template-catalog.ts";

/**
 * Transactional mail templates: versioned, rendered to HTML and plain text.
 *
 * - Every template carries a version, returned with the rendered message, so a
 *   sent message can be traced to the exact wording that produced it.
 * - Every interpolated value is escaped for HTML. Links are built by the caller
 *   from `mailAppUrl` (a trusted origin) and are escaped as attributes too.
 * - No images, tracking pixels, external stylesheets or scripts.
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
 *   in the canonical catalogue. Otherwise the whole mail stays English.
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

const MARKETING_FOOTER=
  "You receive this because you asked for Origin Trophy updates. Use the link above to manage your email preferences or unsubscribe.";

function footerFor(id:MailTemplateId,locale:MailLocale):string {
  return MAIL_TEMPLATE_CATALOG[id].delivery==="marketing"?MARKETING_FOOTER:SERVICE_MAIL_FOOTER[locale];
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

function parts(id:MailTemplateId,locale:MailLocale,data:MailTemplateData[MailTemplateId]):Parts {
  const localized=localizedLaunchCriticalParts(id,locale,data,oneLine);
  if(localized)return localized;
  const cs=locale==="cs";
  switch(id) {
    case "email_verification": {
      const d=data as LinkMail;
      return cs?{
        subject:"Potvrď svou e-mailovou adresu",heading:"Potvrď svou e-mailovou adresu",
        paragraphs:[`Otevři odkaz a potvrď, že tahle adresa patří tobě. Funguje jednou a vyprší ${moment(locale,d.expiresAt)}.`],
        action:{label:"Potvrdit e-mail",href:d.link},
        after:["Pokud účet v Origin Trophy nepatří tobě, tenhle e-mail ignoruj. Bez odkazu se nic nestane."],
      }:{
        subject:"Confirm your email address",heading:"Confirm your email address",
        paragraphs:[`Open the link to confirm that this address belongs to you. It works once and expires on ${moment(locale,d.expiresAt)}.`],
        action:{label:"Confirm email address",href:d.link},
        after:["If you did not create an Origin Trophy account, ignore this email. Nothing happens without the link."],
      };
    }
    case "account_verified_welcome": {
      const d=data as MailTemplateData["account_verified_welcome"];
      return cs?{
        subject:"Vítej v Origin Trophy",heading:"Tvůj účet je připravený",
        paragraphs:["Tvoje e-mailová adresa je potvrzená. Vítej v Origin Trophy.",
          "Účet je připravený. Kdykoli můžeš pokračovat ze stránky svého účtu."],
        action:{label:"Otevřít účet",href:d.link},after:[],
      }:{
        subject:"Welcome to Origin Trophy",heading:"Your account is ready",
        paragraphs:["Your email address is confirmed. Welcome to Origin Trophy.",
          "Your account is ready. Continue from your account page whenever you are ready."],
        action:{label:"Open your account",href:d.link},after:[],
      };
    }
    case "work_email_verified": {
      const d=data as ApplicationMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Pracovní e-mail potvrzen: ${name}`,heading:"Pracovní e-mail potvrzen",
        paragraphs:[`Pracovní e-mail pro ${name} byl potvrzen.`,
          "Můžeš pokračovat v Business přihlášce."],
        action:{label:"Otevřít přihlášku",href:d.link},after:[],
      }:{
        subject:`Work email confirmed: ${name}`,heading:"Work email confirmed",
        paragraphs:[`The work email for ${name} has been confirmed.`,
          "You can continue the Business application."],
        action:{label:"Open your application",href:d.link},after:[],
      };
    }
    case "brand_asset_approved": {
      const d=data as ApplicationMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Logo schváleno: ${name}`,heading:"Tvoje logo bylo schváleno",
        paragraphs:[`Nahrané logo pro ${name} bylo schváleno.`,
          "Podle aktuálního stavu zveřejnění se teď může zobrazit na veřejných plochách Origin Trophy této firmy."],
        action:{label:"Otevřít přihlášku",href:d.link},after:[],
      }:{
        subject:`Logo approved: ${name}`,heading:"Your logo was approved",
        paragraphs:[`The submitted logo for ${name} was approved.`,
          "It may now appear on the company's public Origin Trophy surfaces according to the current publication state."],
        action:{label:"Open your application",href:d.link},after:[],
      };
    }
    case "brand_asset_rejected": {
      const d=data as MailTemplateData["brand_asset_rejected"];const name=oneLine(d.companyName);
      return cs?{
        subject:`Logo potřebuje úpravu: ${name}`,heading:"Tvoje logo nebylo schváleno",
        paragraphs:[`Nahrané logo pro ${name} nebylo schváleno. Kontrola zanechala tuto poznámku:`],
        quote:d.notes,action:{label:"Otevřít přihlášku",href:d.link},
        after:["V Business přihlášce můžeš nahrát nové logo."],
      }:{
        subject:`Logo needs attention: ${name}`,heading:"Your logo was not approved",
        paragraphs:[`The submitted logo for ${name} was not approved. The reviewer left this note:`],
        quote:d.notes,action:{label:"Open your application",href:d.link},
        after:["You can submit a replacement logo from the Business application."],
      };
    }
    case "payment_confirmed": {
      const d=data as PaymentMail;const name=oneLine(d.companyName);const amount=oneLine(d.amount,40);
      return cs?{
        subject:`Platba potvrzena: ${name}`,heading:"Platba potvrzena",
        paragraphs:[`Potvrdili jsme platbu ${amount} pro ${name}.`,
          "Do sponzorovaného pořadí se započítává pouze potvrzená způsobilá podpora."],
        action:{label:"Otevřít Business",href:d.link},after:[],
      }:{
        subject:`Payment confirmed: ${name}`,heading:"Payment confirmed",
        paragraphs:[`We confirmed a payment of ${amount} for ${name}.`,
          "Only confirmed eligible support affects the sponsored ranking."],
        action:{label:"Open Business",href:d.link},after:[],
      };
    }
    case "payment_failed": {
      const d=data as PaymentMail;const name=oneLine(d.companyName);const amount=oneLine(d.amount,40);
      return cs?{
        subject:`Platba nebyla potvrzena: ${name}`,heading:"Platba nebyla potvrzena",
        paragraphs:[`Platba ${amount} pro ${name} nebyla potvrzena.`,
          "Za tuto platbu se do sponzorovaného pořadí nepřidal žádný kredit."],
        action:{label:"Otevřít Business",href:d.link},
        after:["Pokud chceš pokračovat, vrať se do Origin Trophy a spusť nový pokus o platbu."],
      }:{
        subject:`Payment not confirmed: ${name}`,heading:"Payment was not confirmed",
        paragraphs:[`A payment of ${amount} for ${name} was not confirmed.`,
          "No sponsored-ranking credit was added for this payment."],
        action:{label:"Open Business",href:d.link},
        after:["If you still want to continue, return to Origin Trophy and start a new payment attempt."],
      };
    }
    case "payment_refunded": {
      const d=data as PaymentMail;const name=oneLine(d.companyName);const amount=oneLine(d.amount,40);
      return cs?{
        subject:`Vrácení platby zaznamenáno: ${name}`,heading:"Vrácení platby zaznamenáno",
        paragraphs:[`Bylo zaznamenáno vrácení ${amount} pro ${name}.`,
          "Způsobilá podpora spojená s vrácenou částkou se odebere, takže se sponzorované pořadí může přepočítat."],
        action:{label:"Otevřít Business",href:d.link},after:[],
      }:{
        subject:`Refund recorded: ${name}`,heading:"Refund recorded",
        paragraphs:[`A refund of ${amount} for ${name} has been recorded.`,
          "Any eligible support credit connected to that refunded amount is removed, so the sponsored ranking may recalculate."],
        action:{label:"Open Business",href:d.link},after:[],
      };
    }
    case "support_topup_confirmed": {
      const d=data as PaymentMail;const name=oneLine(d.companyName);const amount=oneLine(d.amount,40);
      return cs?{
        subject:`Podpora přidána: ${name}`,heading:"Podpora potvrzena",
        paragraphs:[`Pro ${name} byla přidána potvrzená podpora ${amount}.`,
          "Sponzorované pořadí používá pouze potvrzenou způsobilou podporu."],
        action:{label:"Zobrazit žebříček",href:d.link},after:[],
      }:{
        subject:`Support added: ${name}`,heading:"Support confirmed",
        paragraphs:[`Confirmed support of ${amount} was added for ${name}.`,
          "The sponsored ranking uses confirmed eligible support only."],
        action:{label:"View ranking",href:d.link},after:[],
      };
    }
    case "ranking_overtaken": {
      const d=data as RankingMail;const name=oneLine(d.companyName);
      return {
        subject:`Ranking update: ${name} is now #${d.position}`,heading:"Your ranking position changed",
        paragraphs:[`${name} is now #${d.position} in its sponsored ranking.`,
          "Positions can change whenever confirmed eligible support or a refund changes the board."],
        action:{label:"View ranking",href:d.link},after:[],
      };
    }
    case "ranking_entered_top_three": {
      const d=data as RankingMail;const name=oneLine(d.companyName);
      return {
        subject:`${name} entered the top three`,heading:"Top three",
        paragraphs:[`${name} is now #${d.position} and has entered the top three of its sponsored ranking.`],
        action:{label:"View ranking",href:d.link},after:[],
      };
    }
    case "ranking_new_number_one": {
      const d=data as RankingMail;const name=oneLine(d.companyName);
      return {
        subject:`${name} is #1`,heading:"New #1",
        paragraphs:[`${name} is now #1 in its sponsored ranking.`,
          "The position reflects confirmed eligible promotional support under the current ranking rules."],
        action:{label:"View ranking",href:d.link},after:[],
      };
    }
    case "ranking_left_top_three": {
      const d=data as RankingMail;const name=oneLine(d.companyName);
      return {
        subject:`Ranking update: ${name}`,heading:"Ranking update",
        paragraphs:[`${name} is now #${d.position} and is no longer in the top three.`,
          "Sponsored positions can move whenever confirmed eligible support or refunds change the board."],
        action:{label:"View ranking",href:d.link},after:[],
      };
    }
    case "support_request_received": {
      const d=data as MailTemplateData["support_request_received"];
      return {
        subject:`We received your message: ${oneLine(d.reference,60)}`,heading:"We received your message",
        paragraphs:[`Your support reference is ${oneLine(d.reference,60)}.`,
          "Our support team will reply when they have reviewed your message."],
        action:{label:"Open Origin Trophy",href:d.link},after:[],
      };
    }
    case "newsletter_confirmation": {
      const d=data as LinkMail;
      return {
        subject:"Confirm Origin Trophy updates",heading:"Confirm your subscription",
        paragraphs:["You asked to receive Origin Trophy updates.",
          `Confirm with the link below. It works once and expires on ${moment(locale,d.expiresAt)}.`],
        action:{label:"Confirm updates",href:d.link},
        after:["If you did not request these updates, ignore this email and nothing will be subscribed."],
      };
    }
    case "newsletter_welcome": {
      const d=data as MailTemplateData["newsletter_welcome"];
      return {
        subject:"You're subscribed to Origin Trophy updates",heading:"You're in",
        paragraphs:["Your subscription to Origin Trophy updates is confirmed.",
          "We will use this channel for product and launch updates, separate from mandatory service and security emails."],
        action:{label:"Manage email preferences",href:d.preferencesLink},after:[],
      };
    }
    case "password_reset": {
      const d=data as LinkMail;
      return cs?{
        subject:"Obnova hesla",heading:"Obnova hesla",
        paragraphs:["Někdo požádal o obnovu hesla k tvému účtu v Origin Trophy. Jestli o ni žádáš ty, nastav si nové heslo.",
          `Odkaz funguje jednou a vyprší ${moment(locale,d.expiresAt)}.`],
        action:{label:"Nastavit nové heslo",href:d.link},
        after:["Pokud o obnovu nežádáš ty, e-mail ignoruj. Heslo zůstává beze změny."],
      }:{
        subject:"Reset your password",heading:"Reset your password",
        paragraphs:["Someone asked to reset the password for your Origin Trophy account. If it was you, choose a new one.",
          `The link works once and expires on ${moment(locale,d.expiresAt)}.`],
        action:{label:"Choose a new password",href:d.link},
        after:["If it was not you, ignore this email. Your password stays as it is."],
      };
    }
    case "work_email_verification": {
      const d=data as LinkMail;
      return cs?{
        subject:"Potvrď pracovní e-mail",heading:"Potvrď pracovní e-mail",
        paragraphs:["Otevři odkaz a potvrď, že tahle pracovní schránka patří tobě. Tím doložíš spojení mezi tebou a přihláškou tvé firmy v Origin Trophy.",
          `Odkaz funguje jednou a vyprší ${moment(locale,d.expiresAt)}.`],
        action:{label:"Potvrdit pracovní e-mail",href:d.link},
        after:["Pokud přihláška firmy v Origin Trophy není tvoje, e-mail ignoruj."],
      }:{
        subject:"Confirm your work email",heading:"Confirm your work email",
        paragraphs:["Open the link to confirm that this work mailbox belongs to you. It shows the connection between you and your company's application on Origin Trophy.",
          `The link works once and expires on ${moment(locale,d.expiresAt)}.`],
        action:{label:"Confirm work email",href:d.link},
        after:["If you did not start a company application on Origin Trophy, ignore this email."],
      };
    }
    case "security_password_changed": {
      const d=data as MailTemplateData["security_password_changed"];
      return cs?{
        subject:"Heslo bylo změněno",heading:"Heslo bylo změněno",
        paragraphs:[`Heslo k tvému účtu v Origin Trophy bylo změněno ${moment(locale,d.changedAt)}. Všechna ostatní přihlášení byla odhlášena.`,
          "Pokud to byla tvoje změna, nemusíš nic dělat."],
        action:{label:"Obnovit heslo",href:d.resetLink},
        after:["Pokud o změně nevíš, hned si heslo obnov a odpověz na tenhle e-mail. Naše podpora ti pomůže."],
      }:{
        subject:"Your password was changed",heading:"Your password was changed",
        paragraphs:[`The password for your Origin Trophy account was changed on ${moment(locale,d.changedAt)}. Every other signed-in session was signed out.`,
          "If you made this change, there is nothing else to do."],
        action:{label:"Reset password",href:d.resetLink},
        after:["If you did not, reset your password now and reply to this email so our support team can help."],
      };
    }
    case "application_received": {
      const d=data as ApplicationMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Přihláška je u nás: ${name}`,heading:"Tvoje přihláška je u nás",
        paragraphs:[`Přihláška firmy ${name} byla odeslána. Než se cokoli zveřejní, projde ji člověk.`,
          "Ozveme se, až bude rozhodnuto nebo až budeme mít otázku."],
        action:{label:"Otevřít přihlášku",href:d.link},after:[],
      }:{
        subject:`We have your application: ${name}`,heading:"Your application is with us",
        paragraphs:[`The application for ${name} was submitted. A person reviews it before anything is published.`,
          "We will write when there is a decision or a question."],
        action:{label:"Open your application",href:d.link},after:[],
      };
    }
    case "application_changes_requested": {
      const d=data as MailTemplateData["application_changes_requested"];const name=oneLine(d.companyName);
      return cs?{
        subject:`Přihláška potřebuje úpravy: ${name}`,heading:"Ještě pár úprav",
        paragraphs:[`Recenzent žádá úpravy přihlášky firmy ${name}:`],quote:d.notes,
        action:{label:"Otevřít přihlášku",href:d.link},after:["Uprav přihlášku a odešli ji znovu."],
      }:{
        subject:`Your application needs changes: ${name}`,heading:"A few changes, please",
        paragraphs:[`The reviewer asked for changes to the application for ${name}:`],quote:d.notes,
        action:{label:"Open your application",href:d.link},after:["Update the application and submit it again."],
      };
    }
    case "application_approved": {
      const d=data as ApplicationMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Přihláška schválena: ${name}`,heading:"Schváleno",
        paragraphs:[`Přihláška firmy ${name} byla schválena.`,"Další krok najdeš ve své přihlášce."],
        action:{label:"Otevřít přihlášku",href:d.link},after:[],
      }:{
        subject:`Your application was approved: ${name}`,heading:"Approved",
        paragraphs:[`The application for ${name} was approved.`,"The next step is waiting in your application."],
        action:{label:"Open your application",href:d.link},after:[],
      };
    }
    case "application_rejected": {
      const d=data as ApplicationMail;const name=oneLine(d.companyName);
      return cs?{
        subject:`Rozhodnutí o přihlášce: ${name}`,heading:"Přihláška nebyla schválena",
        paragraphs:[`Přihláška firmy ${name} nebyla schválena.`,"Pokud máš otázky, odpověz na tenhle e-mail."],
        action:{label:"Otevřít přihlášku",href:d.link},after:[],
      }:{
        subject:`Decision on your application: ${name}`,heading:"Your application was not approved",
        paragraphs:[`The application for ${name} was not approved.`,"If you have questions, reply to this email."],
        action:{label:"Open your application",href:d.link},after:[],
      };
    }
  }
}

const ESCAPES:Readonly<Record<string,string>>={"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"};
export function escapeHtml(value:string):string {
  return value.replace(/[&<>"']/g,char=>ESCAPES[char]);
}

/** Only absolute http(s) links are ever rendered; anything else is refused. */
function safeHref(href:string):string {
  const url=new URL(href);
  if(url.protocol!=="https:"&&url.protocol!=="http:")throw new Error("Unsafe mail link");
  return url.href;
}

function renderText(id:MailTemplateId,p:Parts,locale:MailLocale):string {
  const blocks=[p.heading,...p.paragraphs];
  if(p.quote)blocks.push(p.quote.split(/\r?\n/).map(line=>`> ${line}`).join("\n"));
  if(p.action)blocks.push(`${p.action.label}:\n${safeHref(p.action.href)}`);
  blocks.push(...p.after,`--\nOrigin Trophy\n${footerFor(id,locale)}`);
  return blocks.join("\n\n")+"\n";
}

function renderHtml(id:MailTemplateId,p:Parts,locale:MailLocale):string {
  const para=(text:string)=>`<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${escapeHtml(text)}</p>`;
  const quote=p.quote?`<blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #b8a068;background:#f7f5ef;font-size:15px;line-height:1.6;">${
    p.quote.split(/\r?\n/).map(escapeHtml).join("<br>")}</blockquote>`:"";
  // The button, then the same link written out for clients that strip buttons.
  const link=p.action?escapeHtml(safeHref(p.action.href)):"";
  const action=p.action?`<p style="margin:8px 0 24px;"><a href="${link}" style="display:inline-block;padding:12px 20px;background:#141414;color:#f4f2ed;text-decoration:none;font-size:15px;">${escapeHtml(p.action.label)}</a></p>
<p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#555555;word-break:break-all;"><a href="${link}" style="color:#555555;">${link}</a></p>`:"";
  const dir=mailDirection(locale);
  return `<!doctype html>
<html lang="${locale}"${dir==="rtl"?' dir="rtl"':""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(p.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f2ed;color:#141414;">
<div style="max-width:560px;margin:0 auto;padding:32px 24px;font-family:Helvetica,Arial,sans-serif;">
<p style="margin:0 0 24px;font-size:12px;letter-spacing:.2em;color:#8a7a55;">ORIGIN TROPHY</p>
<h1 style="margin:0 0 16px;font-size:22px;font-weight:600;">${escapeHtml(p.heading)}</h1>
${p.paragraphs.map(para).join("\n")}
${quote}${action}
${p.after.map(para).join("\n")}
<p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#777777;">${escapeHtml(footerFor(id,locale))}</p>
</div>
</body></html>
`;
}

export function renderMail<T extends MailTemplateId>(id:T,locale:string|null|undefined,data:MailTemplateData[T]):RenderedMail {
  const resolved=resolveMailLocaleForTemplate(id,locale);
  const p=parts(id,resolved,data);
  return {templateId:id,templateVersion:MAIL_TEMPLATE_VERSIONS[id],locale:resolved,
    subject:oneLine(p.subject,180),text:renderText(id,p,resolved),html:renderHtml(id,p,resolved)};
}

import { chooseLocale, type Locale } from "../i18n/locales.ts";
import { recoveryFlows } from "../i18n/recovery-flows.ts";
import { businessApplicationUi } from "../i18n/business-application-ui.ts";
import { businessStatusUi } from "../i18n/business-status-ui.ts";
import { joinFlows } from "../i18n/join-flows.ts";
import { mailCommon } from "./copy.ts";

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
 * - The same 20 locales as the web app are supported. The concrete locale is
 *   snapshotted into the outbox so a retry cannot change bytes after a preference change.
 */

export type MailLocale=Locale;

export type MailTemplateId=
  |"email_verification"|"password_reset"|"work_email_verification"|"security_password_changed"
  |"application_received"|"application_changes_requested"|"application_approved"|"application_rejected"|"account_welcome";

/** Bumped whenever a template's wording or structure changes. */
export const MAIL_TEMPLATE_VERSIONS:Readonly<Record<MailTemplateId,string>>=Object.freeze({
  email_verification:"email_verification.v2",
  password_reset:"password_reset.v2",
  work_email_verification:"work_email_verification.v2",
  security_password_changed:"security_password_changed.v2",
  application_received:"application_received.v2",
  application_changes_requested:"application_changes_requested.v2",
  application_approved:"application_approved.v2",
  application_rejected:"application_rejected.v2",
  account_welcome:"account_welcome.v1",
});

/** A single-use link mail: where the link goes and when it stops working. */
type LinkMail={link:string;expiresAt:number};
type ApplicationMail={companyName:string;link:string};

export type MailTemplateData={
  email_verification:LinkMail;
  password_reset:LinkMail;
  work_email_verification:LinkMail;
  security_password_changed:{changedAt:number;resetLink:string};
  application_received:ApplicationMail;
  application_changes_requested:ApplicationMail&{notes:string};
  application_approved:ApplicationMail;
  application_rejected:ApplicationMail;
  account_welcome:{link:string};
};

export type RenderedMail={
  templateId:MailTemplateId;templateVersion:string;locale:MailLocale;subject:string;text:string;html:string;
};

/** Resolve the same 20 locales the web application supports. */
export function resolveMailLocale(value:string|null|undefined):MailLocale {
  return chooseLocale(undefined,typeof value==="string"?value:"");
}

/** One mail, before rendering: a heading, paragraphs, an optional action, then what follows it. */
type Parts={subject:string;heading:string;paragraphs:string[];quote?:string;action?:{label:string;href:string};after:string[]};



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
  const common=mailCommon[locale];
  if(locale!=="en"&&locale!=="cs") {
    const recovery=recoveryFlows[locale],business=businessApplicationUi[locale];
    const status=businessStatusUi[locale],join=joinFlows[locale];
    switch(id) {
      case "email_verification": {
        const d=data as LinkMail;
        return {subject:recovery.verifyEmailTitle,heading:recovery.verifyEmailTitle,
          paragraphs:[recovery.verifyEmailIntro,`${common.expires}: ${moment(locale,d.expiresAt)}.`],
          action:{label:recovery.verifyEmailCta,href:d.link},after:[common.unexpected]};
      }
      case "password_reset": {
        const d=data as LinkMail;
        return {subject:recovery.forgotTitle,heading:recovery.forgotTitle,
          paragraphs:[recovery.forgotIntro,`${common.expires}: ${moment(locale,d.expiresAt)}.`],
          action:{label:recovery.resetTitle,href:d.link},after:[common.unexpected]};
      }
      case "work_email_verification": {
        const d=data as LinkMail;
        return {subject:business.claimTitle,heading:business.claimTitle,
          paragraphs:[business.claimIntro,`${common.expires}: ${moment(locale,d.expiresAt)}.`],
          action:{label:business.claimSend,href:d.link},after:[common.unexpected]};
      }
      case "security_password_changed": {
        const d=data as MailTemplateData["security_password_changed"];
        return {subject:common.passwordChangedTitle,heading:common.passwordChangedTitle,
          paragraphs:[common.passwordChangedBody,`${moment(locale,d.changedAt)}.`,common.passwordChangedOwn],
          action:{label:recovery.resetTitle,href:d.resetLink},after:[common.passwordChangedAlert]};
      }
      case "application_received": {
        const d=data as ApplicationMail,name=oneLine(d.companyName);
        return {subject:`${name} · ${status.submittedTitle}`,heading:status.submittedTitle,
          paragraphs:[name,status.submittedLead,status.submittedIntro],
          action:{label:join.joinBusinessView,href:d.link},after:[]};
      }
      case "application_changes_requested": {
        const d=data as MailTemplateData["application_changes_requested"],name=oneLine(d.companyName);
        return {subject:`${name} · ${status.changesTitle}`,heading:status.changesTitle,
          paragraphs:[name,status.changesLead,status.changesNotesLabel],quote:d.notes,
          action:{label:join.joinBusinessView,href:d.link},after:[status.changesWhatNow]};
      }
      case "application_approved": {
        const d=data as ApplicationMail,name=oneLine(d.companyName);
        return {subject:`${name} · ${status.stateLabels.accepted}`,heading:status.stateLabels.accepted,
          paragraphs:[name],action:{label:join.joinBusinessView,href:d.link},after:[]};
      }
      case "application_rejected": {
        const d=data as ApplicationMail,name=oneLine(d.companyName);
        return {subject:`${name} · ${status.stateLabels.rejected}`,heading:status.stateLabels.rejected,
          paragraphs:[name],action:{label:join.joinBusinessView,href:d.link},after:[]};
      }
      case "account_welcome": {
        const d=data as MailTemplateData["account_welcome"];
        return {subject:common.welcomeTitle,heading:common.welcomeTitle,paragraphs:[common.welcomeBody],
          action:{label:common.welcomeAction,href:d.link},after:[]};
      }
    }
  }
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
    }    case "account_welcome": {
      const d=data as MailTemplateData["account_welcome"];
      return {subject:common.welcomeTitle,heading:common.welcomeTitle,paragraphs:[common.welcomeBody],
        action:{label:common.welcomeAction,href:d.link},after:[]};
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

function renderText(p:Parts,locale:MailLocale):string {
  const blocks=[p.heading,...p.paragraphs];
  if(p.quote)blocks.push(p.quote.split(/\r?\n/).map(line=>`> ${line}`).join("\n"));
  if(p.action)blocks.push(`${p.action.label}:\n${safeHref(p.action.href)}`);
  blocks.push(...p.after,`--\nOrigin Trophy\n${mailCommon[locale].footer}`);
  return blocks.join("\n\n")+"\n";
}

function renderHtml(p:Parts,locale:MailLocale):string {
  const para=(text:string)=>`<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${escapeHtml(text)}</p>`;
  const quote=p.quote?`<blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #b8a068;background:#f7f5ef;font-size:15px;line-height:1.6;">${
    p.quote.split(/\r?\n/).map(escapeHtml).join("<br>")}</blockquote>`:"";
  // The button, then the same link written out for clients that strip buttons.
  const link=p.action?escapeHtml(safeHref(p.action.href)):"";
  const action=p.action?`<p style="margin:8px 0 24px;"><a href="${link}" style="display:inline-block;padding:12px 20px;background:#141414;color:#f4f2ed;text-decoration:none;font-size:15px;">${escapeHtml(p.action.label)}</a></p>
<p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#555555;word-break:break-all;"><a href="${link}" style="color:#555555;">${link}</a></p>`:"";
  return `<!doctype html>
<html lang="${locale}" dir="${locale==="ar"?"rtl":"ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(p.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f2ed;color:#141414;">
<div style="max-width:560px;margin:0 auto;padding:32px 24px;font-family:Helvetica,Arial,sans-serif;">
<p style="margin:0 0 24px;font-size:12px;letter-spacing:.2em;color:#8a7a55;">ORIGIN TROPHY</p>
<h1 style="margin:0 0 16px;font-size:22px;font-weight:600;">${escapeHtml(p.heading)}</h1>
${p.paragraphs.map(para).join("\n")}
${quote}${action}
${p.after.map(para).join("\n")}
<p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#777777;">${escapeHtml(mailCommon[locale].footer)}</p>
</div>
</body></html>
`;
}

export function renderMail<T extends MailTemplateId>(id:T,locale:string|null|undefined,data:MailTemplateData[T]):RenderedMail {
  const resolved=resolveMailLocale(locale);
  const p=parts(id,resolved,data);
  return {templateId:id,templateVersion:MAIL_TEMPLATE_VERSIONS[id],locale:resolved,
    subject:oneLine(p.subject,180),text:renderText(p,resolved),html:renderHtml(p,resolved)};
}

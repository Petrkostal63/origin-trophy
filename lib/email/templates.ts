import { isLocale, type Locale } from "../i18n/locales.ts";
import { authFlows } from "../i18n/auth-flows.ts";
import { recoveryFlows } from "../i18n/recovery-flows.ts";
import { businessApplicationUi } from "../i18n/business-application-ui.ts";
import { businessStatusUi } from "../i18n/business-status-ui.ts";
import { joinFlows } from "../i18n/join-flows.ts";
import { mailOnlyCopy } from "./mail-only-copy.ts";

/**
 * Versioned transactional mail rendered in every supported site locale.
 *
 * Locale is snapshotted onto the durable outbox row before delivery so a retry
 * always renders the same body, even if the account later changes language.
 */
export type MailLocale=Locale;

export type MailTemplateId=
  |"email_verification"|"password_reset"|"work_email_verification"|"security_password_changed"
  |"account_welcome"
  |"application_received"|"application_changes_requested"|"application_approved"|"application_rejected";

export const MAIL_TEMPLATE_VERSIONS:Readonly<Record<MailTemplateId,string>>=Object.freeze({
  email_verification:"email_verification.v2",
  password_reset:"password_reset.v2",
  work_email_verification:"work_email_verification.v2",
  security_password_changed:"security_password_changed.v2",
  account_welcome:"account_welcome.v1",
  application_received:"application_received.v2",
  application_changes_requested:"application_changes_requested.v2",
  application_approved:"application_approved.v2",
  application_rejected:"application_rejected.v2",
});

type LinkMail={link:string;expiresAt:number};
type ApplicationMail={companyName:string;link:string};

export type MailTemplateData={
  email_verification:LinkMail;
  password_reset:LinkMail;
  work_email_verification:LinkMail;
  security_password_changed:{changedAt:number;resetLink:string};
  account_welcome:{link:string};
  application_received:ApplicationMail;
  application_changes_requested:ApplicationMail&{notes:string};
  application_approved:ApplicationMail;
  application_rejected:ApplicationMail;
};

export type RenderedMail={
  templateId:MailTemplateId;templateVersion:string;locale:MailLocale;subject:string;text:string;html:string;
};

export function resolveMailLocale(value:string|null|undefined):MailLocale {
  if(typeof value!=="string")return "en";
  const normalized=value.trim().toLowerCase().replace("_","-");
  if(isLocale(normalized))return normalized;
  const base=normalized.split("-")[0];
  return isLocale(base)?base:"en";
}

type Parts={subject:string;heading:string;paragraphs:string[];quote?:string;action?:{label:string;href:string};after:string[]};

function moment(locale:MailLocale,at:number):string {
  return new Intl.DateTimeFormat(locale,{dateStyle:"long",timeStyle:"short",timeZone:"UTC"}).format(at)+" UTC";
}

function oneLine(value:string,max=120):string {
  const flat=value.replace(/\s+/g," ").trim();
  return flat.length>max?flat.slice(0,max-1)+"…":flat;
}

function parts(id:MailTemplateId,locale:MailLocale,data:MailTemplateData[MailTemplateId]):Parts {
  const auth=authFlows[locale];
  const recovery=recoveryFlows[locale];
  const business=businessApplicationUi[locale];
  const status=businessStatusUi[locale];
  const join=joinFlows[locale];
  const mail=mailOnlyCopy[locale];

  switch(id) {
    case "email_verification": {
      const d=data as LinkMail;
      return {
        subject:recovery.verifyEmailTitle,heading:recovery.verifyEmailTitle,
        paragraphs:[recovery.verifyEmailIntro,mail.expiresAt(moment(locale,d.expiresAt))],
        action:{label:recovery.verifyEmailCta,href:d.link},after:[mail.verifyIgnore],
      };
    }
    case "password_reset": {
      const d=data as LinkMail;
      return {
        subject:recovery.forgotTitle,heading:recovery.forgotTitle,
        paragraphs:[mail.resetIntro,mail.expiresAt(moment(locale,d.expiresAt))],
        action:{label:recovery.forgotCta,href:d.link},after:[mail.resetIgnore],
      };
    }
    case "work_email_verification": {
      const d=data as LinkMail;
      return {
        subject:business.claimTitle,heading:business.claimTitle,
        paragraphs:[business.claimIntro,mail.expiresAt(moment(locale,d.expiresAt))],
        action:{label:business.claimSend,href:d.link},after:[mail.workIgnore],
      };
    }
    case "security_password_changed": {
      const d=data as MailTemplateData["security_password_changed"];
      return {
        subject:mail.passwordChangedSubject,heading:mail.passwordChangedSubject,
        paragraphs:[mail.passwordChangedAt(moment(locale,d.changedAt)),mail.passwordChangedOk],
        action:{label:recovery.forgotCta,href:d.resetLink},after:[mail.passwordChangedUnknown],
      };
    }
    case "account_welcome": {
      const d=data as MailTemplateData["account_welcome"];
      return {
        subject:mail.welcomeSubject,heading:mail.welcomeHeading,
        paragraphs:[mail.welcomeIntro,mail.welcomeNext],
        action:{label:mail.welcomeAction,href:d.link},after:[],
      };
    }
    case "application_received": {
      const d=data as ApplicationMail; const name=oneLine(d.companyName);
      return {
        subject:`${status.submittedTitle}: ${name}`,heading:status.submittedTitle,
        paragraphs:[status.submittedLead,status.submittedIntro],
        action:{label:join.joinBusinessView,href:d.link},after:[],
      };
    }
    case "application_changes_requested": {
      const d=data as MailTemplateData["application_changes_requested"]; const name=oneLine(d.companyName);
      return {
        subject:`${status.changesTitle}: ${name}`,heading:status.changesTitle,
        paragraphs:[status.changesLead],quote:d.notes,
        action:{label:join.joinBusinessView,href:d.link},after:[status.changesWhatNow],
      };
    }
    case "application_approved": {
      const d=data as ApplicationMail; const name=oneLine(d.companyName);
      return {
        subject:`${status.stateLabels.accepted}: ${name}`,heading:status.stateLabels.accepted,
        paragraphs:[`${name} — ${status.stateLabels.accepted}.`,mail.applicationApprovedNext],
        action:{label:join.joinBusinessView,href:d.link},after:[],
      };
    }
    case "application_rejected": {
      const d=data as ApplicationMail; const name=oneLine(d.companyName);
      return {
        subject:`${status.stateLabels.rejected}: ${name}`,heading:status.stateLabels.rejected,
        paragraphs:[`${name} — ${status.stateLabels.rejected}.`,mail.applicationRejectedQuestions],
        action:{label:join.joinBusinessView,href:d.link},after:[],
      };
    }
  }
}

const ESCAPES:Readonly<Record<string,string>>={"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"};
export function escapeHtml(value:string):string {
  return value.replace(/[&<>\"']/g,char=>ESCAPES[char]);
}

function safeHref(href:string):string {
  const url=new URL(href);
  if(url.protocol!=="https:"&&url.protocol!=="http:")throw new Error("Unsafe mail link");
  return url.href;
}

function renderText(p:Parts,locale:MailLocale):string {
  const blocks=[p.heading,...p.paragraphs];
  if(p.quote)blocks.push(p.quote.split(/\r?\n/).map(line=>`> ${line}`).join("\n"));
  if(p.action)blocks.push(`${p.action.label}:\n${safeHref(p.action.href)}`);
  blocks.push(...p.after,`--\nOrigin Trophy\n${mailOnlyCopy[locale].footer}`);
  return blocks.join("\n\n")+"\n";
}

function renderHtml(p:Parts,locale:MailLocale):string {
  const para=(text:string)=>`<p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${escapeHtml(text)}</p>`;
  const quote=p.quote?`<blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid #b8a068;background:#f7f5ef;font-size:15px;line-height:1.6;">${p.quote.split(/\r?\n/).map(escapeHtml).join("<br>")}</blockquote>`:"";
  const link=p.action?escapeHtml(safeHref(p.action.href)):"";
  const action=p.action?`<p style="margin:8px 0 24px;"><a href="${link}" style="display:inline-block;padding:12px 20px;background:#141414;color:#f4f2ed;text-decoration:none;font-size:15px;">${escapeHtml(p.action.label)}</a></p>
<p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#555555;word-break:break-all;"><a href="${link}" style="color:#555555;">${link}</a></p>`:"";
  const dir=locale==="ar"?"rtl":"ltr";
  return `<!doctype html>
<html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(p.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f2ed;color:#141414;">
<div style="max-width:560px;margin:0 auto;padding:32px 24px;font-family:Helvetica,Arial,sans-serif;">
<p style="margin:0 0 24px;font-size:12px;letter-spacing:.2em;color:#8a7a55;">ORIGIN TROPHY</p>
<h1 style="margin:0 0 16px;font-size:22px;font-weight:600;">${escapeHtml(p.heading)}</h1>
${p.paragraphs.map(para).join("\n")}
${quote}${action}
${p.after.map(para).join("\n")}
<p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#777777;">${escapeHtml(mailOnlyCopy[locale].footer)}</p>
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

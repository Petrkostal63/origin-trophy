import { MAIL_MARK } from "./mark.ts";

/**
 * The look of every Origin Trophy email: the site itself, in a mail.
 *
 * The site's night, the orbit mark and the wordmark above, one card with a
 * gold kicker, a heading set like the homepage's (a large serif drawn tight),
 * the site's gold button and a quiet footer. It reads as a company, not a space
 * programme: the mark is the only image, and there is no other imagery.
 *
 * - Built for mail clients, not browsers: tables for structure, every style
 *   inline, colours repeated as `bgcolor` for Outlook, and one small `<style>`
 *   block that only tightens the card on narrow screens.
 * - Nothing is loaded from anywhere. The mark travels inside the message as an
 *   inline attachment named by its Content-ID (`cid:`, attached by the
 *   delivery adapter, delivery.ts), so it shows without fetching anything, and
 *   opening a mail tells nobody anything. No fonts, stylesheets or tracking.
 * - Only presentation lives here. Wording, versions and languages stay with
 *   the templates (templates.ts), so this one layout carries every template in
 *   every locale; a right-to-left locale mirrors it.
 * - Deterministic like the wording: the same words always render the same
 *   bytes, so a retried send repeats its first request exactly.
 */

const ESCAPES:Readonly<Record<string,string>>={"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"};
export function escapeHtml(value:string):string {
  return value.replace(/[&<>"']/g,char=>ESCAPES[char]);
}

/** Only absolute http(s) links are ever rendered; anything else is refused. */
export function safeHref(href:string):string {
  const url=new URL(href);
  if(url.protocol!=="https:"&&url.protocol!=="http:")throw new Error("Unsafe mail link");
  return url.href;
}

/** One mail's words, ready to be set: everything here is plain text. */
export type Letter={
  lang:string;
  dir:"ltr"|"rtl";
  subject:string;
  /** A short label above the heading, such as "Your account"; left out when absent. */
  kicker?:string;
  heading:string;
  paragraphs:readonly string[];
  /** Words quoted from a person, such as a reviewer's notes; line breaks are kept. */
  quote?:string;
  action?:{label:string;href:string};
  after:readonly string[];
  footer:string;
};

/** How the HTML names the mark; the delivery adapter attaches it under this id. */
export const MARK_REFERENCE=`src="cid:${MAIL_MARK.contentId}"`;

// The site's palette (app/prestige.css). Alpha colours are flattened onto the
// card, since not every client reads them; every text colour holds at least
// 4.5:1 on its ground.
const NIGHT="#0a0a0c";
const CARD="#121216";
const CARD_EDGE="#2a2a2f";
const QUOTE="#1b1b21";
const HEADING="#f2f2f5";
const TEXT="#c6c7ce";
const QUIET="#9a9ba5";
const GOLD="#d2b976";
const WORDMARK="#d9c8aa";
const FOOTER="#7f7f88";
const SANS="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const SERIF="Georgia,'Times New Roman',serif";

const table=(style:string,content:string,width="100%")=>
  `<table role="presentation" width="${width}" cellpadding="0" cellspacing="0" border="0" style="${style}">${content}</table>`;

export function renderLetter(letter:Letter):string {
  const rtl=letter.dir==="rtl";
  const start=rtl?"right":"left";
  const paragraph=(text:string,quiet=false)=>
    `<p style="margin:0 0 16px;font-family:${SANS};font-size:${quiet?14:16}px;line-height:1.65;color:${quiet?QUIET:TEXT};">${escapeHtml(text)}</p>`;
  const kicker=letter.kicker?`<p style="margin:0 0 14px;font-family:${SANS};font-size:11px;line-height:16px;font-weight:bold;letter-spacing:.2em;text-transform:uppercase;color:${GOLD};">${escapeHtml(letter.kicker)}</p>\n`:"";
  const quote=!letter.quote?"":table("margin:6px 0 22px;",
    `<tr><td style="padding:16px 20px;background-color:${QUOTE};border-${start}:2px solid ${GOLD};font-family:${SANS};font-size:15px;line-height:1.6;color:${HEADING};">${
      letter.quote.split(/\r?\n/).map(escapeHtml).join("<br>")}</td></tr>`);
  // The button, then the same link written out for clients that strip buttons.
  const href=letter.action?escapeHtml(safeHref(letter.action.href)):"";
  const action=letter.action?table("margin:30px 0 14px;",
    `<tr><td bgcolor="${GOLD}" style="border-radius:8px;background-color:${GOLD};background-image:linear-gradient(125deg,#e6d7ad,#c7a95f);"><a href="${href}" style="display:inline-block;padding:15px 30px;border:1px solid #dcc792;border-radius:8px;font-family:${SANS};font-size:15px;line-height:20px;font-weight:bold;color:#19160e;text-decoration:none;">${escapeHtml(letter.action.label)}</a></td></tr>`,"auto")+
    `\n<p style="margin:0 0 26px;font-family:${SANS};font-size:12px;line-height:1.6;color:${QUIET};word-break:break-all;"><a href="${href}" style="color:${QUIET};text-decoration:underline;">${href}</a></p>`:"";
  // What an inbox shows beside the subject: the first sentence of the mail.
  const preview=escapeHtml(letter.paragraphs[0]??letter.heading);
  const card=`${kicker}<h1 class="ot-heading" style="margin:0 0 20px;font-family:${SERIF};font-size:34px;line-height:1.12;font-weight:normal;letter-spacing:-.03em;color:${HEADING};">${escapeHtml(letter.heading)}</h1>
${letter.paragraphs.map(text=>paragraph(text)).join("\n")}
${quote}${action}
${letter.after.map(text=>paragraph(text,true)).join("\n")}`;
  return `<!doctype html>
<html lang="${escapeHtml(letter.lang)}"${rtl?' dir="rtl"':""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting"><meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>${escapeHtml(letter.subject)}</title>
<style>
@media only screen and (max-width:620px){
.ot-frame{padding:30px 12px 34px!important}
.ot-card{padding:32px 22px 28px!important}
.ot-heading{font-size:28px!important}
}
</style>
</head>
<body style="margin:0;padding:0;background-color:${NIGHT};">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;mso-hide:all;">${preview}</div>
${table(`background-color:${NIGHT};`,`<tr><td class="ot-frame" align="center" bgcolor="${NIGHT}" style="padding:48px 16px 44px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
${table("max-width:600px;",`<tr><td align="center" style="padding:0 0 14px;"><img ${MARK_REFERENCE} width="${MAIL_MARK.width}" height="${MAIL_MARK.height}" alt="" style="display:block;width:${MAIL_MARK.width}px;height:${MAIL_MARK.height}px;border:0;outline:none;text-decoration:none;"></td></tr>
<tr><td align="center" style="padding:0 0 34px;font-family:${SANS};font-size:11px;line-height:16px;letter-spacing:.38em;white-space:nowrap;color:${WORDMARK};" translate="no">ORIGIN TROPHY</td></tr>
<tr><td class="ot-card" bgcolor="${CARD}" style="padding:44px 44px 38px;background-color:${CARD};border:1px solid ${CARD_EDGE};border-radius:12px;" dir="${letter.dir}">
${card}
</td></tr>
<tr><td align="center" style="padding:28px 24px 0;font-family:${SANS};font-size:12px;line-height:1.7;color:${FOOTER};" dir="${letter.dir}">${escapeHtml(letter.footer)}</td></tr>`)}
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>`)}
</body></html>
`;
}

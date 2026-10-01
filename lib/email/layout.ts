/**
 * The look of every Origin Trophy email: a letter from the house.
 *
 * The site's night around one sheet of warm paper. The wordmark stands above
 * it in champagne gold, a gold edge seals the top of the sheet, the heading is
 * set in the site's serif, the action is the site's gold button, and the name
 * signs off at the foot. It reads as a company, not a space programme: no
 * planets, no stars, no imagery at all.
 *
 * - Built for mail clients, not browsers: tables for structure, every style
 *   inline, colours repeated as `bgcolor` for Outlook, and one small `<style>`
 *   block that only tightens the sheet on narrow screens.
 * - Nothing is loaded from anywhere (no images, fonts, stylesheets or
 *   tracking), so the letter looks the same with remote content blocked, and
 *   opening it tells nobody anything.
 * - Only presentation lives here. Wording, versions and languages stay with
 *   the templates (templates.ts), so this one letter carries every template in
 *   every locale; a right-to-left locale mirrors it.
 * - Deterministic like the wording: the same letter always renders the same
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
  heading:string;
  paragraphs:readonly string[];
  /** Words quoted from a person, such as a reviewer's notes; line breaks are kept. */
  quote?:string;
  action?:{label:string;href:string};
  after:readonly string[];
  footer:string;
};

// The site's palette (app/prestige.css), with the paper and its inks chosen
// to keep body text above 7:1 and the smallest text above 4.5:1.
const NIGHT="#0b0b0d";
const PAPER="#f7f3ea";
const QUOTE="#efe8d8";
const HAIRLINE="#e2d9c6";
const INK="#1a1813";
const TEXT="#38342b";
const QUIET="#5f584a";
const GOLD="#d2b976";
const GOLD_EDGE="#b8975a";
const SIGNATURE="#856a37";
const WORDMARK="#d9c8aa";
const FOOTER="#8d8b84";
const SANS="Helvetica,Arial,sans-serif";
const SERIF="Georgia,'Times New Roman',serif";

const table=(style:string,content:string,width="100%")=>
  `<table role="presentation" width="${width}" cellpadding="0" cellspacing="0" border="0" style="${style}">${content}</table>`;

export function renderLetter(letter:Letter):string {
  const rtl=letter.dir==="rtl";
  const start=rtl?"right":"left";
  const paragraph=(text:string,quiet=false)=>
    `<p style="margin:0 0 16px;font-family:${SANS};font-size:${quiet?14:16}px;line-height:1.65;color:${quiet?QUIET:TEXT};">${escapeHtml(text)}</p>`;
  const quote=!letter.quote?"":table("margin:4px 0 20px;",
    `<tr><td style="padding:14px 18px;background-color:${QUOTE};border-${start}:2px solid ${GOLD};font-family:${SANS};font-size:15px;line-height:1.6;color:${INK};">${
      letter.quote.split(/\r?\n/).map(escapeHtml).join("<br>")}</td></tr>`);
  // The button, then the same link written out for clients that strip buttons.
  const href=letter.action?escapeHtml(safeHref(letter.action.href)):"";
  const action=letter.action?table("margin:28px 0 12px;",
    `<tr><td bgcolor="${GOLD}" style="border-radius:6px;background-color:${GOLD};background-image:linear-gradient(125deg,#e6d7ad,#c7a95f);"><a href="${href}" style="display:inline-block;padding:15px 30px;border:1px solid ${GOLD_EDGE};border-radius:6px;font-family:${SANS};font-size:15px;line-height:20px;font-weight:bold;color:#19160e;text-decoration:none;">${escapeHtml(letter.action.label)}</a></td></tr>`,"auto")+
    `\n<p style="margin:0 0 28px;font-family:${SANS};font-size:12px;line-height:1.6;color:${QUIET};word-break:break-all;"><a href="${href}" style="color:${QUIET};text-decoration:underline;">${href}</a></p>`:"";
  const signature=table("margin-top:28px;",
    `<tr><td style="padding-top:20px;border-top:1px solid ${HAIRLINE};font-family:${SERIF};font-size:16px;font-style:italic;color:${SIGNATURE};" translate="no">Origin Trophy</td></tr>`);
  // What an inbox shows beside the subject: the first sentence of the letter.
  const preview=escapeHtml(letter.paragraphs[0]??letter.heading);
  const sheet=`<h1 class="ot-heading" style="margin:0 0 22px;font-family:${SERIF};font-size:30px;line-height:1.22;font-weight:normal;letter-spacing:-.01em;color:${INK};">${escapeHtml(letter.heading)}</h1>
${letter.paragraphs.map(text=>paragraph(text)).join("\n")}
${quote}${action}
${letter.after.map(text=>paragraph(text,true)).join("\n")}
${signature}`;
  return `<!doctype html>
<html lang="${escapeHtml(letter.lang)}"${rtl?' dir="rtl"':""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting"><meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${escapeHtml(letter.subject)}</title>
<style>
@media only screen and (max-width:620px){
.ot-frame{padding:28px 10px 32px!important}
.ot-sheet{padding:34px 24px 30px!important}
.ot-heading{font-size:25px!important}
}
</style>
</head>
<body style="margin:0;padding:0;background-color:${NIGHT};">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;mso-hide:all;">${preview}</div>
${table(`background-color:${NIGHT};`,`<tr><td class="ot-frame" align="center" bgcolor="${NIGHT}" style="padding:44px 16px 40px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
${table("max-width:600px;",`<tr><td align="center" style="padding:0 0 12px;font-family:${SANS};font-size:12px;line-height:18px;letter-spacing:.42em;white-space:nowrap;color:${WORDMARK};" translate="no">ORIGIN TROPHY</td></tr>
<tr><td align="center" style="padding:0 0 30px;">${table("",`<tr><td width="36" height="1" bgcolor="#5f5234" style="width:36px;height:1px;font-size:0;line-height:0;background-color:#5f5234;">&nbsp;</td></tr>`,"36")}</td></tr>
<tr><td class="ot-sheet" bgcolor="${PAPER}" style="padding:48px 48px 40px;background-color:${PAPER};border-top:3px solid ${GOLD};" dir="${letter.dir}">
${sheet}
</td></tr>
<tr><td align="center" style="padding:26px 24px 0;font-family:${SANS};font-size:12px;line-height:1.7;color:${FOOTER};" dir="${letter.dir}">${escapeHtml(letter.footer)}</td></tr>`)}
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>`)}
</body></html>
`;
}

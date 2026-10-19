import type { Database } from "../preseason/repository.ts";
import { CompanyWorkflow } from "../preseason/company-workflow.ts";
import { isCzechIco, isSmallCompany, lookupAres, lookupAresSize, normalizeIco } from "./ares.ts";
import { aiApproves, type AiJudge } from "./ai-review.ts";

/**
 * Automatic approval of clear-cut company applications (founder decision,
 * 2026-10-18: the board is worldwide and cannot wait for one person to click
 * every application). Revised after an independent review that showed the
 * first version tied nothing to the company being CLAIMED - anyone with an old
 * domain could be approved as any company.
 *
 * An application is approved automatically only on its FIRST submission and
 * only when EVERY check passes:
 *
 * 1. claim     - the applicant proved a mailbox on the company's own domain.
 * 2. business  - the domain is an ordinary company domain: not a public or ISP
 *                mailbox provider, not shared hosting, not academic, ASCII.
 * 3. website   - the company's website is on that domain.
 * 4. brand     - the domain is tied to the company, one of two ways:
 *                a) its registrable label IS the folded legal name
 *                   (skoda-auto.cz for ŠKODA AUTO a.s.), or
 *                b) Czech companies whose website is named differently: the
 *                   site's own pages (imprint, contact, terms) show the exact
 *                   legal name AND IČO, ARES confirms them, and the company has
 *                   fewer than 250 employees - large, well-known companies are
 *                   the ones worth impersonating, so they always go to a person.
 * 5. name      - the public display name matches the legal name.
 * 6. unique    - no other verified company already holds that name or domain.
 * 7. age       - the domain was registered at least 180 days ago (RDAP).
 * 8. live      - the website answers on that domain.
 * 9. registry  - Czech companies: an active ARES entry with the same legal
 *                name. Elsewhere there is no automatic register: with
 *                AUTO_REVIEW=cz only Czech companies are approved; with
 *                AUTO_REVIEW=on others are approved on checks 1-8.
 *
 * Anything missing, failing or unanswered leaves the application for a person,
 * and the findings are shown to the reviewer in the queue. Logos are never
 * approved automatically, and an approved company can be withdrawn.
 */
export const MIN_DOMAIN_AGE_DAYS=180;

export type SignalName="claim"|"business"|"website"|"brand"|"name"|"unique"|"age"|"live"|"registry"|"imprint"|"size"|"history"|"cap"|"ai";
export type Signal={name:SignalName;passed:boolean|null;detail:string};
export type Evaluation={eligible:boolean;signals:Signal[]};
/**
 * off - nothing automatic. cz - Czech companies only (ARES). ai - Czech
 * companies as in cz, and companies anywhere through the identity-on-site +
 * archive route with the AI reviewer's judgment (lib/business/ai-review.ts);
 * without an API key "ai" behaves as "cz". on - legacy, every country on the
 * domain checks alone (tests only).
 */
export type AutoReviewMode="on"|"cz"|"ai"|"off";
export const autoReviewMode=(value:unknown):AutoReviewMode=>value==="on"||value==="cz"||value==="ai"?value:"off";

/** Public, ISP and disposable mailbox providers: an address there proves nothing about a company. */
export const PUBLIC_MAIL_DOMAINS=new Set([
  "gmail.com","googlemail.com","outlook.com","hotmail.com","live.com","msn.com","ymail.com","rocketmail.com","icloud.com","me.com","mac.com",
  "aol.com","proton.me","protonmail.com","pm.me","gmx.com","gmx.net","gmx.de","gmx.at","gmx.ch","web.de","mail.com","zoho.com",
  "yandex.com","yandex.ru","mail.ru","inbox.ru","list.ru","bk.ru","rambler.ru","qq.com","foxmail.com","163.com","126.com","sina.com",
  "aliyun.com","naver.com","daum.net","hanmail.net","rediffmail.com","seznam.cz","email.cz","post.cz","centrum.cz","atlas.cz","volny.cz",
  "tiscali.cz","quick.cz","azet.sk","zoznam.sk","centrum.sk","wp.pl","o2.pl","onet.pl","interia.pl","op.pl","vp.pl","t-online.de",
  "freenet.de","posteo.de","mailbox.org","libero.it","virgilio.it","orange.fr","free.fr","laposte.net","wanadoo.fr","sfr.fr",
  "btinternet.com","sky.com","virginmedia.com","comcast.net","verizon.net","att.net","cox.net","charter.net","earthlink.net",
  "optonline.net","frontier.com","juno.com","shaw.ca","rogers.com","sympatico.ca","telus.net","bigpond.com","optusnet.com.au",
  "ziggo.nl","kpnmail.nl","home.nl","planet.nl","telenet.be","skynet.be","bluewin.ch","hispeed.ch","a1.net","aon.at","chello.at",
  "uol.com.br","bol.com.br","terra.com.br","ig.com.br","telefonica.net","inbox.lv","abv.bg","mail.bg","freemail.hu","citromail.hu",
  "tutanota.com","tuta.io","fastmail.com","hey.com","duck.com","hushmail.com","mailinator.com","yopmail.com","guerrillamail.com",
  "temp-mail.org","10minutemail.com",
]);
/** Hosts where anyone gets a subdomain: a site there is not a company domain. */
const SHARED_HOSTS=[".github.io",".wixsite.com",".wordpress.com",".blogspot.com",".netlify.app",".vercel.app",".pages.dev",
  ".workers.dev",".webnode.cz",".webnode.com",".weebly.com",".squarespace.com",".carrd.co",".notion.site",".myshopify.com",
  ".herokuapp.com",".azurewebsites.net",".web.app",".firebaseapp.com",".onrender.com",".fly.dev",".glitch.me",".repl.co"];
const PUBLIC_PREFIXES=/^(yahoo|hotmail|outlook|live|gmx|yandex|orange|aol)\./;
/** Second-level labels under which companies register (example.co.uk, example.com.au). */
const SECOND_LEVEL=new Set(["co","com","org","net","ac","gov","or","ne","edu","ltd","plc","gen","biz","info"]);

export const isPublicMailDomain=(domain:string)=>PUBLIC_MAIL_DOMAINS.has(domain)||PUBLIC_PREFIXES.test(domain);
const isSharedHost=(domain:string)=>SHARED_HOSTS.some(suffix=>domain.endsWith(suffix));
const isAcademic=(domain:string)=>/\.(edu|ac\.[a-z]{2})$|\.edu\.[a-z]{2}$/.test(domain);
/** An ordinary ASCII hostname with a letters-only TLD: no IP literal, no punycode look-alikes. */
export const plainHostname=(domain:string)=>/^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(domain)
  &&!domain.split(".").some(label=>label.startsWith("xn--"));

/** The label a company chose: "kovarna" in kovarna.cz, "acme" in acme.co.uk. */
export function registrableLabel(domain:string):string {
  const labels=domain.split(".");
  if(labels.length>=3&&SECOND_LEVEL.has(labels[labels.length-2])&&labels[labels.length-1].length===2)return labels[labels.length-3];
  return labels[labels.length-2]??"";
}

const LEGAL_FORMS=/\b(s\s*r\s*o|spol|a\s*s|k\s*s|v\s*o\s*s|z\s*s|o\s*p\s*s|se|gmbh|ag|kg|ug|inc|incorporated|llc|ltd|limited|plc|corp|corporation|company|co|sa|sas|sarl|srl|spa|bv|nv|oy|ab|aps|kft|zrt|sp\s*z\s*o\s*o|oü|as|asa|pty|pte|lda|ltda)\b/g;
/** A name reduced to its distinctive letters: no accents, case, legal form or punctuation. */
export function foldCompanyName(value:string):string {
  return value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9 ]+/g," ")
    .replace(LEGAL_FORMS," ").replace(/[^a-z0-9]/g,"");
}

/**
 * The domain's label IS the company's name: equal once accents, case, legal
 * form, spaces and hyphens are removed (skoda-auto.cz for "ŠKODA AUTO a.s.").
 * Containment is not enough - skodaauto-servis.cz or apple-repair-shop.com
 * belong to somebody else (independent review of PR #150).
 */
export function brandMatches(domain:string,legalName:string):boolean {
  // The LEGAL name - the one a register confirms - never the display name the
  // applicant chooses (review of #150, B2: skoda.eu + "Škoda" + ŠKODA AUTO a.s.).
  const label=registrableLabel(domain).replace(/-/g,"");
  return label.length>=3&&foldCompanyName(legalName)===label;
}

/** The folded name and label used to find another company with the same identity. */
export const identityKeys=(domain:string,displayName:string,legalName:string)=>({
  label:registrableLabel(domain).replace(/-/g,""),display:foldCompanyName(displayName),legal:foldCompanyName(legalName)});

/** The public display name IS the legal name, once legal form, case and accents are set aside. */
export function namesAgree(displayName:string,legalName:string):boolean {
  const a=foldCompanyName(displayName),b=foldCompanyName(legalName);
  return a.length>=3&&a===b;
}

/** Legal names compared without case, accents, punctuation or spacing. */
export function sameLegalName(a:string,b:string):boolean {
  const fold=(value:string)=>value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
  return fold(a).length>1&&fold(a)===fold(b);
}

/** The website's host belongs to the domain: the domain itself or a subdomain of it. */
export function websiteOnDomain(website:string|null,domain:string):boolean {
  if(!website)return false;
  try {
    const url=new URL(website);
    if(url.protocol!=="https:"&&url.protocol!=="http:")return false;
    const host=url.hostname.toLowerCase().replace(/\.$/,"");
    return host===domain||host.endsWith("."+domain);
  } catch { return false; }
}

type Fetch=(input:string,init?:RequestInit)=>Promise<Response>;

/** When the domain was registered, from RDAP, or null when it cannot be told. */
export async function domainRegisteredAt(domain:string,fetcher:Fetch):Promise<number|null> {
  if(!plainHostname(domain))return null;
  try {
    const response=await fetcher(`https://rdap.org/domain/${encodeURIComponent(domain)}`,
      {headers:{Accept:"application/rdap+json, application/json"},redirect:"follow",signal:AbortSignal.timeout(6000)});
    if(!response.ok)return null;
    const body=await response.json() as {ldhName?:unknown;events?:{eventAction?:unknown;eventDate?:unknown}[]};
    // The answer must be about this domain, not a parent the registry fell back to.
    if(typeof body.ldhName!=="string"||body.ldhName.toLowerCase()!==domain)return null;
    const event=Array.isArray(body.events)?body.events.find(item=>item?.eventAction==="registration"):undefined;
    const at=typeof event?.eventDate==="string"?Date.parse(event.eventDate):NaN;
    return Number.isFinite(at)?at:null;
  } catch { return null; }
}

/** The site answers on the domain itself: a success, bot protection, or a redirect that stays on the domain. */
export async function siteAnswers(domain:string,fetcher:Fetch):Promise<boolean> {
  if(!plainHostname(domain))return false;
  try {
    const response=await fetcher(`https://${domain}/`,{redirect:"manual",signal:AbortSignal.timeout(6000),
      headers:{"User-Agent":"OriginTrophy-Verification/1.0 (+https://origintrophy.com/policies/verification)"}});
    if(response.status>=200&&response.status<300)return true;
    if(response.status===401||response.status===403)return true;
    if(response.status>=300&&response.status<400) {
      const location=response.headers.get("location");
      try { return location!==null&&websiteOnDomain(new URL(location,`https://${domain}/`).toString(),domain); }
      catch { return false; }
    }
    return false;
  } catch { return false; }
}

/** The pages where companies publish their legal identity; all are read in parallel. */
export const IMPRINT_PATHS=["/","/kontakt","/kontakty","/o-nas","/impressum","/imprint","/obchodni-podminky","/vop","/contact","/about","/legal"];
const MAX_PAGE_BYTES=512*1024;
/** The imprint must have been public this long: a planted IČO cannot be backdated in the archive. */
export const MIN_IMPRINT_HISTORY_DAYS=180;
/** At most this many automatic approvals per 24 hours; the rest wait for a person. */
export const AUTO_APPROVALS_PER_DAY=10;

const NBSP=String.fromCharCode(160);
const NAMED_ENTITIES:Record<string,string>={nbsp:" ",amp:"&",quot:'"',apos:"'",lt:"<",gt:">",
  aacute:"á",eacute:"é",iacute:"í",oacute:"ó",uacute:"ú",yacute:"ý",ecaron:"ě",scaron:"š",ccaron:"č",rcaron:"ř",
  zcaron:"ž",dcaron:"ď",tcaron:"ť",ncaron:"ň",uring:"ů",Aacute:"Á",Eacute:"É",Iacute:"Í",Oacute:"Ó",Uacute:"Ú",
  Yacute:"Ý",Ecaron:"Ě",Scaron:"Š",Ccaron:"Č",Rcaron:"Ř",Zcaron:"Ž",Dcaron:"Ď",Tcaron:"Ť",Ncaron:"Ň",Uring:"Ů",
  auml:"ä",ouml:"ö",uuml:"ü",szlig:"ß",Auml:"Ä",Ouml:"Ö",Uuml:"Ü"};

/** Page text: scripts and tags removed, entities decoded (named, decimal and hex). */
export function pageText(html:string):string {
  return html.replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ").replace(/<[^>]+>/g," ")
    .replace(/&#x([0-9a-f]{1,6});/gi,(_,hex:string)=>{const code=parseInt(hex,16);return code>0&&code<0x110000?String.fromCodePoint(code):" ";})
    .replace(/&#([0-9]{1,7});/g,(_,dec:string)=>{const code=Number(dec);return code>0&&code<0x110000?String.fromCodePoint(code):" ";})
    .replace(/&([a-z]+);/gi,(_,name:string)=>NAMED_ENTITIES[name]??" ")
    .split(NBSP).join(" ");
}

/**
 * The IČOs a page states: every standalone 8-digit number, and a number written
 * with spaces or dots right after an "IČ"/"IČO"/"ID" label (IČO: 261 68 685).
 * Digits are never glued to a following number such as a phone.
 */
export function icosOnPage(text:string):Set<string> {
  const found=new Set<string>();
  for(const match of text.matchAll(/(?<!\d)\d{8}(?!\d)/g))found.add(match[0]);
  const folded=text.normalize("NFD").replace(/\p{M}/gu,"");
  for(const match of folded.matchAll(/\b(?:IC|ICO|ID)\b\s*[:.]?\s*((?:\d[ .]?){7}\d)(?![\d])/gi))
    found.add(match[1].replace(/[ .]/g,""));
  return found;
}

/** The legal name and the IČO both appear in the text. */
export function imprintShows(text:string,legalName:string,ico:string):boolean {
  const name=foldCompanyName(legalName);
  if(name.length<5||!/^\d{8}$/.test(ico))return false;
  const folded=text.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
  return folded.includes(name)&&icosOnPage(text).has(ico);
}

/**
 * A registration number outside Czechia (HRB 1234, 12345678, B123456): its
 * letters and digits, at least 5 of them with at least 4 digits, appearing in
 * the page's letters and digits.
 */
const REGISTER_LABEL=/\b(HRB|HRA|GNR|PR|VR|FN|handelsregister|firmenbuch|registergericht|company (?:no|number|registration)|registered (?:no|number|in)|registration (?:no|number)|reg(?:istration)?\.?|crn|rcs|siren|siret|kvk|cif|nif|nipc|cvr|org\.? ?nr|organisasjonsnummer|regon|krs|nip|vat|tva|uid|abn|acn|ico|ic|ičo|ič|ust|btw|p\.? ?iva|codice fiscale|cnpj|rut)\b/i;

/**
 * A registration number outside Czechia, found as a whole token (its own
 * spaces, dots and hyphens allowed, no letter or digit touching either end)
 * with a register label within 40 characters before it - so HRB 1234 is not
 * found inside HRB 12345 or a phone number (review of #155, finding 2).
 * At least 5 letters/digits with at least 4 digits.
 */
export function registrationShown(text:string,registration:string):boolean {
  const wanted=registration.toUpperCase().replace(/[^A-Z0-9]/g,"");
  if(wanted.length<5||(wanted.match(/[0-9]/g)??[]).length<4)return false;
  const plain=text.normalize("NFD").replace(/\p{M}/gu,"");
  const pattern=new RegExp("(?<![A-Za-z0-9])"+[...wanted].map(char=>char.replace(/[^A-Z0-9]/g,"")).join("[\\s.\\-/]{0,2}")+"(?![A-Za-z0-9])","gi");
  for(const match of plain.matchAll(pattern)) {
    const before=plain.slice(Math.max(0,(match.index??0)-40),match.index??0);
    if(REGISTER_LABEL.test(before)||/^[A-Z]{2,}/.test(wanted))return true;
  }
  return false;
}

const words=(value:string)=>value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
/**
 * The legal name on a page as a sequence of whole words (its legal form set
 * aside): "Müller Bau GmbH" is not found in "Müller Bauunternehmen GmbH".
 */
export function nameOnPage(text:string,legalName:string):boolean {
  const name=words(legalName).replace(LEGAL_FORMS," ").replace(/\s+/g," ").trim();
  if(name.replace(/ /g,"").length<5)return false;
  return (" "+words(text)+" ").includes(" "+name+" ");
}

/**
 * The company's identity on a page: legal name plus IČO (Czechia) or
 * registration number (elsewhere). With nameOnly, outside Czechia the legal
 * name alone counts, because most companies outside the EU never publish a
 * registration number (founder, 19 October 2026). What that weaker match is
 * allowed to prove is decided in evaluate(), not here.
 */
export function identityShown(text:string,legalName:string,registration:string,czech:boolean,nameOnly=false):boolean {
  if(czech)return imprintShows(text,legalName,normalizeIco(registration));
  return nameOnPage(text,legalName)&&(nameOnly||registrationShown(text,registration));
}

/** Reads at most MAX_PAGE_BYTES of a body, whatever the server says about its length. */
async function readLimited(response:Response):Promise<string|null> {
  if(!response.body)return null;
  const reader=response.body.getReader();
  const chunks:Uint8Array[]=[];let total=0;
  try {
    for(;;) {
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>MAX_PAGE_BYTES){await reader.cancel().catch(()=>{});break;}
      chunks.push(value);
    }
  } catch { return null; }
  const bytes=new Uint8Array(Math.min(total,MAX_PAGE_BYTES));
  let offset=0;for(const chunk of chunks){bytes.set(chunk.subarray(0,bytes.length-offset),offset);offset+=chunk.byteLength;if(offset>=bytes.length)break;}
  return new TextDecoder("utf-8",{fatal:false}).decode(bytes);
}

async function readPage(url:string,domain:string,fetcher:Fetch,hops=1):Promise<string|null> {
  try {
    const response=await fetcher(url,{redirect:"manual",signal:AbortSignal.timeout(6000),
      headers:{"User-Agent":"OriginTrophy-Verification/1.0 (+https://origintrophy.com/policies/verification)"}});
    if(response.status>=300&&response.status<400&&hops>0) {
      const location=response.headers.get("location");
      if(!location)return null;
      const next=new URL(location,url).toString();
      return websiteOnDomain(next,domain)&&next.startsWith("https://")?readPage(next,domain,fetcher,hops-1):null;
    }
    if(!response.ok||!/html|text/i.test(response.headers.get("content-type")??"text/html"))return null;
    return await readLimited(response);
  } catch { return null; }
}

/** The first imprint path whose page shows the legal name and IČO, read in parallel; or null. */
export async function findImprint(domain:string,legalName:string,ico:string,fetcher:Fetch,czech=true):Promise<string|null> {
  return (await findImprintMatch(domain,legalName,ico,fetcher,czech))?.path??null;
}

/**
 * The company's own pages that name it, read once.
 *
 * "number" says whether the preferred page also carries the registration
 * number. That is for the audit detail only - nothing is decided on it, since
 * outside Czechia the applicant types that number in themselves (independent
 * review of #158) - but a page carrying both is still preferred as the one to
 * name in the findings. "paths" is every page that
 * named the company, so the archive can be looked for on any of them rather
 * than only on the one page: outside Czechia a small company's homepage is far
 * more likely to have been crawled than its legal page.
 */
export async function findImprintMatch(domain:string,legalName:string,registration:string,fetcher:Fetch,
  czech=true):Promise<{path:string;number:boolean;paths:string[]}|null> {
  if(!plainHostname(domain))return null;
  const pages=await Promise.all(IMPRINT_PATHS.map(path=>readPage(`https://${domain}${path}`,domain,fetcher)));
  const matches=pages.map((html,index)=>{
    if(html===null)return null;
    const text=pageText(html);
    if(!identityShown(text,legalName,registration,czech,true))return null;
    return {path:IMPRINT_PATHS[index],number:identityShown(text,legalName,registration,czech)};
  }).filter((match):match is {path:string;number:boolean}=>match!==null);
  const preferred=matches.find(match=>match.number)??matches[0];
  if(!preferred)return null;
  // The homepage first: it is the page most likely to have been archived.
  const paths=[...new Set([IMPRINT_PATHS[0],preferred.path,...matches.map(match=>match.path)])]
    .filter(path=>matches.some(match=>match.path===path));
  return {...preferred,paths};
}

/** A page's text for the AI reviewer, or null. */
export async function pageExcerpt(domain:string,path:string,fetcher:Fetch):Promise<{url:string;text:string}|null> {
  const html=await readPage(`https://${domain}${path}`,domain,fetcher);
  return html?{url:`https://${domain}${path}`,text:pageText(html).replace(/\s+/g," ").trim().slice(0,8000)}:null;
}

const ymd=(ms:number)=>new Date(ms).toISOString().slice(0,10).replace(/-/g,"");

/** The first of these pages with an old enough archived copy naming the company. */
export async function firstHistory(domain:string,paths:readonly string[],legalName:string,registration:string,
  now:number,registeredAt:number|null,fetcher:Fetch,limit=3):Promise<string|null> {
  for(const path of paths.slice(0,limit)) {
    const found=await imprintHistory(domain,path,legalName,registration,now,registeredAt,fetcher,false,true);
    if(found!==null)return found;
  }
  return null;
}

/**
 * The imprint was already public at least MIN_IMPRINT_HISTORY_DAYS ago: the
 * Internet Archive's snapshot of the same page from before that date shows
 * the same legal name and IČO. Someone who plants another company's identity
 * on their own page today cannot backdate the archive. No snapshot, or an
 * archive that does not answer, means no.
 */
export async function imprintHistory(domain:string,path:string,legalName:string,ico:string,now:number,
  registeredAt:number|null,fetcher:Fetch,czech=true,nameOnly=false):Promise<string|null> {
  // The snapshot must be from the domain's CURRENT registration: a dropped
  // domain re-registered by someone else still carries the old company's
  // archived imprint (review of #153, finding 1).
  if(!plainHostname(domain)||registeredAt===null)return null;
  const cutoff=now-MIN_IMPRINT_HISTORY_DAYS*86_400_000;
  try {
    const lookup=await fetcher(`https://archive.org/wayback/available?url=${encodeURIComponent(domain+path)}&timestamp=${ymd(cutoff)}`,
      {signal:AbortSignal.timeout(6000)});
    if(!lookup.ok)return null;
    const closest=((await lookup.json()) as {archived_snapshots?:{closest?:{available?:unknown;timestamp?:unknown;status?:unknown}}})
      .archived_snapshots?.closest;
    const stamp=typeof closest?.timestamp==="string"&&/^\d{14}$/.test(closest.timestamp)?closest.timestamp:null;
    if(!closest||closest.available!==true||!stamp||String(closest.status??"200")!=="200")return null;
    const taken=Date.UTC(+stamp.slice(0,4),+stamp.slice(4,6)-1,+stamp.slice(6,8),+stamp.slice(8,10),+stamp.slice(10,12),+stamp.slice(12,14));
    if(!(taken<=cutoff&&taken>=registeredAt))return null;
    const snapshot=await fetcher(`https://web.archive.org/web/${stamp}id_/https://${domain}${path}`,
      {redirect:"manual",signal:AbortSignal.timeout(8000)});
    // No redirect to another capture is followed: it might be a different date or page.
    if(!snapshot.ok)return null;
    const html=await readLimited(snapshot);
    return html&&identityShown(pageText(html),legalName,ico,czech,nameOnly)?`${domain}${path} archived ${stamp.slice(0,8)}`:null;
  } catch { return null; }
}

export type CompanyFacts={state:string;attested:boolean;domain:string;website:string|null;country:string;
  displayName:string;legalName:string;registrationNumber:string;claimDomain:string|null;claimEmail:string|null;
  /** Another verified company already holds this name or domain. */
  duplicate:boolean;
  /** A person has already decided on this application once (e.g. asked for changes). */
  humanDecided:boolean};

/** Every check, in order; network checks run only when every local one passes. */
export async function evaluate(facts:CompanyFacts,now:number,mode:AutoReviewMode,fetcher:Fetch=fetch,judge:AiJudge|null=null,
  capReached=false):Promise<Evaluation> {
  const signals:Signal[]=[];
  const add=(name:SignalName,passed:boolean|null,detail:string)=>signals.push({name,passed,detail});
  const domain=facts.domain.toLowerCase();
  const claimed=facts.claimDomain===domain&&!!facts.claimEmail&&facts.claimEmail.toLowerCase().endsWith("@"+domain);
  add("claim",claimed,claimed?`verified mailbox ${facts.claimEmail}`:"no verified mailbox on the company domain");
  const business=plainHostname(domain)&&!isPublicMailDomain(domain)&&!isSharedHost(domain)&&!isAcademic(domain);
  add("business",business,business?`${domain} is an ordinary company domain`:`${domain} is a public, hosting, academic or non-ASCII domain`);
  const site=websiteOnDomain(facts.website,domain);
  add("website",site,site?`website ${facts.website} is on ${domain}`:`website ${facts.website??"(none)"} is not on ${domain}`);
  const brandByName=brandMatches(domain,facts.legalName);
  const named=namesAgree(facts.displayName,facts.legalName);
  add("name",named,named?"display name matches the legal name":`display name "${facts.displayName}" differs from legal name "${facts.legalName}"`);
  add("unique",!facts.duplicate,facts.duplicate?"another verified company holds this name or domain":"no other company holds this name or domain");
  const czech=facts.country==="CZ";
  // Outside Czechia there is no register to read, so in "ai" mode the AI
  // reviewer's judgment is required on top of every check.
  const aiRoute=mode==="ai"&&!czech&&judge!==null;
  const allowed=mode==="on"||((mode==="cz"||mode==="ai")&&czech)||aiRoute;
  // The name-to-domain tie decides whether there is a way at all: by the
  // domain's own name, by the imprint route for Czech companies, or by the
  // identity-on-site route with the AI reviewer elsewhere.
  const tiePossible=brandByName||czech||aiRoute;
  if(!(allowed&&facts.state==="submitted"&&facts.attested&&!facts.humanDecided&&claimed&&business&&site&&named&&!facts.duplicate&&tiePossible)) {
    add("brand",brandByName,brandByName?`${domain} carries the legal name`:`${domain} does not carry the legal name "${facts.legalName}"`);
    return {eligible:false,signals};
  }
  const [registered,live]=await Promise.all([domainRegisteredAt(domain,fetcher),siteAnswers(domain,fetcher)]);
  const days=registered===null?null:Math.floor((now-registered)/86_400_000);
  add("age",days===null?null:days>=MIN_DOMAIN_AGE_DAYS,days===null?"registration date unknown (RDAP)":`domain registered ${days} days ago`);
  add("live",live,live?`https://${domain} answers`:`https://${domain} does not answer`);
  if(czech) {
    const ico=normalizeIco(facts.registrationNumber);
    if(!isCzechIco(ico))add("registry",false,"not a valid IČO");
    else {
      const found=await lookupAres(ico,fetcher);
      if(found.status==="found") {
        const ok=!found.company.dissolved&&sameLegalName(found.company.legalName,facts.legalName);
        add("registry",ok,found.company.dissolved?"dissolved in ARES":ok?`ARES: ${found.company.legalName}`
          :`ARES name "${found.company.legalName}" differs from "${facts.legalName}"`);
      } else add("registry",found.status==="not_found"?false:null,found.status==="not_found"?"IČO not in ARES":"ARES did not answer");
    }
  } else add("registry",true,aiRoute?"no national register read; the site, archive and AI checks apply"
    :"no automatic register for this country; approved on the domain and name checks");
  if(brandByName&&czech)add("brand",true,`${domain} carries the legal name`);
  else if(!czech) {
    // Elsewhere: the legal name and registration number on the company's own
    // site, and in the archive from the current registration, 180+ days ago.
    const match=await findImprintMatch(domain,facts.legalName,facts.registrationNumber,fetcher,false);
    add("imprint",match!==null,match?`https://${domain}${match.path} shows "${facts.legalName}"${match.number?` and ${facts.registrationNumber}`:""}`
      :`no page on ${domain} shows the legal name`);
    // What is asked of the page itself is the legal name, not the registration
    // number: outside Czechia nothing checks that number against a register,
    // the applicant types it in, and the page is theirs - so two copies of a
    // string they wrote prove nothing (independent review of #158, finding 1).
    // Most companies outside the EU never publish it anyway (founder,
    // 19 October 2026), which is why it is no longer required.
    //
    // What cannot be produced on the day is the archive: a copy of one of
    // those pages from MIN_IMPRINT_HISTORY_DAYS ago, taken while this
    // registration of the domain was already running, naming this company.
    // Any of the pages that name it counts, because a small company's homepage
    // is far more likely to have been crawled than its legal page.
    const history=match===null?null:await firstHistory(domain,match.paths,facts.legalName,
      facts.registrationNumber,now,registered,fetcher);
    const documented=match!==null&&history!==null;
    add("history",match===null?false:history!==null,match===null?`no page on ${domain} shows the legal name`
      :history!==null?`${history} names the company`
      :`no archived copy from ${MIN_IMPRINT_HISTORY_DAYS}+ days ago names the company`);
    add("brand",documented,documented
      ?`${domain} is tied to the company by its own long-standing pages`:`${domain} is not tied to "${facts.legalName}"`);
  } else {
    // The imprint route (Czech only): the company's own site names it, ARES
    // confirms it, and it is not a large company.
    const ico=normalizeIco(facts.registrationNumber);
    const [path,size]=await Promise.all([findImprint(domain,facts.legalName,ico,fetcher),lookupAresSize(ico,fetcher)]);
    add("imprint",path!==null,path?`https://${domain}${path} shows "${facts.legalName}" and IČO ${ico}`:`no page on ${domain} shows the legal name and IČO together`);
    const small=isSmallCompany(size);
    add("size",small,size.status==="unavailable"?"ARES employee register did not answer"
      :size.code===null?"no employee category in ARES":size.code>=330?`employee category ${size.code} (ARES): 250 or more, a well-known company goes to a person`
      :`employee category ${size.code} (ARES)`);
    // The imprint must not be new: the archived page from before the cutoff
    // shows the same identity (independent review of #153, finding 2).
    const history=path!==null&&small?await imprintHistory(domain,path,facts.legalName,ico,now,registered,fetcher):null;
    add("history",history!==null,history?`${history} shows the same legal name and IČO`
      :`no archived copy from ${MIN_IMPRINT_HISTORY_DAYS}+ days ago shows the legal name and IČO`);
    const tied=path!==null&&small&&history!==null;
    add("brand",tied,tied?`${domain} is tied to the company by its long-standing imprint`:`${domain} is not tied to "${facts.legalName}"`);
  }
  // The AI reviewer, last and only when everything else has passed.
  if(aiRoute&&capReached)add("cap",false,`daily limit of ${AUTO_APPROVALS_PER_DAY} automatic approvals reached`);
  if(aiRoute&&judge&&!capReached&&signals.every(signal=>signal.passed===true)) {
    const imprint=signals.find(signal=>signal.name==="imprint");
    const imprintPath=imprint?.passed?IMPRINT_PATHS.find(path=>imprint.detail.startsWith(`https://${domain}${path} `)):undefined;
    const pages=(await Promise.all([...new Set(["/",imprintPath??"/"])].map(path=>pageExcerpt(domain,path,fetcher))))
      .filter((page):page is {url:string;text:string}=>page!==null);
    const verdict=await judge({legalName:facts.legalName,displayName:facts.displayName,country:facts.country,
      registrationNumber:facts.registrationNumber,domain,website:facts.website,
      checks:signals.map(({name,passed,detail})=>({name,passed,detail:name==="claim"?"verified mailbox on the company domain":detail})),pages});
    // No usable answer (an outage, a refusal, a cut-off) is unknown, not a
    // no: the sweep retries it (review of #156).
    add("ai",verdict===null?null:aiApproves(verdict),verdict===null?"the AI reviewer gave no usable answer"
      :`AI: ${verdict.decision}, confidence ${verdict.confidence.toFixed(2)}${verdict.famousBrand?", famous brand":""}${verdict.reasons.length?" - "+verdict.reasons.join(" "):""}`.slice(0,600));
  }
  return {eligible:signals.every(signal=>signal.passed===true),signals};
}

export class AutoReviewService {
  readonly #db:Database;
  constructor(db:Database){this.#db=db;}

  async #facts(companyId:string):Promise<(CompanyFacts&{applicationId:string;revision:number})|null> {
    const row=await this.#db.prepare(`SELECT app.id AS applicationId,app.revision,app.state,
        (app.attested_at IS NOT NULL) AS attested,c.domain,c.website,c.country,c.name AS displayName,c.legal_name AS legalName,
        c.registration_number AS registrationNumber,cl.domain AS claimDomain,cl.work_email AS claimEmail,
        EXISTS (SELECT 1 FROM audit_events e WHERE e.target_id=app.id AND e.action='application.transition'
          AND e.actor_id IS NOT NULL AND e.actor_id<>app.applicant_id) AS humanDecided
      FROM applications app JOIN companies c ON c.id=app.company_id
      LEFT JOIN business_work_email_claims cl ON cl.company_id=c.id AND cl.account_id=app.applicant_id
      WHERE app.company_id=?`).bind(companyId).first<Record<string,unknown>>();
    if(!row)return null;
    // Any other company - verified or still pending - with the same domain, the
    // same domain label or the same folded name: the first claimant must not
    // win automatically, so both go to a person.
    const mine=identityKeys(String(row.domain),String(row.displayName),String(row.legalName));
    const others=await this.#db.prepare(`SELECT domain,name,legal_name AS legalName FROM companies
      WHERE id<>? AND verification<>'rejected'`).bind(companyId).all<{domain:string;name:string;legalName:string}>();
    const duplicate=others.results.some(other=>{
      const theirs=identityKeys(other.domain,other.name,other.legalName);
      const names=new Set([mine.display,mine.legal,mine.label].filter(value=>value.length>=3));
      return other.domain===row.domain||names.has(theirs.label)||names.has(theirs.display)||names.has(theirs.legal);
    });
    return {...row,attested:Boolean(row.attested),duplicate,humanDecided:Boolean(row.humanDecided)} as
      CompanyFacts&{applicationId:string;revision:number};
  }

  /**
   * Evaluates a just-submitted application. When every check passes it is
   * approved through CompanyWorkflow.systemAccept - the one guarded writer of a
   * system decision - otherwise the findings are recorded for the reviewer.
   */
  /**
   * With retryUnavailable, a run that failed only because a source could not
   * be reached (ARES, the archive, the AI - a check that is null, none false)
   * writes nothing and returns "retry", so the sweep tries again later instead
   * of handing a passing company to a person over an outage.
   */
  async run(companyId:string,now:number,mode:AutoReviewMode,fetcher:Fetch=fetch,judge:AiJudge|null=null,
    options:{retryUnavailable?:boolean}={}):Promise<{status:"approved"|"manual"|"retry";signals:Signal[]}> {
    if(mode==="off")return {status:"manual",signals:[]};
    const facts=await this.#facts(companyId);
    if(!facts)return {status:"manual",signals:[]};
    // A ceiling on automatic approvals, so a flaw or an attack cannot pass in
    // bulk before a person notices; read first, so the AI is not paid for
    // when it could not approve anyway.
    const recent=await this.#db.prepare(`SELECT COUNT(*) AS n FROM audit_events WHERE action='application.transition'
      AND actor_id IS NULL AND created_at>? AND json_extract(details_json,'$.auto')=1`).bind(now-86_400_000).first<{n:number}>();
    const capReached=Number(recent?.n??0)>=AUTO_APPROVALS_PER_DAY;
    // Whatever goes wrong in the checks, the application is left for a person
    // with a findings row saying so - never silently, never approved.
    let evaluation:Evaluation;
    try { evaluation=await evaluate(facts,now,mode,fetcher,judge,capReached); }
    catch { evaluation={eligible:false,signals:[{name:"cap",passed:null,detail:"the automatic checks did not finish"}]}; }
    if(evaluation.eligible&&capReached) {
      evaluation.eligible=false;
      evaluation.signals.push({name:"cap",passed:false,detail:`daily limit of ${AUTO_APPROVALS_PER_DAY} automatic approvals reached`});
    }
    if(evaluation.eligible) {
      const accepted=await new CompanyWorkflow(this.#db).systemAccept(companyId,facts.revision,
        {notes:"Automatically approved: "+evaluation.signals.map(signal=>signal.detail).join("; "),signals:evaluation.signals,
          basis:facts.country==="CZ"?"register":"domain"},now);
      if(accepted)return {status:"approved",signals:evaluation.signals};
    }
    if(options.retryUnavailable&&!evaluation.signals.some(signal=>signal.passed===false)
      &&evaluation.signals.some(signal=>signal.passed===null))
      return {status:"retry",signals:evaluation.signals};
    // Only while the application still waits: a run that lost to a decision
    // made meanwhile leaves no misleading "manual" row behind.
    await this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      SELECT ?,NULL,'application.auto_review',id,?,? FROM applications WHERE id=? AND state='submitted'`)
      .bind(crypto.randomUUID(),JSON.stringify({outcome:"manual",signals:evaluation.signals}),now,facts.applicationId).all();
    return {status:"manual",signals:evaluation.signals};
  }
}

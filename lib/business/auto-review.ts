import type { Database } from "../preseason/repository.ts";
import { isCzechIco, lookupAres, normalizeIco } from "./ares.ts";

/**
 * Automatic approval of clear-cut company applications (founder decision,
 * 2026-10-18: the board is worldwide and cannot wait for one person to click
 * every application).
 *
 * An application is approved automatically only when EVERY check passes:
 *
 * 1. claim     - the applicant proved a mailbox on the company's own domain
 *                (a verified work-email claim for this company, same domain).
 * 2. business  - that domain is not a free or public mail provider.
 * 3. website   - the company's website is on the same domain.
 * 4. age       - the domain was registered at least 180 days ago (RDAP), which
 *                stops a look-alike domain bought yesterday.
 * 5. live      - the website answers over HTTPS.
 * 6. registry  - Czech companies only: the IČO is in ARES, the company is not
 *                dissolved and the legal name matches. Elsewhere not applicable.
 *
 * Anything missing, failing or unanswered leaves the application for a person,
 * with the findings recorded so the reviewer sees why. Logos are never approved
 * automatically. It is switched on by AUTO_REVIEW=on, and an automatically
 * approved company can be withdrawn like any other.
 */
export const MIN_DOMAIN_AGE_DAYS=180;

export type SignalName="claim"|"business"|"website"|"age"|"live"|"registry";
export type Signal={name:SignalName;passed:boolean|null;detail:string};
export type Evaluation={eligible:boolean;signals:Signal[]};

/** Free and public mailbox providers: an address there proves nothing about a company. */
export const PUBLIC_MAIL_DOMAINS=new Set([
  "gmail.com","googlemail.com","outlook.com","hotmail.com","live.com","msn.com","yahoo.com","ymail.com","icloud.com","me.com","mac.com",
  "aol.com","proton.me","protonmail.com","pm.me","gmx.com","gmx.net","gmx.de","web.de","mail.com","zoho.com","yandex.com","yandex.ru",
  "mail.ru","inbox.ru","list.ru","bk.ru","qq.com","163.com","126.com","sina.com","naver.com","daum.net","hanmail.net","rediffmail.com",
  "seznam.cz","email.cz","post.cz","centrum.cz","atlas.cz","volny.cz","tiscali.cz","quick.cz","azet.sk","zoznam.sk","centrum.sk",
  "wp.pl","o2.pl","onet.pl","interia.pl","t-online.de","freenet.de","libero.it","virgilio.it","orange.fr","free.fr","laposte.net",
  "wanadoo.fr","sfr.fr","btinternet.com","sky.com","comcast.net","verizon.net","att.net","tutanota.com","tuta.io","fastmail.com",
  "hey.com","duck.com","mailinator.com","yopmail.com","guerrillamail.com","temp-mail.org","10minutemail.com",
]);
/** Hosts where anyone gets a subdomain: a site there is not a company domain. */
const SHARED_HOSTS=[".github.io",".wixsite.com",".wordpress.com",".blogspot.com",".netlify.app",".vercel.app",".pages.dev",
  ".workers.dev",".webnode.cz",".webnode.com",".weebly.com",".squarespace.com",".carrd.co",".notion.site",".myshopify.com"];

export const isPublicMailDomain=(domain:string)=>PUBLIC_MAIL_DOMAINS.has(domain)||/^yahoo\.|^hotmail\.|^outlook\.|^live\./.test(domain);
const isSharedHost=(domain:string)=>SHARED_HOSTS.some(suffix=>domain.endsWith(suffix));

/** The website's host belongs to the domain: the domain itself or a subdomain of it. */
export function websiteOnDomain(website:string|null,domain:string):boolean {
  if(!website)return false;
  try {
    const host=new URL(website).hostname.toLowerCase().replace(/\.$/,"");
    return host===domain||host.endsWith("."+domain);
  } catch { return false; }
}

/** Legal names compared without case, accents, punctuation or spacing. */
export function sameLegalName(a:string,b:string):boolean {
  const fold=(value:string)=>value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
  return fold(a).length>1&&fold(a)===fold(b);
}

type Fetch=(input:string,init?:RequestInit)=>Promise<Response>;

/** When the domain was registered, from RDAP, or null when it cannot be told. */
export async function domainRegisteredAt(domain:string,fetcher:Fetch):Promise<number|null> {
  try {
    const response=await fetcher(`https://rdap.org/domain/${encodeURIComponent(domain)}`,
      {headers:{Accept:"application/rdap+json, application/json"},redirect:"follow",signal:AbortSignal.timeout(6000)});
    if(!response.ok)return null;
    const body=await response.json() as {events?:{eventAction?:unknown;eventDate?:unknown}[]};
    const event=body.events?.find(item=>item.eventAction==="registration");
    const at=typeof event?.eventDate==="string"?Date.parse(event.eventDate):NaN;
    return Number.isFinite(at)?at:null;
  } catch { return null; }
}

async function siteAnswers(domain:string,fetcher:Fetch):Promise<boolean> {
  try {
    const response=await fetcher(`https://${domain}/`,{redirect:"follow",signal:AbortSignal.timeout(6000),
      headers:{"User-Agent":"OriginTrophy-Verification/1.0 (+https://origintrophy.com/policies/verification)"}});
    // Bot protection answering 401/403 still proves a live site on that domain.
    return response.status<400||response.status===401||response.status===403;
  } catch { return false; }
}

export type CompanyFacts={state:string;attested:boolean;domain:string;website:string|null;country:string;
  legalName:string;registrationNumber:string;claimDomain:string|null;claimEmail:string|null};

/** Every check, in order; network checks run only when the local ones pass. */
export async function evaluate(facts:CompanyFacts,now:number,fetcher:Fetch=fetch):Promise<Evaluation> {
  const signals:Signal[]=[];
  const add=(name:SignalName,passed:boolean|null,detail:string)=>signals.push({name,passed,detail});
  const domain=facts.domain.toLowerCase();
  const claimed=facts.claimDomain===domain&&!!facts.claimEmail&&facts.claimEmail.toLowerCase().endsWith("@"+domain);
  add("claim",claimed,claimed?`verified mailbox ${facts.claimEmail}`:"no verified mailbox on the company domain");
  const business=!isPublicMailDomain(domain)&&!isSharedHost(domain);
  add("business",business,business?`${domain} is not a public mail or hosting domain`:`${domain} is a public mail or hosting domain`);
  const site=websiteOnDomain(facts.website,domain);
  add("website",site,site?`website ${facts.website} is on ${domain}`:`website ${facts.website??"(none)"} is not on ${domain}`);
  if(!(facts.state==="submitted"&&facts.attested&&claimed&&business&&site))
    return {eligible:false,signals};
  const [registered,live]=await Promise.all([domainRegisteredAt(domain,fetcher),siteAnswers(domain,fetcher)]);
  const days=registered===null?null:Math.floor((now-registered)/86_400_000);
  add("age",days===null?null:days>=MIN_DOMAIN_AGE_DAYS,days===null?"registration date unknown (RDAP)":`domain registered ${days} days ago`);
  add("live",live,live?`https://${domain} answers`:`https://${domain} does not answer`);
  if(facts.country==="CZ") {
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
  } else add("registry",true,"no automatic register for this country; domain checks apply");
  return {eligible:signals.every(signal=>signal.passed===true),signals};
}

export class AutoReviewService {
  readonly #db:Database;
  constructor(db:Database){this.#db=db;}

  async #facts(companyId:string):Promise<(CompanyFacts&{applicationId:string;applicantId:string;revision:number})|null> {
    return await this.#db.prepare(`SELECT app.id AS applicationId,app.applicant_id AS applicantId,app.revision,app.state,
        (app.attested_at IS NOT NULL) AS attested,c.domain,c.website,c.country,c.legal_name AS legalName,
        c.registration_number AS registrationNumber,cl.domain AS claimDomain,cl.work_email AS claimEmail
      FROM applications app JOIN companies c ON c.id=app.company_id
      LEFT JOIN business_work_email_claims cl ON cl.company_id=c.id AND cl.account_id=app.applicant_id
      WHERE app.company_id=?`).bind(companyId).first();
  }

  /**
   * Evaluates a just-submitted application and, when every check passes,
   * approves it in one guarded transaction: still the same submitted revision,
   * still attested, still a verified claim on the company's domain by an enabled
   * applicant. The audit row is the same `application.transition` a reviewer
   * writes, with no actor and the findings, so the acceptance mail follows as
   * usual. Otherwise the findings are recorded for the reviewer.
   */
  async run(companyId:string,now:number,fetcher:Fetch=fetch):Promise<{status:"approved"|"manual";signals:Signal[]}> {
    const facts=await this.#facts(companyId);
    if(!facts)return {status:"manual",signals:[]};
    const evaluation=await evaluate({...facts,attested:Boolean(facts.attested)},now,fetcher);
    if(evaluation.eligible) {
      const mutationId=crypto.randomUUID();
      const notes="Automatically approved: "+evaluation.signals.map(signal=>signal.detail).join("; ");
      const won="EXISTS (SELECT 1 FROM applications WHERE id=? AND mutation_id=?)";
      const results=await this.#db.batch<{id:string}>([
        this.#db.prepare(`UPDATE applications SET state='accepted',revision=revision+1,mutation_id=?,updated_at=?
          WHERE id=? AND revision=? AND state='submitted' AND attested_at IS NOT NULL
            AND EXISTS (SELECT 1 FROM business_work_email_claims cl JOIN companies c ON c.id=cl.company_id
              WHERE cl.company_id=? AND cl.account_id=applications.applicant_id AND cl.domain=c.domain)
            AND EXISTS (SELECT 1 FROM accounts a WHERE a.id=applications.applicant_id AND a.disabled_at IS NULL)
          RETURNING id`).bind(mutationId,now,facts.applicationId,facts.revision,companyId),
        this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
          SELECT ?,NULL,'application.transition',id,?,? FROM applications WHERE id=? AND mutation_id=?`)
          .bind(mutationId,JSON.stringify({from:"submitted",to:"accepted",auto:true,notes,
            checks:{legalEntity:true,domain:true,authority:true},signals:evaluation.signals}),now,facts.applicationId,mutationId),
        this.#db.prepare(`UPDATE companies SET verification='verified',ranking_eligible=1 WHERE id=? AND ${won}`)
          .bind(companyId,facts.applicationId,mutationId),
        this.#db.prepare(`UPDATE participants SET verification_state='verified',lifecycle_state='active',publication_state='published',
          ranking_eligible=1,updated_at=? WHERE id=(SELECT participant_id FROM business_participants WHERE company_id=?) AND ${won}`)
          .bind(now,companyId,facts.applicationId,mutationId),
      ]);
      if(results[0]?.results.length===1)return {status:"approved",signals:evaluation.signals};
    }
    await this.#db.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
      VALUES (?,NULL,'application.auto_review',?,?,?)`).bind(crypto.randomUUID(),facts.applicationId,
      JSON.stringify({outcome:"manual",signals:evaluation.signals}),now).all();
    return {status:"manual",signals:evaluation.signals};
  }
}

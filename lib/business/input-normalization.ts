/**
 * Forgiving input for the company domain and website fields.
 *
 * People paste what they have: a full address into the domain box, a bare
 * `example.com` into the website box. Both are cleaned up here, by the SAME
 * functions on the client (so the person sees what will be saved) and on the
 * server (which stays the authority: it normalises first and then applies the
 * strict rules, so a client that skips this still cannot store anything the
 * strict rules refuse).
 *
 * Pure and dependency-free so it can be imported from both sides and tested
 * on its own. Neither function throws and neither invents data: an input that
 * cannot be made sensible is returned cleaned but still invalid, and the strict
 * validators refuse it.
 */

/** Format examples shown as placeholders. Not translatable: a format is a format. */
export const DOMAIN_PLACEHOLDER="example.com";
export const WEBSITE_PLACEHOLDER="https://www.example.com";
export const WORK_EMAIL_PLACEHOLDER="name@example.com";
export const COUNTRY_PLACEHOLDER="CZ";

const SCHEME=/^[a-z][a-z0-9+.-]*:\/\//i;
const OTHER_SCHEME=/^[a-z][a-z0-9+.-]*:(?!\d)/i;

/**
 * `https://www.Example.com/about?x=1` -> `example.com`.
 *
 * Trims, lowercases, drops a scheme, credentials or mailbox part
 * (`info@example.com` pasted by mistake), the path, query, fragment, a port, a
 * trailing dot and a leading `www.`. It only strips; it never adds.
 */
export function normalizeDomainInput(value:string):string {
  let domain=value.trim().toLowerCase();
  domain=domain.replace(SCHEME,"").replace(/^\/\//,"");
  domain=domain.split(/[/?#\\]/)[0];
  domain=domain.replace(/^[^@]*@/,"");
  domain=domain.replace(/:\d*$/,"");
  domain=domain.replace(/^www\./,"");
  domain=domain.replace(/\.+$/,"");
  return domain;
}

/**
 * `example.com/about` -> `https://example.com/about`.
 *
 * Trims, and adds `https://` when no scheme is present. An address that already
 * carries a scheme is left alone - including `http://`, which is the person's
 * statement about their own site - and an unsupported scheme is left for the
 * strict validator to refuse rather than being papered over.
 */
export function normalizeWebsiteInput(value:string):string {
  const website=value.trim();
  if(website==="")return "";
  if(SCHEME.test(website))return website;
  // `mailto:a@b.com`, `javascript:...`: a scheme that is not a web address, as
  // opposed to `example.com:8080`, which is a host and a port. Prefixing it would
  // turn `mailto:a@b.com` into `https://mailto:a@b.com`, an address with
  // credentials, so it is left alone for the strict validator to refuse.
  if(OTHER_SCHEME.test(website))return website;
  if(website.startsWith("//"))return "https:"+website;
  return "https://"+website;
}

/** Same rule the server applies to a work address: trimmed and lowercased. */
export function normalizeWorkEmailInput(value:string):string {
  return value.trim().toLowerCase();
}

/** The two details of the company claim, as saved and as currently typed. */
export type ClaimValues={domain:string|null;workEmail:string|null};

/**
 * Whether a field the server has already CONFIRMED has been edited since.
 *
 * The work-email confirmation proves one exact domain and mailbox. Changing
 * either - on screen, before saving - means that proof no longer covers what the
 * form says, so submission has to wait for the work email to be confirmed again
 * (the server resets the proof when such a change is saved, and is the
 * authority; this only keeps the button honest in the meantime). Compared after
 * normalisation, so retyping the same domain as `https://WWW.Example.com/` is
 * not an edit.
 */
export function confirmedClaimEdited(
  workEmailState:string,saved:ClaimValues|null,typed:{domain:string;workEmail:string}):boolean {
  if(workEmailState!=="verified"||saved===null)return false;
  return normalizeDomainInput(typed.domain)!==(saved.domain??"")
    ||normalizeWorkEmailInput(typed.workEmail)!==(saved.workEmail??"");
}

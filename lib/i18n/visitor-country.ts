/**
 * The visitor's country, as far as the request itself tells us, for one use
 * only: saying something true about that country's board on a first visit.
 *
 * Cloudflare derives a two-letter country code from the connecting IP and sends
 * it as `cf-ipcountry`. Nothing here stores it, sets a cookie with it or builds a
 * profile from it; it is read for the one response and dropped. Cloudflare's
 * own non-countries - `XX` (unknown) and `T1` (Tor) - count as "no country",
 * and so does anything that is not an ISO 3166-1 alpha-2 code, which is also
 * what a local preview without Cloudflare in front of it gets.
 */
export function visitorCountryCode(header:string|null|undefined):string|null {
  const code=header?.trim().toUpperCase();
  if(!code||!/^[A-Z]{2}$/.test(code)||code==="XX"||code==="T1")return null;
  return code;
}

/**
 * Whether first place is already taken, for what the first-visit vision may
 * claim. With a country: taken if any listed participant is in that country.
 * Without one: taken if anyone is listed at all, so "free" is only ever said
 * of a board that really is empty.
 */
export function firstPlaceTaken(rows:readonly {country:string}[],code:string|null):boolean {
  return code?rows.some(row=>row.country===code):rows.length>0;
}

/** The country's name in the visitor's language, or null if the runtime has none. */
export function regionName(code:string,locale:string):string|null {
  try {
    const name=new Intl.DisplayNames([locale],{type:"region"}).of(code);
    return name&&name!==code?name:null;
  } catch { return null; }
}

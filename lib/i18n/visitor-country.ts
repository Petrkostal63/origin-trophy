/**
 * The visitor's country, as far as the request itself tells us, for three
 * uses. On a first visit, the vision shows the country's name as a quiet
 * heading. When the visitor types their own company's name to preview it, the
 * map puts a pin over their country under that name
 * (components/name-preview.tsx, components/perk-art.tsx). And the countries
 * page (a view of the one world board by country) says plainly that the
 * country has no company on the board yet, only when that is true of the
 * board. None claims a standing for the country: there is no country ranking -
 * the board is one world ranking.
 *
 * Cloudflare derives a two-letter country code from the connecting IP and sends
 * it as `cf-ipcountry`. Nothing here stores it, sets a cookie with it or builds a
 * profile from it; it is read for the one response and dropped. Cloudflare's
 * own non-countries - `XX` (unknown) and `T1` (Tor) - count as "no country", and
 * so does every ISO 3166-1 user-assigned code except Kosovo's `XK` (`AA`,
 * `QM`-`QZ`, `XA`-`XZ`, `ZZ`: private ranges the runtime would name "Unknown
 * Region" or not at all) and anything that is not an alpha-2 code, which is
 * also what a local preview without Cloudflare in front of it gets.
 */
export function visitorCountryCode(header:string|null|undefined):string|null {
  const code=header?.trim().toUpperCase();
  if(!code||!/^[A-Z]{2}$/.test(code)||code==="T1")return null;
  const userAssigned=code==="AA"||code==="ZZ"||/^Q[M-Z]$/.test(code)||(/^X[A-Z]$/.test(code)&&code!=="XK");
  return userAssigned?null:code;
}

/**
 * The visitor's country for a name preview's pin: the code, for its place on
 * the map, and its name in the visitor's language - or null when either is
 * unknown, so the pin is left out rather than guessed.
 */
export function visitorCountry(header:string|null|undefined,locale:string):{code:string;name:string}|null {
  const code=visitorCountryCode(header);
  const name=code?regionName(code,locale):null;
  return code&&name?{code,name}:null;
}

/**
 * Whether the world's first place is taken, for what the first-visit vision may
 * claim: true exactly when the real board has a number one. The visitor's
 * country plays no part, because the board is one world ranking.
 */
export function worldFirstTaken(rows:readonly {rank:number}[]):boolean {
  return rows.some(row=>row.rank===1);
}

/**
 * The country's name in the visitor's language, or null when the runtime has no
 * real name for it, so that nothing is shown rather than a code or "Unknown".
 */
export function regionName(code:string,locale:string):string|null {
  try {
    const name=new Intl.DisplayNames([locale],{type:"region"}).of(code);
    return name&&name!==code?name:null;
  } catch { return null; }
}

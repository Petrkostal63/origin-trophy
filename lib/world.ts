/**
 * Which of the two worlds a visitor said they belong to - a company or an
 * individual - as the intro's question and the homepage's doors record it in
 * the `ot-world` cookie (components/brand-intro.tsx). "browse" is "just
 * looking"; no cookie means nobody has asked yet.
 *
 * Each world has its own home: the companies' home is `/`, the individuals'
 * is `/people`. A visitor is never sent to the other world's home, and the
 * gold "how to join" - the companies' way in - is not offered to someone who
 * said they are here as an individual.
 */
export type World="business"|"person"|"browse";

export function readWorld(value:string|null|undefined):World|null {
  return value==="business"||value==="person"||value==="browse"?value:null;
}

/** The home the logo and every "back home" lead to, for this visitor. */
export function worldHome(world:World|null):"/"|"/people" {
  return world==="person"?"/people":"/";
}

/** Whether the companies' gold way in belongs in this visitor's header. */
export function offersCompanyEntry(world:World|null):boolean {
  return world!=="person";
}

/**
 * The navigation link that names the board, or the board's view, a page
 * belongs to: the companies' home and a company's own page belong to the
 * companies' board; shared pages (joining, signing in, the rules) to none.
 */
export function currentNavHref(pathname:string):"/rankings"|"/countries"|"/sectors"|"/people"|null {
  if(pathname==="/people"||pathname.startsWith("/people/"))return "/people";
  if(pathname==="/countries"||pathname==="/sectors"||pathname==="/rankings")return pathname;
  if(pathname==="/"||pathname.startsWith("/companies/"))return "/rankings";
  return null;
}

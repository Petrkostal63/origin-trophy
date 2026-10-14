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

/**
 * The cookie that remembers which world a visitor chose. A company or an
 * individual is remembered for a year; "just looking" only for this visit, so
 * the question comes back next time rather than being lost.
 */
export function worldCookie(world:World,secure:boolean):string {
  return `ot-world=${world}; Path=/${world==="browse"?"":"; Max-Age=31536000"}; SameSite=Lax${secure?"; Secure":""}`;
}

/** The pages a choice of world may lead to: each world's own, nothing else. */
export type Door="/"|"/join"|"/rankings"|"/people";
const DOORS:Record<"business"|"person",readonly Door[]>={business:["/","/join","/rankings"],person:["/people"]};

/**
 * The address that makes a choice of world: a plain link to /world/<world>,
 * which sets the cookie on the server and sends the visitor on to `next`.
 */
export function worldPath(world:"business"|"person",next:Door):`/world/${string}` {
  return `/world/${world}?next=${encodeURIComponent(next)}`;
}

/** Where /world/<world> sends the visitor: the requested page if it is that world's, else its home. */
export function worldDestination(world:"business"|"person",next:string|null):Door {
  return DOORS[world].find(door=>door===next)??worldHome(world);
}

/**
 * Where the header's "Companies" link goes. For someone who said they are an
 * individual it also switches their world to the companies' one, so the
 * companies' home is reachable again instead of always sending them back to
 * /people (found 2026-10-14: the choice locked the visitor out of "/").
 */
export function companiesNavHref(world:World|null):"/rankings"|`/world/${string}` {
  return world==="person"?worldPath("business","/rankings"):"/rankings";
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
export type NavHref="/rankings"|"/countries"|"/sectors"|"/people";
export function currentNavHref(pathname:string):NavHref|null {
  if(pathname==="/people"||pathname.startsWith("/people/"))return "/people";
  if(pathname==="/countries"||pathname==="/sectors"||pathname==="/rankings")return pathname;
  if(pathname.startsWith("/rankings/"))return "/rankings";
  if(pathname==="/"||pathname.startsWith("/companies/"))return "/rankings";
  return null;
}

/**
 * How the navigation marks it: aria-current="page" when the link is this very
 * page, "true" when the page belongs to the link's board - the companies' home
 * and a company's own page belong to "Companies", but are not that page.
 */
export function currentNav(pathname:string):{href:NavHref;value:"page"|"true"}|null {
  const href=currentNavHref(pathname);
  return href?{href,value:href===pathname?"page":"true"}:null;
}

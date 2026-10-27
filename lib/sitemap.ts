/**
 * The sitemap and robots file: public pages only, built from the live board,
 * so a company leaves the sitemap as soon as it leaves the board. Account,
 * admin, operator and API paths are never listed and are disallowed.
 */
/** Real pages only: there is no /policies index, each policy has its own address. */
export const PUBLIC_PATHS=["/","/rankings","/countries","/sectors","/how-it-works","/story","/people","/join",
  ...["terms","privacy","commercial","preseason","refunds","verification","prohibited"].map(slug=>`/policies/${slug}`)];
export const PRIVATE_PREFIXES=["/account","/admin","/operator","/api/","/go/","/review","/sign-in","/sign-up","/forgot-password","/reset-password","/verify-email"];

const escapeXml=(value:string)=>value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[char]!));

export function sitemapXml(origin:string,rows:readonly {slug:string;country:string}[]):string {
  const paths=[...PUBLIC_PATHS,
    ...[...new Set(rows.map(row=>row.country))].sort().map(code=>`/rankings?country=${encodeURIComponent(code)}`),
    ...rows.map(row=>`/companies/${encodeURIComponent(row.slug)}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    paths.map(path=>`<url><loc>${escapeXml(origin+path)}</loc></url>`).join("\n")}\n</urlset>\n`;
}

export function robotsTxt(origin:string):string {
  return ["User-agent: *","Allow: /",...PRIVATE_PREFIXES.map(prefix=>`Disallow: ${prefix}`),"",`Sitemap: ${origin}/sitemap.xml`,""].join("\n");
}

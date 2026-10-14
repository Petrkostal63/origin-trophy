import type { ComponentPropsWithoutRef } from "react";

/**
 * A same-origin, root-relative path: `/`, `/join`, `/rankings?country=CZ`.
 * Never a scheme (`javascript:`, `https:`) and never protocol-relative.
 */
export type SitePath=`/${string}`;

/**
 * Starts with exactly one `/`, and contains no backslash, whitespace or control
 * character. The URL parser drops tabs and newlines and reads `\` as `/`, so
 * `"/\t/evil.example"` or `"/\\evil.example"` would otherwise leave the site
 * as a protocol-relative link despite starting with a single slash.
 */
const SITE_PATH=/^\/(?![/\\])[^\\\u0000- \u007f]*$/;

export function isSitePath(href:unknown):href is SitePath {
  return typeof href==="string"&&SITE_PATH.test(href);
}

type SiteLinkProps={href:SitePath}&Pick<ComponentPropsWithoutRef<"a">,
  "className"|"title"|"aria-label"|"translate"|"children"|"onClick">&{"data-nav"?:string};

/**
 * Every first-party navigation link: a plain `<a>`, so a click is an ordinary
 * document navigation the browser performs itself.
 *
 * This replaces `next/link`. On the built local Worker preview, clicking a `next/link` on
 * the homepage left the URL at `/` and logged `TypeError: e is not a function`
 * from the runtime's link chunk, while a direct request to the same URL
 * rendered normally - so the client-side navigation layer, not the routes, was
 * what stood between a visitor and every call to action. A native anchor does
 * not depend on it. ESLint rejects `next/link` imports so it cannot quietly
 * return; restoring it is a deliberate decision to make after verifying real
 * clicks on a Worker preview.
 *
 * It is a shared component (no hooks, no directive), so server and client
 * components render the same element. The href must be a same-origin path, by
 * type and again at render: every caller today passes a literal or a literal
 * prefix, and this keeps it that way rather than trusting the next caller.
 */
export function SiteLink({href,children,...rest}:SiteLinkProps) {
  if(!isSitePath(href))throw new Error("SiteLink only navigates to same-origin paths");
  return <a href={href} {...rest}>{children}</a>;
}

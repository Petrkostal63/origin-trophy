import type { PublicBrandLogo } from "@/lib/business/brand-assets";

/**
 * The approved company logo on a public profile.
 *
 * It renders an image or it renders nothing. There is no third state to render,
 * because the server hands this component either the company's APPROVED asset
 * or `null`, and "we are waiting for a reviewer to look at their logo" is
 * private to that company - a placeholder, a skeleton or a "logo pending" note
 * would publish exactly the fact the invariant keeps unpublished. A profile with
 * no approved logo is simply a profile that leads with the company's name, which
 * is the honest presentation of a company that has not had one approved.
 *
 * Two details that are not cosmetic:
 *
 *   `alt=""` - the logo sits immediately beside the `<h1>` holding the same
 *     company name, so naming it again would make a screen reader announce the
 *     company twice. The image is presentational here, in the WCAG sense, and
 *     saying so is the accessible choice rather than the lazy one. It is not
 *     what keeps an unreadable asset off the page - the server verifies the
 *     bytes before this component is given anything to render - but it is what
 *     makes the remaining failures quiet: bytes that break between render and
 *     fetch leave an element that represents nothing, with no broken-image
 *     glyph and no alt text claiming a logo that is not there.
 *   `width`/`height` - the asset's own dimensions, so the space is reserved
 *     before the image arrives and the page does not reflow under the reader.
 *     CSS scales it down within that aspect ratio.
 */
export function CompanyLogo({logo}:{logo:PublicBrandLogo|null}) {
  if(!logo)return null;
  // Served by our own hardened brand-asset route, which sets the digest ETag,
  // the nosniff/sandbox headers and the only cache policy these bytes may have.
  // Next's image optimizer would refetch and re-encode them elsewhere, losing
  // every one of those guarantees for a file somebody else uploaded.
  // eslint-disable-next-line @next/next/no-img-element -- see above
  return <img className="profile-logo" src={logo.contentPath} alt=""
    width={logo.width} height={logo.height} decoding="async"/>;
}

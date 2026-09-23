import { EmptyPodium } from "./empty-podium";
import { SiteLink, type SitePath } from "./site-link";

export type VisionCopy={imagine:string;free:string;taken:string;win:string;you:string;cta:string;proceed:string};

/**
 * The first-visit sequence after "Where do you belong?": picture yourself at
 * number one.
 *
 * It is imagination and says so before anything moves ("Picture it."). What it
 * says about the visitor's country is true: whether that country's first place
 * on their world's board is free or taken is computed from the real board. It
 * never shows a position the visitor does not hold or a number of competitors
 * that does not exist - the podium is numbered 01 to 03 and nothing else - so a
 * board that is still empty is never dressed up as a crowded one.
 */
export function VisionSequence({copy,locale,country,taken,ctaHref,onProceed}:{
  copy:VisionCopy;locale:string;country:string|null;taken:boolean;ctaHref:SitePath;onProceed:()=>void;
}) {
  const state=taken?copy.taken:copy.free;
  const place=country?`${country}: ${state}`:state.charAt(0).toLocaleUpperCase(locale)+state.slice(1);
  return <div className="vision">
    <h2 id="intro-vision-title" className="vision-imagine" tabIndex={-1}>{copy.imagine}</h2>
    <p className="vision-place">{place}</p>
    <div className="vision-stage"><EmptyPodium locale={locale} claimant={copy.you}/></div>
    <p className="vision-win">{copy.win}</p>
    <div className="vision-actions">
      <SiteLink href={ctaHref} className="nav-cta hero-entry">{copy.cta}<span aria-hidden="true">↗</span></SiteLink>
      <button type="button" className="intro-choice-later" onClick={onProceed}>{copy.proceed}</button>
    </div>
  </div>;
}

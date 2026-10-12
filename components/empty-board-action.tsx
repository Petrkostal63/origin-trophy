import { SiteLink } from "@/components/site-link";
import { experienceLabels } from "@/lib/i18n/experience";
import { getLanguage } from "@/lib/i18n/server";
import { emptyBoardAction, emptyClaimLabel } from "@/lib/founding-counter";
import { paymentsOpen } from "@/lib/preseason/payments-open";
import { foundingPlaces } from "@/lib/preseason/runtime";
import { readViewer } from "@/lib/auth/viewer";

/**
 * The invitation under an empty board. Only once payments are open does it
 * carry a price (the Founding Ten tier's, from the active tier configuration);
 * until then the one real step is an account, or the entry page for someone who
 * already has one. No price is ever offered as a purchase that cannot be made.
 */
export async function EmptyBoardAction() {
  const {t,locale}=await getLanguage();
  const action=emptyBoardAction({paymentsOpen,
    entryMinor:paymentsOpen?(await foundingPlaces())?.tiers[0]?.minimumMinor??null:null,
    signedIn:!paymentsOpen&&await readViewer()!==null});
  if(action.kind==="register")return <SiteLink className="nav-cta" href="/sign-up">{experienceLabels(locale).register}</SiteLink>;
  return <SiteLink className="nav-cta" href="/join">{action.kind==="claim-priced"?emptyClaimLabel(t.emptyClaim,action.minor,locale):t.claim}</SiteLink>;
}

import { getLanguage } from "@/lib/i18n/server";
import { reserveCopy, fill } from "@/lib/i18n/people-reserve";
import { readViewer } from "@/lib/auth/viewer";
import { readReservationFor } from "@/lib/people/reservation-server";
import { NameReservationForm } from "@/components/name-reservation-form";
import { SiteLink } from "@/components/site-link";
import { PersonProfileForm } from "@/components/person-profile-form";
import { PersonPortraitUpload } from "@/components/person-portrait-upload";
import { PersonCheckoutForm } from "@/components/person-checkout-form";
import { PERSON_PAYMENT_TERMS_FINAL, PERSON_PAYMENT_TERMS_VERSION, personPaymentTermsFor } from "@/lib/people/payment-terms";
import { readPersonPortraitFor, readPersonProfileFor, readPersonStanding } from "@/lib/people/reservation-server";
export const dynamic="force-dynamic";

/**
 * Reserve a public display name for the People board before its payments open
 * (lib/people/name-reservation.ts). Signed out: an invitation to sign up or in.
 * Unverified: a pointer to the confirmation mail. Reserved: the name and, for
 * the first 100, the Founding Member number. Otherwise: the form.
 */
export default async function ReserveNamePage({searchParams}:{searchParams:Promise<{payment?:string|string[]}>}) {
  const [{locale},viewer,query]=await Promise.all([getLanguage(),readViewer(),searchParams]);
  const returned=query.payment==="processing"||query.payment==="cancelled"?query.payment:null;
  const copy=reserveCopy(locale);
  const reservation=viewer?.emailVerified?await readReservationFor(viewer.accountId):null;
  const profile=reservation&&viewer?await readPersonProfileFor(viewer.accountId):null;
  const portrait=profile?.value&&viewer?await readPersonPortraitFor(viewer.accountId):null;
  return <main className="flow-page">
    <div className="page-kicker">{copy.cta}</div>
    <h1>{copy.title}</h1>
    <p className="flow-intro">{copy.lead}</p>
    {!viewer
      ?<><p>{copy.signInFirst}</p><div className="flow-actions">
          <SiteLink href="/sign-up" className="nav-cta">{copy.signUp}</SiteLink>
          <SiteLink href="/sign-in" className="flow-primary-link">{copy.signIn}</SiteLink></div></>
      :!viewer.emailVerified
        ?<p className="flow-message">{copy.verifyFirst}</p>
        :reservation
          ?<div className="reservation-card">
              <p className="page-kicker">{copy.yours}</p>
              <p className="reservation-name">{reservation.displayName}</p>
              {reservation.foundingOrdinal!==null&&<p className="reservation-badge">{fill(copy.founding,reservation.foundingOrdinal,locale)}<small>{copy.foundingNote}</small></p>}
            </div>
          :<NameReservationForm copy={copy} locale={locale}/>}
    {reservation&&<PersonProfileForm locale={locale} initial={profile?.value??null}/>}
    {profile?.value&&<PersonPortraitUpload locale={locale} initial={portrait}/>}
    {profile?.value?.state==="approved"&&viewer&&<PersonCheckoutForm locale={locale} returned={returned} standing={await readPersonStanding(viewer.accountId)}
      terms={{version:PERSON_PAYMENT_TERMS_VERSION,final:PERSON_PAYMENT_TERMS_FINAL,...personPaymentTermsFor(locale==="cs")}}/>}
    <p className="flow-note"><SiteLink href="/join">{copy.notify}</SiteLink></p>
  </main>;
}

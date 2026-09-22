/**
 * The Business participation terms: the one document an applicant explicitly
 * accepts when they submit or resubmit a Business application.
 *
 * This module is the ONLY source of that wording and of its version. The public
 * policy page and the submit panel both render from it, so the text a person
 * reads, the text the checkbox is about and the version recorded against their
 * application cannot drift apart - which is the whole failure this replaces: a
 * version string recorded for a document nobody had written.
 *
 * **What this document is allowed to say, and why the bound matters.** The
 * founder's decision is short, plain, honest conditions that describe the
 * product as it actually is. Everything below is therefore either a statement
 * about what the applicant is doing, or a statement of how this product
 * behaves. It deliberately contains none of the following, because none of them
 * has been drafted, decided or reviewed by counsel, and writing them here would
 * manufacture an agreement nobody approved:
 *
 *   no operator legal identity, registered address or contact procedure;
 *   no governing law, jurisdiction, venue or arbitration clause;
 *   no indemnity, liability waiver, liability cap or warranty disclaimer;
 *   no consumer/business classification or statutory-rights statement;
 *   no payment, pricing, refund, chargeback or cancellation rules;
 *   no privacy, data-processing or cookie boilerplate;
 *   no licence or right beyond the publication this product already performs.
 *
 * It also does not claim to prevent a dispute, a complaint or a lawsuit.
 * Accepting it records that a person read these conditions and agreed to them
 * for one application; it decides nothing that a court or an authority decides.
 * Counsel review of the whole legal surface remains a launch gate (P0.11), and
 * the version string exists precisely so a reviewed document can arrive later as
 * a NEW version without rewriting what anybody actually agreed to.
 *
 * Two other confirmations in this flow stay separate and are never merged into
 * this one, because each answers a different question and has its own record:
 *
 *   the representative attestation - "I am authorised to represent this company
 *     and these details are accurate" - which is `ATTESTATION_VERSION` on the
 *     draft, and is still required on its own;
 *   the logo confirmation - authorisation to upload a file and consent to its
 *     public display once approved - which is `BRAND_ASSET_PERMISSION_VERSION`
 *     on the asset. Section 3 below points at it and deliberately grants
 *     nothing more.
 *
 * Generic account-email verification and Business work-email verification are
 * proofs of mailbox control, not agreements, and are not this either.
 */

/** One numbered part of the document. */
export type ParticipationTermsSection={
  /** Stable anchor, so a link can name an exact part rather than a position. */
  id:string;
  heading:string;
  points:readonly string[];
};

export type ParticipationTermsDocument={
  version:string;
  title:string;
  lead:string;
  sections:readonly ParticipationTermsSection[];
  /** What this document is NOT, stated on the page rather than left implied. */
  openHeading:string;
  openPoints:readonly string[];
};

/**
 * The version recorded against every acceptance, on
 * `applications.terms_version` and on every `application_terms_acceptances` row.
 *
 * It identifies the exact wording in `BUSINESS_PARTICIPATION_TERMS` and nothing
 * else. Changing a single sentence below means minting a new version here: an
 * acceptance recorded under this string has to keep meaning what the person
 * actually read.
 *
 * Submission and resubmission both require the CURRENT version, and the server
 * refuses anything else, so a page that was open before a change cannot post an
 * acceptance of wording that no longer exists.
 */
export const BUSINESS_PARTICIPATION_TERMS_VERSION="business-participation-terms-2026-09-22";

/** Where the full document is published, for the link beside the checkbox. */
export const BUSINESS_PARTICIPATION_TERMS_PATH="/policies/terms";

/** Exactly what the checkbox says. Unticked by default, every time. */
export const BUSINESS_PARTICIPATION_TERMS_STATEMENT=
  "I have read the Business participation terms and I accept them for this application.";

export const BUSINESS_PARTICIPATION_TERMS:ParticipationTermsDocument={
  version:BUSINESS_PARTICIPATION_TERMS_VERSION,
  title:"Business participation terms",
  lead:"These are the conditions for submitting a Business application to Origin Trophy. "+
    "They are written to be read, not to be got past. Accepting them is required each time an "+
    "application is submitted or sent back for review.",
  sections:[
    {
      id:"scope",
      heading:"1. What these terms cover",
      points:[
        "They cover submitting a Business application to Origin Trophy for review, and sending a "+
          "corrected application back for review after a reviewer has asked for changes.",
        "Submitting is a request for review. It is not approval.",
        "Submitting buys nothing. No payment is taken by submitting an application.",
        "Submitting guarantees neither that the company will be published nor any position on any "+
          "Origin Trophy ranking.",
      ],
    },
    {
      id:"applicant",
      heading:"2. What you are responsible for",
      points:[
        "The company information in the application must be accurate.",
        "You must be authorised to submit it on behalf of the company it names.",
        "You confirm both of those separately, in the representative statement on the application "+
          "form. These terms do not replace that statement, and it is still required.",
      ],
    },
    {
      id:"review",
      heading:"3. Review and publication",
      points:[
        "A reviewer may approve the application, ask you for changes, or reject it.",
        "Once a reviewer has approved it, and only for as long as the company's publication, "+
          "verification and moderation state allows it, Origin Trophy may publicly show the "+
          "approved profile details from the application: the public display name, the country, "+
          "the sector, the description and the website.",
        "Nothing from the application is shown publicly before that approval.",
        "The company logo is not covered here. It is published only under the separate "+
          "confirmation you give when you upload it, and only after a reviewer approves that exact "+
          "file. These terms add no further right to use the logo, the company name or any mark.",
      ],
    },
    {
      id:"sponsored-ranking",
      heading:"4. Sponsored Ranking",
      points:[
        "Origin Trophy publishes a Sponsored Ranking for Business. Position is ordered by the "+
          "current total of confirmed eligible promotional support: a higher total means a higher "+
          "position.",
        "Refunds, chargebacks, reversals and loss of eligibility remove the affected support from "+
          "that total where required, and the position is recalculated from what remains.",
        "Positions move as other companies' totals move. No position is guaranteed, and no "+
          "position is permanent.",
        "A Sponsored Ranking position is paid commercial visibility. It is not a quality score, "+
          "not an editorial endorsement, not a talent or fame ranking, and not the result of any "+
          "competition.",
        "Business and People are separate rankings and are never combined.",
        "Paid support can never buy a result in Origin Games or the annual competitive Trophy. "+
          "Those are separate from the Sponsored Ranking and cannot be bought.",
      ],
    },
    {
      id:"no-payment-terms",
      heading:"5. These are not payment terms",
      points:[
        "No payment is taken when an application is submitted, and no part of this site collects "+
          "card details today.",
        "Before Origin Trophy charges a company for anything, it must show the price that applies "+
          "and the separate payment, refund and cancellation terms, and those must be accepted "+
          "separately.",
        "Those payment, refund and cancellation terms are not written yet and are not part of this "+
          "document.",
      ],
    },
    {
      id:"record",
      heading:"6. What is recorded when you accept",
      points:[
        "The exact version of these terms, the time you accepted them, the application they were "+
          "accepted for, and the account you were signed in with.",
        "Each submission and each resubmission records its own acceptance of the version current "+
          "at that moment. An earlier acceptance is never reused for a later submission.",
        "If this document changes, the new version has to be accepted before an application can be "+
          "submitted again. Applications submitted under an earlier version keep the version they "+
          "were actually submitted under.",
      ],
    },
  ],
  openHeading:"What this document is not",
  openPoints:[
    "These terms have not been reviewed by a lawyer. They describe how this product works and "+
      "what you are agreeing to when you submit an application. They do not settle any question "+
      "that a court or an authority would settle, and they do not prevent a complaint or a dispute.",
    "Operator identity, contact details, contract terms, dispute procedures, privacy terms and "+
      "payment, refund and cancellation terms are not in this document. Where a separate page for "+
      "one of those exists on this site, it is still marked as a pre-launch draft.",
  ],
} as const;

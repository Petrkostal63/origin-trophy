/**
 * The Business participation terms: the one document an applicant explicitly
 * accepts when they submit or resubmit a Business application.
 *
 * This module is the ONLY source of that wording and of its version. The public
 * policy page, the short summary beside the acceptance checkbox and the version
 * recorded against the application all render from it, so the text a person
 * reads, the text the checkbox is about and the version stored against their
 * submission cannot drift apart - which is the whole failure this replaces: a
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
 * **It also contains no commentary about this project's own state.** It does
 * not say which documents have or have not been written yet, which reviews have
 * or have not happened, or what this site does or does not do "today". Those
 * are internal facts: they belong in `TASKS.md`, they go stale the moment P0.5
 * or P0.11 moves, and a person accepting conditions should be reading the
 * conditions rather than a progress report. What the document says instead is
 * durable - what IS covered, and what is outside it - so the same sentences stay
 * true after checkout and the payment/refund terms exist. It makes no claim in
 * either direction about complaints or disputes.
 *
 * Counsel review of the whole legal surface remains a launch gate recorded in
 * `TASKS.md` (P0.11). The version string exists precisely so a reviewed document
 * can arrive later as a NEW version without rewriting what anybody actually
 * agreed to.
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
  /**
   * The short version shown beside the acceptance checkbox.
   *
   * Every line here is the SAME string object as a point in `sections` - see
   * the named constants below - so the summary cannot say something the
   * document does not, and editing one cannot leave the other behind. It is a
   * selection, never a paraphrase.
   */
  summary:readonly string[];
  /** What is outside this document, so its edges are stated rather than guessed. */
  outsideHeading:string;
  outsidePoints:readonly string[];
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
export const BUSINESS_PARTICIPATION_TERMS_VERSION="business-participation-terms-2026-10-20";

/** Where the full document is published, for the link beside the checkbox. */
export const BUSINESS_PARTICIPATION_TERMS_PATH="/policies/terms";

/** Exactly what the checkbox says. Unticked by default, every time. */
export const BUSINESS_PARTICIPATION_TERMS_STATEMENT=
  "I have read the Business participation terms and I accept them for this application.";

/*
 * The sentences the summary and the document share.
 *
 * Named, and used in both places, so "the short version beside the checkbox"
 * and "the published document" are one text rather than two that a reviewer has
 * to compare by eye.
 */
const NOT_APPROVAL="Submitting is a request for review. It is not approval.";
const BUYS_NOTHING=
  "Submitting buys nothing, and no payment is taken when an application is submitted.";
const RANKING_RULE=
  "Origin Trophy publishes a Sponsored Ranking for Business. Position is ordered by the current "+
  "total of confirmed eligible promotional support: a higher total means a higher position.";
const COMMERCIAL_VISIBILITY=
  "A Sponsored Ranking position is paid commercial visibility. It is not a quality score, not an "+
  "editorial endorsement, not a talent or fame ranking, and not the result of any competition.";
const CANNOT_BE_BOUGHT=
  "Paid support can never buy a result in Origin Games or the annual competitive Trophy. Those are "+
  "separate from the Sponsored Ranking and cannot be bought.";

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
        NOT_APPROVAL,
        BUYS_NOTHING,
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
        "The application may be approved automatically when all automatic checks clearly pass. "+
          "Otherwise a reviewer may approve it, ask you for changes, or reject it. A rejection or a "+
          "request for changes is always decided by a person.",
        "Once the application is approved, and only for as long as the company's publication, "+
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
        RANKING_RULE,
        "Refunds, chargebacks, reversals and loss of eligibility remove the affected support from "+
          "that total where required, and the position is recalculated from what remains.",
        "Positions move as other companies' totals move. No position is guaranteed, and no "+
          "position is permanent.",
        COMMERCIAL_VISIBILITY,
        "Business and People are separate rankings and are never combined.",
        CANNOT_BE_BOUGHT,
      ],
    },
    {
      id:"no-payment-terms",
      heading:"5. These are not payment terms",
      points:[
        "Submitting an application takes no payment and collects no payment or card details.",
        "Before Origin Trophy charges a company for anything, it shows the price that applies and "+
          "the separate payment, refund and cancellation terms, and those terms must be accepted "+
          "separately.",
        "Those payment, refund and cancellation terms are separate from this document, and "+
          "accepting this document is not accepting them.",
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
  summary:[NOT_APPROVAL,BUYS_NOTHING,RANKING_RULE,COMMERCIAL_VISIBILITY,CANNOT_BE_BOUGHT],
  outsideHeading:"What is outside this document",
  outsidePoints:[
    "Payment, refund and cancellation terms. They are separate terms, and they have to be shown "+
      "and accepted before any charge.",
    "Privacy and data-protection terms.",
    "Operator identity, contact details and dispute procedures.",
    "Accepting this document is not accepting any of them, and this document does not set them.",
  ],
} as const;

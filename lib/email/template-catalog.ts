import { locales, type Locale } from "../i18n/locales.ts";

/**
 * Canonical Origin Trophy mail catalogue.
 *
 * Every mail the product is allowed to emit has one stable id, category and
 * version. A template may exist before the event that triggers it is wired; the
 * event/outbox layer still decides whether anything is ever sent.
 *
 * English is canonical. A locale is used only when that exact template has a
 * reviewed translation. Otherwise rendering fails safely to English rather than
 * mixing partially translated mail.
 */
export type MailCategory=
  |"account_security"
  |"business_verification"
  |"business_review"
  |"brand"
  |"payment"
  |"support"
  |"ranking"
  |"contact"
  |"newsletter";

export type MailTemplateId=
  |"email_verification"
  |"account_verified_welcome"
  |"password_reset"
  |"security_password_changed"
  |"work_email_verification"
  |"work_email_verified"
  |"application_received"
  |"application_changes_requested"
  |"application_approved"
  |"application_rejected"
  |"brand_asset_approved"
  |"brand_asset_rejected"
  |"payment_confirmed"
  |"payment_failed"
  |"payment_refunded"
  |"support_topup_confirmed"
  |"ranking_overtaken"
  |"ranking_entered_top_three"
  |"ranking_new_number_one"
  |"ranking_left_top_three"
  |"support_request_received"
  |"newsletter_confirmation"
  |"newsletter_welcome";

export type MailTemplateSpec={
  category:MailCategory;
  version:string;
  /** Mandatory service/security mail is never controlled by marketing prefs. */
  delivery:"transactional"|"marketing";
  /**
   * Templates that should be translated before a global public launch because
   * the recipient must understand an action, security event or money movement.
   */
  localizationPriority:"launch_critical"|"fallback_ok";
  reviewedLocales:readonly Locale[];
};

const all=Object.freeze(locales.map(([code])=>code)) as readonly Locale[];
const englishAndCzech=["en","cs"] as const;

export const MAIL_TEMPLATE_CATALOG:Readonly<Record<MailTemplateId,MailTemplateSpec>>=Object.freeze({
  email_verification:{category:"account_security",version:"email_verification.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  account_verified_welcome:{category:"account_security",version:"account_verified_welcome.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  password_reset:{category:"account_security",version:"password_reset.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  security_password_changed:{category:"account_security",version:"security_password_changed.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  work_email_verification:{category:"business_verification",version:"work_email_verification.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  work_email_verified:{category:"business_verification",version:"work_email_verified.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  application_received:{category:"business_review",version:"application_received.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  application_changes_requested:{category:"business_review",version:"application_changes_requested.v3",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  application_approved:{category:"business_review",version:"application_approved.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  application_rejected:{category:"business_review",version:"application_rejected.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  brand_asset_approved:{category:"brand",version:"brand_asset_approved.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  brand_asset_rejected:{category:"brand",version:"brand_asset_rejected.v3",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  payment_confirmed:{category:"payment",version:"payment_confirmed.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  payment_failed:{category:"payment",version:"payment_failed.v3",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  payment_refunded:{category:"payment",version:"payment_refunded.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  support_topup_confirmed:{category:"support",version:"support_topup_confirmed.v2",delivery:"transactional",localizationPriority:"launch_critical",reviewedLocales:all},
  ranking_overtaken:{category:"ranking",version:"ranking_overtaken.v3",delivery:"transactional",localizationPriority:"fallback_ok",reviewedLocales:englishAndCzech},
  ranking_entered_top_three:{category:"ranking",version:"ranking_entered_top_three.v3",delivery:"transactional",localizationPriority:"fallback_ok",reviewedLocales:englishAndCzech},
  ranking_new_number_one:{category:"ranking",version:"ranking_new_number_one.v3",delivery:"transactional",localizationPriority:"fallback_ok",reviewedLocales:englishAndCzech},
  ranking_left_top_three:{category:"ranking",version:"ranking_left_top_three.v3",delivery:"transactional",localizationPriority:"fallback_ok",reviewedLocales:englishAndCzech},
  support_request_received:{category:"contact",version:"support_request_received.v3",delivery:"transactional",localizationPriority:"fallback_ok",reviewedLocales:englishAndCzech},
  newsletter_confirmation:{category:"newsletter",version:"newsletter_confirmation.v3",delivery:"marketing",localizationPriority:"fallback_ok",reviewedLocales:englishAndCzech},
  newsletter_welcome:{category:"newsletter",version:"newsletter_welcome.v3",delivery:"marketing",localizationPriority:"fallback_ok",reviewedLocales:englishAndCzech},
});

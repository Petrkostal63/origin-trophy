import type { Database } from "../preseason/repository.ts";

/**
 * Account notification preferences.
 *
 * Two rules from the master plan shape everything here.
 *
 * 1. Transactional, security and payment mail stays mandatory. A preference can
 *    therefore never switch it off: the mandatory categories are not settable at
 *    all through this service, the database refuses to hold a row that disables
 *    one, and `isEnabled` answers true for them without consulting storage. Any
 *    one of those three would be enough; all three are here because the failure
 *    mode is silently not telling somebody their password was changed.
 *
 * 2. Marketing consent must be separate, and unsubscribing from it must never
 *    disable security/payment/service mail. It is therefore not a category in
 *    this model at all - it is a different fact, with different legal weight,
 *    recorded per address in `email_consents` rather than per account. Nothing
 *    in this file can reach it, which is what makes "separate" structural.
 *
 * The categories are exactly the notification families the master plan names,
 * collapsed to the granularity a person would actually want to control. They
 * are a pinned CHECK in the schema: widening the taxonomy is a deliberate
 * migration, not something a caller can invent by sending a new string.
 *
 * Payout is split across two of them on purpose, per the reviewer decision.
 * "Your payout failed" is a critical money-state notice and belongs with the
 * mandatory `payment` family; "finish your payout onboarding" is a nudge and
 * belongs in the optional `payout_reminders` family. One combined category would
 * have forced a choice between reminders nobody can switch off and a failed
 * payout nobody is told about.
 *
 * Dedupe and rate limiting are NOT implemented here, and this model is shaped so
 * they can be added without touching it: a sender decides whether to send by
 * asking `isEnabled(accountId, category)`, and the two controls it will need
 * around that - a per (account, category) budget and a per-message
 * deduplication key - already have homes in `rate_limits` and in the
 * delivery-key pattern `auth_mail_outbox` uses. No preference row needs to
 * change for either.
 */
export type NotificationCategory=
  "security"|"account"|"payment"|"ranking"|"support"|"payout_reminders";
export type NotificationPreferenceState="enabled"|"disabled";

export type NotificationCategoryDefinition={
  /** False means the person may never switch this category off. */
  optional:boolean;
  /** What the master plan puts in this family. Documentation, not behaviour. */
  covers:string;
};

export const NOTIFICATION_CATEGORIES:Record<NotificationCategory,NotificationCategoryDefinition>={
  security:{optional:false,covers:"sign-in, password, session and address-verification mail"},
  account:{optional:false,covers:"verification, moderation and account-lifecycle notices"},
  payment:{optional:false,
    covers:"critical money-state notices: payment, refund, chargeback, payout sent, failed or reversed"},
  ranking:{optional:true,covers:"overtaken, entered or left the top 3, new number one"},
  support:{optional:true,covers:"supporter received, support confirmed or refunded"},
  payout_reminders:{optional:true,covers:"payout onboarding reminders and other non-critical nudges"},
};

export const NOTIFICATION_CATEGORY_LIST=Object.keys(NOTIFICATION_CATEGORIES) as NotificationCategory[];

export const isNotificationCategory=(value:unknown):value is NotificationCategory=>
  typeof value==="string"&&Object.hasOwn(NOTIFICATION_CATEGORIES,value);

export const isOptionalCategory=(category:NotificationCategory):boolean=>
  NOTIFICATION_CATEGORIES[category].optional;

/**
 * The resolved answer for every category. Absence of a stored row means the
 * default, so a new account needs no backfill and no write on first read: the
 * mandatory categories are always enabled, and the optional ones start enabled
 * because the master plan describes them as unsubscribe-style opt-outs rather
 * than opt-ins.
 */
export type NotificationPreferences=Record<NotificationCategory,NotificationPreferenceState>;

export const defaultNotificationPreferences=():NotificationPreferences=>
  Object.fromEntries(NOTIFICATION_CATEGORY_LIST.map(category=>[category,"enabled"])) as NotificationPreferences;

export type NotificationPreferenceUpdate=
  |{status:"updated";preferences:NotificationPreferences}
  |{status:"rejected";reason:"invalid_request"|"unknown_category"|"category_mandatory"|"account_unavailable"};

/** Guard for every write: the account must still exist and still be enabled. */
const ACCOUNT_ENABLED_GUARD="EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL)";

export class NotificationPreferenceService {
  private readonly db:Database;
  constructor(db:Database) {this.db=db;}

  /**
   * Mandatory categories are forced to enabled here rather than merely assumed
   * to be, so a row written by some future path - or by hand - cannot suppress
   * security mail even if the CHECK is ever widened.
   */
  async resolve(accountId:string):Promise<NotificationPreferences> {
    const preferences=defaultNotificationPreferences();
    const rows=await this.db.prepare(
      "SELECT category,state FROM account_notification_preferences WHERE account_id=?")
      .bind(accountId).all<{category:string;state:string}>();
    for(const row of rows.results) {
      if(!isNotificationCategory(row.category)||!isOptionalCategory(row.category))continue;
      if(row.state!=="enabled"&&row.state!=="disabled")continue;
      preferences[row.category]=row.state;
    }
    return preferences;
  }

  /**
   * The question a future notification sender asks. It is deliberately a
   * separate, narrower call than `resolve`: a sender should not have to
   * understand the defaults, the registry or the mandatory rule to get this
   * right, and a mandatory category short-circuits before any query runs.
   */
  async isEnabled(accountId:string,category:NotificationCategory):Promise<boolean> {
    if(!isOptionalCategory(category))return true;
    const row=await this.db.prepare(
      "SELECT state FROM account_notification_preferences WHERE account_id=? AND category=?")
      .bind(accountId,category).first<{state:string}>();
    return row?row.state!=="disabled":true;
  }

  /**
   * Applies a set of changes as one transaction, so a form that toggles two
   * categories cannot half-apply.
   *
   * An attempt to set a mandatory category is refused outright rather than
   * quietly ignored. Silently accepting "turn security mail off" and then not
   * doing it would leave the person believing they had switched something off
   * that still sends - the same class of untruth as reporting a mail as sent
   * when nothing was queued.
   */
  async update(accountId:string,changes:unknown,now:number):Promise<NotificationPreferenceUpdate> {
    if(typeof changes!=="object"||changes===null||Array.isArray(changes))
      return {status:"rejected",reason:"invalid_request"};
    const entries=Object.entries(changes as Record<string,unknown>);
    if(entries.length===0||entries.length>NOTIFICATION_CATEGORY_LIST.length)
      return {status:"rejected",reason:"invalid_request"};
    const applied:{category:NotificationCategory;state:NotificationPreferenceState}[]=[];
    for(const [category,value] of entries) {
      if(!isNotificationCategory(category))return {status:"rejected",reason:"unknown_category"};
      if(!isOptionalCategory(category))return {status:"rejected",reason:"category_mandatory"};
      if(typeof value!=="boolean")return {status:"rejected",reason:"invalid_request"};
      applied.push({category,state:value?"enabled":"disabled"});
    }

    const statements=applied.map(change=>this.db.prepare(
      `INSERT INTO account_notification_preferences(account_id,category,state,updated_at)
       SELECT ?,?,?,? WHERE ${ACCOUNT_ENABLED_GUARD}
       ON CONFLICT(account_id,category) DO UPDATE SET state=excluded.state,updated_at=excluded.updated_at
       RETURNING category`)
      .bind(accountId,change.category,change.state,now,accountId));
    const results=await this.db.batch<{category:string}>([
      ...statements,
      this.db.prepare(`INSERT OR IGNORE INTO audit_events(id,actor_id,action,target_id,details_json,created_at)
        SELECT ?,?,'account.notification_preferences_updated',?,?,? WHERE ${ACCOUNT_ENABLED_GUARD}`)
        .bind(`notification-preferences:${accountId}:${now}`,accountId,accountId,
          JSON.stringify({changes:Object.fromEntries(applied.map(c=>[c.category,c.state]))}),now,accountId),
    ]);
    // Every upsert carried the same guard, so the first one reporting nothing
    // means the account was disabled or removed and none of them applied.
    if((results[0]?.results.length??0)!==1)return {status:"rejected",reason:"account_unavailable"};
    return {status:"updated",preferences:await this.resolve(accountId)};
  }
}

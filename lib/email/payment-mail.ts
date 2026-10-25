import { PermanentMailRejection } from "../auth/accounts.ts";
import type { Database, Statement } from "../preseason/repository.ts";
import { mailAppUrl, readMailConfig, type MailEnvironment } from "./config.ts";
import { deliverPreparedTransactional, prepareProviderRequest, ensureDeliveryEnabled, MailDeliveryError, type TransactionalMessage } from "./delivery.ts";
import { renderMail } from "./templates.ts";
import { MailRequestError, type MailRequestStore } from "./provider-requests.ts";

/**
 * Payment and support mail (P0.4): entry payment confirmed, support top-up
 * confirmed, refund or chargeback recorded.
 *
 * The committed event is the `payment_events` row that reconciliation
 * (lib/preseason/reconcile.ts) writes in the same batch as the support record,
 * the ledger and the participant events. Comparing a row with the order's
 * previous state tells what happened:
 *
 * - the first state of an order (nothing confirmed before) is the payment
 *   being confirmed: `payment_confirmed` for an entry order,
 *   `support_topup_confirmed` for a top-up;
 * - a state whose reversed amount grew (refund, or a dispute opened or lost)
 *   took support back: `payment_refunded`, for the amount it grew by.
 *
 * A dispute won or a refund cancelled (`reinstated`) sends nothing, and there
 * is no committed failure signal, so `payment_failed` is not sent.
 *
 * Only live orders mail people. Test-mode orders are projected only when the
 * sender captures mail instead of sending it (MAIL_PROVIDER=capture, which the
 * configuration refuses in production). The recipient is the member who
 * accepted the payment terms for the order, or else the company owner. As with
 * application mail, (event, purpose) is unique in the outbox, the text is fixed
 * at projection, states older than MAX_PAYMENT_MAIL_AGE_MS are not mailed, and
 * disabled accounts and suppressed addresses get nothing.
 */

export type PaymentMailPurpose="payment_confirmed"|"support_topup_confirmed"|"payment_refunded";

export const MAX_PAYMENT_MAIL_AGE_MS=24*60*60*1000;
/** Where payment mail leads: the company's Business page. */
export const PAYMENT_MAIL_PATH="/join/business";

const EVENT_ID=/^[A-Za-z0-9:_-]{1,100}$/;

/** The amount as the recipient reads it, in their locale; deterministic for a given row. */
export function formatAmount(amountMinor:number,currency:string,locale:string):string {
  const format=new Intl.NumberFormat(locale,{style:"currency",currency});
  const digits=format.resolvedOptions().maximumFractionDigits??2;
  return format.format(amountMinor/10**digits);
}

type Candidate={eventId:string;orderId:string;kind:string;mode:"test"|"live";currency:string;companyId:string;
  companyName:string;confirmedMinor:number;reversedMinor:number;prevConfirmed:number|null;prevReversed:number|null;
  /** The payment state's own kind: confirmed, refunded, disputed or reinstated. */
  stateKind:string;lostMinor:number;prevLost:number|null;
  recordedAt:number;accountId:string;email:string;disabledAt:number|null;locale:string};

/** Which mails one payment state sends, with the amount each is about. */
export function paymentMailsFor(row:Pick<Candidate,"kind"|"stateKind"|"confirmedMinor"|"reversedMinor"|"prevConfirmed"|"prevReversed"|"lostMinor"|"prevLost">):
  {purpose:PaymentMailPurpose;amountMinor:number}[] {
  const mails:{purpose:PaymentMailPurpose;amountMinor:number}[]=[];
  if((row.prevConfirmed??0)===0&&row.confirmedMinor>0)
    mails.push({purpose:row.kind==="topup"?"support_topup_confirmed":"payment_confirmed",amountMinor:row.confirmedMinor});
  // Only money that is gone for good is mailed as taken back: a refund, or a
  // dispute the company lost. An open dispute is neither (review of #180): it
  // may still be won, so it sends nothing, and a lost one mails once, by
  // the growth of `lost_minor`.
  const taken=row.stateKind==="disputed"?(row.lostMinor??0)-(row.prevLost??0):row.reversedMinor-(row.prevReversed??0);
  if(taken>0)mails.push({purpose:"payment_refunded",amountMinor:taken});
  return mails;
}

/**
 * Turns committed payment states into outbox rows. `includeTestMode` is true
 * only for a capturing sender. All rows of one event are inserted together.
 */
export async function projectPaymentMail(db:Database,now:number,options:{includeTestMode:boolean;limit?:number}):
  Promise<{projected:number;cancelled:number}> {
  const rows=await db.prepare(`SELECT e.id AS eventId,o.id AS orderId,o.kind,o.mode,o.currency,o.company_id AS companyId,
      c.name AS companyName,e.confirmed_minor AS confirmedMinor,e.reversed_minor AS reversedMinor,
      prev.confirmed_minor AS prevConfirmed,prev.reversed_minor AS prevReversed,e.recorded_at AS recordedAt,
      e.kind AS stateKind,e.lost_minor AS lostMinor,prev.lost_minor AS prevLost,
      a.id AS accountId,a.email,a.disabled_at AS disabledAt,a.preferred_locale AS locale
    FROM payment_events e
    JOIN payment_orders o ON o.id=e.order_id
    JOIN companies c ON c.id=o.company_id
    LEFT JOIN payment_events prev ON prev.order_id=e.order_id AND prev.sequence=e.sequence-1
    LEFT JOIN payment_terms_acceptances t ON t.order_id=o.id
    JOIN accounts a ON a.id=COALESCE((SELECT t.account_id WHERE EXISTS (SELECT 1 FROM memberships cur
        WHERE cur.company_id=o.company_id AND cur.account_id=t.account_id)),(SELECT m.account_id FROM memberships m
      WHERE m.company_id=o.company_id AND m.role='owner' ORDER BY m.created_at,m.account_id LIMIT 1))
    WHERE e.recorded_at>=? AND o.kind IN ('entry','topup') AND (o.mode='live' OR ?=1)
      AND ((COALESCE(prev.confirmed_minor,0)=0 AND e.confirmed_minor>0)
        OR (e.kind<>'disputed' AND e.reversed_minor>COALESCE(prev.reversed_minor,0))
        OR (e.kind='disputed' AND e.lost_minor>COALESCE(prev.lost_minor,0)))
      AND NOT EXISTS (SELECT 1 FROM payment_mail_outbox p WHERE p.event_id=e.id)
    ORDER BY e.recorded_at,e.id LIMIT ?`)
    .bind(now-MAX_PAYMENT_MAIL_AGE_MS,options.includeTestMode?1:0,Math.min(Math.max(options.limit??50,1),200))
    .all<Candidate>();
  let projected=0,cancelled=0;
  for(const row of rows.results) {
    if(!EVENT_ID.test(row.eventId))continue;
    const state=row.disabledAt===null?"pending":"cancelled";
    const statements:Statement[]=paymentMailsFor(row).map(mail=>db.prepare(`INSERT OR IGNORE INTO payment_mail_outbox(id,event_id,
        order_id,company_id,account_id,mode,purpose,recipient_email,company_name,amount_text,delivery_key,state,attempts,
        event_at,created_at,updated_at,locale) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,?,?,?,?) RETURNING id`)
      .bind(`payment-mail:${row.eventId}:${mail.purpose}`,row.eventId,row.orderId,row.companyId,row.accountId,row.mode,
        mail.purpose,row.email,row.companyName,formatAmount(mail.amountMinor,row.currency,row.locale),
        `payment_mail:${row.eventId}:${mail.purpose}`,state,row.recordedAt,now,now,row.locale));
    if(statements.length===0)continue;
    const results=await db.batch<{id:string}>(statements);
    const inserted=results.reduce((sum,result)=>sum+result.results.length,0);
    if(state==="pending")projected+=inserted; else cancelled+=inserted;
  }
  return {projected,cancelled};
}

/** The provider side of one payment mail. */
export interface PaymentMailSender {
  /** True only when mail is captured, never sent: then test-mode orders mail too. */
  readonly includeTestMode:boolean;
  send(message:{purpose:PaymentMailPurpose;deliveryKey:string;email:string;companyName:string;amount:string;
    locale:string}):Promise<{providerMessageId:string;templateVersion?:string}>;
}

export type PaymentDrainResult={delivered:number;failed:number;cancelled:number;parked:number};

/** Same rules as application mail: park, cancel suppressed/disabled (and test rows for a real sender), then send. */
export async function deliverPendingPaymentMail(db:Database,now:number,sender:PaymentMailSender,
  options:{limit?:number;retryDelaysMs?:readonly number[];maxAttempts?:number}={}):Promise<PaymentDrainResult> {
  const delays=options.retryDelaysMs??[];
  if(delays.some(delay=>!Number.isSafeInteger(delay)||delay<0))
    throw new Error("retryDelaysMs must hold non-negative whole milliseconds");
  const maxAttempts=options.maxAttempts??8;
  if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1)throw new Error("maxAttempts must be a positive integer");
  const parked=(await db.prepare(`UPDATE payment_mail_outbox SET state='failed',updated_at=?
    WHERE state='pending' AND attempts>=? RETURNING id`).bind(now,maxAttempts).all<{id:string}>()).results.length;
  const suppressed=(await db.prepare(`UPDATE payment_mail_outbox SET state='cancelled',
      delivery_status='suppressed',delivery_status_at=?,updated_at=?
    WHERE state='pending' AND lower(recipient_email) IN
      (SELECT email FROM mail_suppressions WHERE reason IN ('bounced','suppressed')) RETURNING id`)
    .bind(now,now).all<{id:string}>()).results.length;
  const disabled=(await db.prepare(`UPDATE payment_mail_outbox SET state='cancelled',updated_at=?
    WHERE state='pending' AND (account_id IN (SELECT id FROM accounts WHERE disabled_at IS NOT NULL)
      OR (mode<>'live' AND ?=0)) RETURNING id`)
    .bind(now,sender.includeTestMode?1:0).all<{id:string}>()).results.length;
  const delay=delays.length===1?"?":
    `CASE ${delays.slice(0,-1).map((_,i)=>`WHEN attempts<=${i+1} THEN ?`).join(" ")} ELSE ? END`;
  const backoff=delays.length===0?"":` AND (last_error_at IS NULL OR last_error_at<=?-(${delay}))`;
  const rows=await db.prepare(`SELECT id,purpose,delivery_key AS deliveryKey,recipient_email AS email,
      company_name AS companyName,amount_text AS amount,locale
    FROM payment_mail_outbox WHERE state='pending'${backoff} ORDER BY created_at LIMIT ?`)
    .bind(...(delays.length===0?[]:[now,...delays]),Math.min(Math.max(options.limit??25,1),100))
    .all<{id:string;purpose:PaymentMailPurpose;deliveryKey:string;email:string;companyName:string;amount:string;locale:string}>();
  let delivered=0,failed=0;
  for(const row of rows.results) {
    try {
      const accepted=await sender.send({purpose:row.purpose,deliveryKey:row.deliveryKey,email:row.email,
        companyName:row.companyName,amount:row.amount,locale:row.locale});
      await db.prepare(`UPDATE payment_mail_outbox SET state='delivered',delivered_at=?,provider_message_id=?,
        template_version=?,updated_at=? WHERE id=? AND state='pending'`)
        .bind(now,accepted.providerMessageId,accepted.templateVersion??null,now,row.id).all();
      delivered++;
    } catch(error) {
      failed++;
      const terminal=error instanceof PermanentMailRejection;
      await db.prepare(`UPDATE payment_mail_outbox SET attempts=attempts+1,last_error_at=?,updated_at=?${
        terminal?",state='failed'":""} WHERE id=? AND state='pending'`).bind(now,now,row.id).all();
    }
  }
  return {delivered,failed,cancelled:suppressed+disabled,parked};
}

export type PaymentMailSenderOptions={
  requests?:MailRequestStore;
  transport?:typeof fetch;
  capture?:(message:Readonly<TransactionalMessage>)=>void|Promise<void>;
};

/** Renders and hands over one payment mail, from the row alone, under the outbox delivery key. */
export function createPaymentMailSender(env:MailEnvironment,options:PaymentMailSenderOptions={}):PaymentMailSender {
  let includeTestMode=false;
  try { includeTestMode=readMailConfig(env).MAIL_PROVIDER==="capture"; } catch { includeTestMode=false; }
  return {
    includeTestMode,
    async send({purpose,deliveryKey,email,companyName,amount,locale}) {
      try {
        let link:string;
        try { link=mailAppUrl(env,PAYMENT_MAIL_PATH); }
        catch { throw new MailDeliveryError("configuration"); }
        ensureDeliveryEnabled(env);
        if(!options.requests)throw new MailDeliveryError("configuration");
        const request=await options.requests.resolve(deliveryKey,purpose,email,()=>{
          const rendered=renderMail(purpose,locale,{companyName,amount,link});
          return prepareProviderRequest(env,{to:email,subject:rendered.subject,text:rendered.text,
            html:rendered.html,idempotencyKey:deliveryKey},rendered.templateVersion);
        });
        const result=await deliverPreparedTransactional(env,deliveryKey,request,options.transport,options.capture);
        if(result.status==="accepted")
          return {providerMessageId:result.providerId,templateVersion:request.templateVersion};
        if(result.status==="captured")
          return {providerMessageId:`captured:${deliveryKey}`,templateVersion:request.templateVersion};
        throw new MailDeliveryError("configuration");
      } catch(error) {
        if((error instanceof MailDeliveryError||error instanceof MailRequestError)&&error.code==="rejected")throw new PermanentMailRejection();
        if(error instanceof MailRequestError)throw new MailDeliveryError(error.code);
        throw error;
      }
    },
  };
}
